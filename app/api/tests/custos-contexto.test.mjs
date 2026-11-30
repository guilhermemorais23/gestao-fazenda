// Acerto de desempenho: o relatório de custos lê o banco uma vez só (contextoDeCustos) em vez de
// uma vez por animal. O resultado tem que ser idêntico ao cálculo animal por animal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco } from "../src/db/abrir.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";
import { aplicarSeed } from "../src/seed/aplicar.mjs";
import { contextoDeCustos, custoDoAnimal } from "../src/custos.mjs";

test("custo por animal com o contexto compartilhado = custo calculado sozinho, para todos os animais", () => {
  const db = abrirBanco(":memory:");
  aplicarSeed(db, gerarDadosDemo("2026-12-02"));
  const ctx = contextoDeCustos(db);
  const ids = db.prepare("SELECT id FROM animais ORDER BY id").all().map((a) => a.id);
  assert.ok(ids.length > 60);
  let comCusto = 0;
  for (const id of ids) {
    const sozinho = custoDoAnimal(db, id);
    assert.deepEqual(custoDoAnimal(db, id, ctx), sozinho, `animal ${id}`);
    if (sozinho.alimentacaoCentavos > 0) comCusto++;
  }
  assert.ok(comCusto > 20, "a conferência cobre animais com custo de alimentação");
  db.close();
});
