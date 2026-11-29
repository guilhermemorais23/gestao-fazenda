import { test } from "node:test";
import assert from "node:assert/strict";
import { CARDS, BLOCOS } from "../lib/dashboard.ts";

test("8 cards com os títulos do design, na ordem", () => {
  assert.deepEqual(
    CARDS.map((c) => c.titulo),
    [
      "Animais ativos",
      "Bovinos · Ovinos · Equinos",
      "Em confinamento",
      "Peso médio atual",
      "Estoque de ração",
      "Despesas do período",
      "Receitas do período",
      "Resultado simplificado",
    ],
  );
  for (const card of CARDS) assert.ok(card.dica.trim().length > 0, `${card.titulo} sem dica`);
});

test("6 blocos com os títulos do design, cada um com descrição", () => {
  assert.deepEqual(
    BLOCOS.map((b) => b.titulo),
    [
      "Rebanho por espécie",
      "Peso e evolução",
      "Movimentação financeira",
      "Estoque crítico",
      "Agenda e alertas",
      "Atividades recentes",
    ],
  );
  for (const bloco of BLOCOS) {
    assert.ok(bloco.descricao.trim().length > 0, `${bloco.titulo} sem descrição`);
  }
});

test("nenhum card ou bloco traz número (nada inventado na Parte 1)", () => {
  for (const texto of [...CARDS.map((c) => c.dica), ...BLOCOS.map((b) => b.descricao)]) {
    assert.doesNotMatch(texto, /\d/, texto);
  }
});
