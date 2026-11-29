import express from "express";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, servico: "api-fazenda", parte: 1 });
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
