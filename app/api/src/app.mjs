import express from "express";
import { validarFiltros, validarFiltrosAnimais, hojeLocal } from "./regras.mjs";
import { listarLotes, montarDashboard, montarFiltros } from "./dashboard.mjs";
import { criarAnimal, editarAnimal, fichaAnimal, idsDeLotesELocais, listarAnimais, opcoesAnimais } from "./animais.mjs";

const LIMITE_CORPO = "16kb";
const NAO_ENCONTRADO = { erro: "Animal não encontrado" };
const CONFIRA = "Confira os campos destacados.";

// db = banco já aberto (abrirBanco). hoje = função que devolve "AAAA-MM-DD"
// (os testes passam uma data fixa; na demo é a data do computador). agora = data e hora
// ISO da auditoria (fixa nos testes).
export function createApp({ db, hoje = () => hojeLocal(), agora = () => new Date().toISOString() } = {}) {
  if (!db) throw new Error("createApp: informe o banco ({ db })");
  const app = express();
  app.disable("x-powered-by");

  app.get("/api/health", (_req, res) => {
    try {
      db.prepare("SELECT 1 AS ok").get();
      res.json({ ok: true, servico: "api-fazenda", parte: 2, banco: "ok" });
    } catch (err) {
      console.error(`[api] health: banco indisponível: ${err.message}`);
      res.status(503).json({ ok: false, servico: "api-fazenda", parte: 2, banco: "erro" });
    }
  });

  app.get("/api/filtros", (_req, res) => {
    res.json(montarFiltros(db));
  });

  app.get("/api/dashboard", (req, res) => {
    const lotesPermitidos = listarLotes(db).map((l) => l.id);
    const validacao = validarFiltros(req.query, lotesPermitidos);
    if (!validacao.ok) {
      res.status(400).json({ erro: validacao.erro });
      return;
    }
    res.json(montarDashboard(db, validacao.filtros, hoje()));
  });

  // ---------- Animais (Parte 3) ----------

  // Criar/editar só com JSON: um <form> de outra página aberta no navegador não consegue
  // mandar application/json sem passar pelo CORS (proteção simples contra CSRF, sem login ainda).
  const soJson = (req, res, next) => {
    if (!req.is("application/json")) {
      res.status(415).json({ erro: "Envie os dados como JSON (Content-Type: application/json)." });
      return;
    }
    next();
  };
  const lerJson = express.json({ limit: LIMITE_CORPO, type: "application/json" });
  const corpoObjeto = (req, res, next) => {
    const b = req.body;
    if (b === null || typeof b !== "object" || Array.isArray(b)) {
      res.status(400).json({ erro: "Envie um objeto JSON com os dados do animal." });
      return;
    }
    next();
  };
  const contexto = () => ({ hoje: hoje(), agora: agora() });

  app.get("/api/animais", (req, res) => {
    const v = validarFiltrosAnimais(req.query, idsDeLotesELocais(db));
    if (!v.ok) {
      res.status(400).json({ erro: "Filtro inválido.", campos: v.campos });
      return;
    }
    res.json(listarAnimais(db, v.filtros));
  });

  app.get("/api/animais/opcoes", (_req, res) => {
    res.json(opcoesAnimais(db));
  });

  app.get("/api/animais/:codigo", (req, res) => {
    const ficha = fichaAnimal(db, req.params.codigo, hoje());
    if (!ficha) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.json(ficha);
  });

  app.post("/api/animais", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = criarAnimal(db, req.body, contexto());
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] animal ${r.codigo} cadastrado`);
    res.status(201).location(`/api/animais/${r.codigo}`).json({ codigo: r.codigo });
  });

  app.put("/api/animais/:codigo", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = editarAnimal(db, req.params.codigo, req.body, contexto());
    if (r === null) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    if (r.alterado) console.log(`[api] animal ${r.codigo} editado`);
    res.json({ codigo: r.codigo });
  });

  app.use((_req, res) => {
    res.status(404).json({ erro: "Rota não encontrada" });
  });

  // Erro inesperado: registra o motivo e responde JSON, sem pagina HTML do Express.
  app.use((err, req, res, _next) => {
    const status = err.status ?? err.statusCode ?? 500;
    if (err.type === "entity.parse.failed") {
      res.status(400).json({ erro: "JSON inválido: confira o formato dos dados." });
      return;
    }
    if (err.type === "entity.too.large") {
      res.status(413).json({ erro: `Dados grandes demais (máximo ${LIMITE_CORPO.replace("kb", " KB")}).` });
      return;
    }
    console.error(`[api] erro em ${req.method} ${req.originalUrl}:`, err);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      erro: status >= 500 ? "Erro interno" : "Requisição inválida",
    });
  });

  return app;
}
