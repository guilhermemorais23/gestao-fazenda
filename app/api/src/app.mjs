import express from "express";
import { validarFiltros, hojeLocal } from "./regras.mjs";
import { listarLotes, montarDashboard, montarFiltros } from "./dashboard.mjs";

// db = banco já aberto (abrirBanco). hoje = função que devolve "AAAA-MM-DD"
// (os testes passam uma data fixa; na demo é a data do computador).
export function createApp({ db, hoje = () => hojeLocal() } = {}) {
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

  app.use((_req, res) => {
    res.status(404).json({ erro: "Rota não encontrada" });
  });

  // Erro inesperado: registra o motivo e responde JSON, sem pagina HTML do Express.
  app.use((err, req, res, _next) => {
    console.error(`[api] erro em ${req.method} ${req.originalUrl}:`, err);
    const status = err.status ?? err.statusCode ?? 500;
    res.status(status >= 400 && status < 600 ? status : 500).json({
      erro: status >= 500 ? "Erro interno" : "Requisição inválida",
    });
  });

  return app;
}
