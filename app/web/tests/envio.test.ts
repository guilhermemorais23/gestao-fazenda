import { test } from "node:test";
import assert from "node:assert/strict";
import { interpretarResposta } from "../lib/envio.ts";

test("2xx com JSON: ok, com o corpo", () => {
  assert.deepEqual(interpretarResposta(201, { id: 3 }), { tipo: "ok", json: { id: 3 } });
  assert.deepEqual(interpretarResposta(200, null), { tipo: "ok", json: {} });
});

test("400 com campos: erros por campo, só textos", () => {
  const r = interpretarResposta(400, { erro: "Confira os campos marcados.", campos: { nome: "Informe o nome.", x: 3 }, animais: { "BOI-001": "Está vendido." } });
  assert.equal(r.tipo, "campos");
  if (r.tipo !== "campos") return;
  assert.equal(r.erro, "Confira os campos marcados.");
  assert.deepEqual({ ...r.campos }, { nome: "Informe o nome." });
  assert.deepEqual(r.json.animais, { "BOI-001": "Está vendido." });
});

test("400 sem campos: a mensagem da API", () => {
  assert.deepEqual(interpretarResposta(400, { erro: "JSON inválido." }), { tipo: "erro", erro: "JSON inválido." });
  assert.deepEqual(interpretarResposta(400, { campos: [1] }), { tipo: "erro", erro: null });
});

test("404 e os outros erros", () => {
  assert.deepEqual(interpretarResposta(404, { erro: "Lote não encontrado" }), { tipo: "nao-encontrado" });
  assert.deepEqual(interpretarResposta(500, { erro: "x" }), { tipo: "erro", erro: null });
  assert.deepEqual(interpretarResposta(413, { erro: "Dados grandes demais (máximo 16 KB)." }), { tipo: "erro", erro: "Dados grandes demais (máximo 16 KB)." });
  assert.deepEqual(interpretarResposta(415, null), { tipo: "erro", erro: null });
});
