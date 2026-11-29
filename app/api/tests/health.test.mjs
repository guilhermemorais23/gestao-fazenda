import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.mjs";

let server;
let base;

before(async () => {
  server = createApp().listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("GET /api/health responde 200 com o JSON exato", async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await res.json(), { ok: true, servico: "api-fazenda", parte: 1 });
});

test("rota inexistente responde 404 em JSON", async () => {
  const res = await fetch(`${base}/api/nada`);
  assert.equal(res.status, 404);
  assert.match(res.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await res.json(), { erro: "Rota não encontrada" });
});

test("resposta não revela tecnologia (sem x-powered-by)", async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.headers.get("x-powered-by"), null);
  const res404 = await fetch(`${base}/api/nada`);
  assert.equal(res404.headers.get("x-powered-by"), null);
});
