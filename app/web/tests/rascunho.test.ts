import { test } from "node:test";
import assert from "node:assert/strict";
import { chaveTela, comCriado, restaurar } from "../lib/rascunho.ts";

test("a tela do rascunho ignora o ?criado= da volta", () => {
  assert.equal(chaveTela("/animais/novo", ""), "/animais/novo");
  assert.equal(chaveTela("/animais/novo", "?criado=5"), "/animais/novo");
  assert.equal(chaveTela("/manejo/sanidade/novo", "?lote=2&criado=9"), "/manejo/sanidade/novo?lote=2");
});

test("volta com o id do item criado", () => {
  assert.equal(comCriado("/animais/novo", 7), "/animais/novo?criado=7");
  assert.equal(comCriado("/manejo/sanidade/novo?lote=2", 7), "/manejo/sanidade/novo?lote=2&criado=7");
  assert.equal(comCriado("/animais/novo", null), "/animais/novo");
});

test("restaura o que foi preenchido e escolhe o item novo", () => {
  const atual = { especie: "", nome: "", localId: "", estimado: false };
  const guardado = { especie: "bovino", nome: "Mimosa", localId: "", estimado: true, intruso: "x", nomeErrado: 3 };
  assert.deepEqual(restaurar(atual, guardado, "localId", "12"), { especie: "bovino", nome: "Mimosa", localId: "12", estimado: true });
  assert.deepEqual(restaurar(atual, { nome: 5 }, null, null), atual, "tipo diferente não entra");
  assert.deepEqual(restaurar(atual, null, "localId", "abc"), atual, "id que não é número não entra");
});
