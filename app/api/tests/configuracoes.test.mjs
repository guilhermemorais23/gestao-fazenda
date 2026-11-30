// Configurações e integrações (Parte 9): só leitura, nenhuma integração declarada como real.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, entrarComo } from "./apoio.mjs";

after(fecharTodos);

test("configurações: fazenda, integrações honestas, perfis, regras e histórico para o admin", async () => {
  const s = await subir({ auth: true });
  const c = await entrarComo(s, "admin", "fazenda-admin");
  const r = await get(s, "/api/configuracoes", c);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.fazenda.nome, "Fazenda Horizonte");
  assert.equal(r.corpo.fazenda.ficticio, true);
  const sit = Object.fromEntries(r.corpo.integracoes.map((i) => [i.chave, i.situacao]));
  assert.deepEqual(sit, { balanca: "descoberta", rfid: "futuro", mensagens: "futuro", offline: "futuro", pdf: "futuro" });
  assert.ok(r.corpo.integracoes.every((i) => i.situacao !== "ativo" && i.hoje.length > 5));
  assert.equal(r.corpo.perfis.length, 2);
  assert.equal(r.corpo.regras.diasSemPesagem, 60);
  assert.ok(r.corpo.numeros.animaisAtivos > 0);
  assert.ok(Array.isArray(r.corpo.historico) && r.corpo.historico.length <= 15);
});

test("configurações: o Campo vê, mas sem o histórico; ninguém grava por aqui", async () => {
  const s = await subir({ auth: true });
  const c = await entrarComo(s, "campo", "fazenda-campo");
  const r = await get(s, "/api/configuracoes", c);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.historico, null);
  assert.equal(r.corpo.totalHistorico, null);
  assert.equal((await enviar(s, "POST", "/api/configuracoes", {}, "application/json", c)).status, 404);
  assert.equal((await get(s, "/api/configuracoes")).status, 401);
});
