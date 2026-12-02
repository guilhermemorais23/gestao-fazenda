// Parte 11: dois bancos que nunca se misturam. A fazenda do cliente (dbCliente) e a demonstração
// Fazenda Horizonte (dbDemo) têm cada uma o seu app completo (createApp); este app de fora só lê o
// cookie "fazenda_modo" e entrega o pedido ao app certo. Login, sessões e usuários ficam só no banco
// do cliente (dbSessao dos dois apps), então a mesma sessão e as mesmas restrições de perfil valem
// nos dois modos.
import express from "express";
import { createApp } from "./app.mjs";
import { COOKIE_SESSAO, MODOS, cookieModo, criarChecarHost, lerCookie, lerModo, normalizarCaminho, usuarioDaSessao } from "./auth.mjs";

const ESCRITA = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SEMPRE_NO_CLIENTE = new Set(["/api/login", "/api/logout"]);
export const CABECALHO_MODO = "x-fazenda-modo";
export const ERRO_MODO_TROCADO = "Você trocou de modo em outra aba. Recarregue a página.";

export function criarServidorDoisModos({ dbCliente, dbDemo, hoje, agora = () => new Date().toISOString(), hostsExtras = [], cookieSeguro = false } = {}) {
  if (!dbCliente || !dbDemo) throw new Error("criarServidorDoisModos: informe os dois bancos");
  if (dbCliente === dbDemo) throw new Error("criarServidorDoisModos: os bancos do cliente e da demo precisam ser diferentes");

  const comum = { dbSessao: dbCliente, auth: true, hoje, agora, hostsExtras, cookieSeguro };
  const apps = {
    cliente: createApp({ ...comum, db: dbCliente, modo: "cliente" }),
    demo: createApp({ ...comum, db: dbDemo, modo: "demo" }),
  };

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", false);
  app.use("/api", criarChecarHost(hostsExtras));

  // D6: trocar de modo. Sessão obrigatória (no banco do cliente), só JSON, valor de lista fixa.
  app.post(
    "/api/modo",
    (req, res, next) => {
      if (!req.is("application/json")) {
        res.status(415).json({ erro: "Envie os dados como JSON (Content-Type: application/json)." });
        return;
      }
      if (!usuarioDaSessao(dbCliente, lerCookie(req.headers.cookie, COOKIE_SESSAO), agora())) {
        res.status(401).json({ erro: "Entre com seu usuário." });
        return;
      }
      next();
    },
    express.json({ limit: "1kb", type: "application/json" }),
    (req, res) => {
      const b = req.body;
      const pedido = b && typeof b === "object" && !Array.isArray(b) ? b.modo : undefined;
      const modo = MODOS.find((m) => m === pedido);
      if (!modo) {
        res.status(400).json({ erro: 'Modo inválido: use "cliente" ou "demo".' });
        return;
      }
      res.set("set-cookie", cookieModo(modo, { seguro: cookieSeguro })).set("cache-control", "no-store").json({ modo });
    },
  );

  app.use((req, res, next) => {
    const modo = lerModo(req.headers.cookie);
    req.modoFazenda = modo;
    const caminho = normalizarCaminho(req.path);
    // Um só freio de senha e uma só tabela de sessões: login e sair sempre no app do cliente.
    if (SEMPRE_NO_CLIENTE.has(caminho)) {
      apps.cliente(req, res, next);
      return;
    }
    // D7: a tela manda o modo em que foi aberta; se outra aba trocou o modo, não grava no banco errado.
    const declarado = req.headers[CABECALHO_MODO];
    if (ESCRITA.has(req.method) && declarado !== undefined && declarado !== modo) {
      res.status(409).json({ erro: ERRO_MODO_TROCADO });
      return;
    }
    apps[modo](req, res, next);
  });

  // Erros só do app de fora (o JSON inválido do /api/modo); os apps de dentro têm os seus.
  app.use((err, req, res, _next) => {
    if (err.type === "entity.parse.failed") {
      res.status(400).json({ erro: "JSON inválido: confira o formato dos dados." });
      return;
    }
    if (err.type === "entity.too.large") {
      res.status(413).json({ erro: "Dados grandes demais." });
      return;
    }
    console.error(`[api] erro em ${req.method} ${req.originalUrl}:`, err);
    res.status(500).json({ erro: "Erro interno" });
  });

  return app;
}
