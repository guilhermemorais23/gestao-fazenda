import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.mjs";
import { abrirBanco } from "../src/db/abrir.mjs";

let server;
let base;
let db;

before(async () => {
  db = abrirBanco(":memory:");
  server = createApp({ db }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

test("GET /api/health responde 200 com o JSON exato", async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await res.json(), { ok: true, servico: "api-fazenda", parte: 2, banco: "ok" });
});

test("GET /api/health com o banco fechado responde 503 e banco: \"erro\"", async () => {
  const fechado = abrirBanco(":memory:");
  const srv = createApp({ db: fechado }).listen(0, "127.0.0.1");
  await new Promise((resolve) => srv.once("listening", resolve));
  fechado.close();
  const erroOriginal = console.error;
  const registrados = [];
  console.error = (...a) => registrados.push(a.join(" "));
  try {
    const res = await fetch(`http://127.0.0.1:${srv.address().port}/api/health`);
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { ok: false, servico: "api-fazenda", parte: 2, banco: "erro" });
    assert.ok(registrados.length > 0, "a falha do banco fica no log");
  } finally {
    console.error = erroOriginal;
    await new Promise((resolve) => srv.close(resolve));
  }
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
