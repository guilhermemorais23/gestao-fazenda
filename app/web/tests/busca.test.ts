// Busca do cabeçalho (GET /api/busca?q=): leitura segura da resposta, grupos e teclado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { agruparResultados, hrefSeguro, lerResultados, moverSelecao, termoDaBusca } from "../lib/busca.ts";

test("termo: aparado, mínimo de 2 letras e no máximo 80", () => {
  assert.equal(termoDaBusca(" b"), null);
  assert.equal(termoDaBusca("  boi "), "boi");
  assert.equal(termoDaBusca("x".repeat(200))?.length, 80);
});

test("href: só caminho interno", () => {
  assert.equal(hrefSeguro("/animais/BOI-001"), "/animais/BOI-001");
  assert.equal(hrefSeguro("/financeiro/12"), "/financeiro/12");
  for (const ruim of ["//site.com", "https://site.com", "javascript:alert(1)", "/a b", "", null, 5]) assert.equal(hrefSeguro(ruim), null, String(ruim));
});

test("resultados: descarta tipo desconhecido, sem título ou com href externo", () => {
  const r = lerResultados({
    resultados: [
      { tipo: "animal", titulo: "BOI-001", subtitulo: "Nelore · Recria", href: "/animais/BOI-001" },
      { tipo: "lancamento", titulo: "Venda", href: "/financeiro/3" },
      { tipo: "usuario", titulo: "x", href: "/x" },
      { tipo: "lote", titulo: "", href: "/lotes/1" },
      { tipo: "produto", titulo: "Sal", href: "//mal.com" },
      null,
    ],
  });
  assert.deepEqual(r, [
    { tipo: "animal", titulo: "BOI-001", subtitulo: "Nelore · Recria", href: "/animais/BOI-001" },
    { tipo: "lancamento", titulo: "Venda", subtitulo: "", href: "/financeiro/3" },
  ]);
  assert.deepEqual(lerResultados(null), []);
  assert.deepEqual(lerResultados({ resultados: "x" }), []);
});

test("grupos na ordem Animais, Lotes, Produtos, Lançamentos, com índice para o teclado", () => {
  const g = agruparResultados([
    { tipo: "lancamento", titulo: "L", subtitulo: "", href: "/financeiro/1" },
    { tipo: "animal", titulo: "A1", subtitulo: "", href: "/animais/A1" },
    { tipo: "animal", titulo: "A2", subtitulo: "", href: "/animais/A2" },
  ]);
  assert.deepEqual(g.map((x) => x.rotulo), ["Animais", "Lançamentos"]);
  assert.deepEqual(g.flatMap((x) => x.itens.map((i) => [i.titulo, i.indice])), [
    ["A1", 0],
    ["A2", 1],
    ["L", 2],
  ]);
});

test("setas dão a volta; sem resultado nada fica escolhido", () => {
  assert.equal(moverSelecao(-1, 1, 3), 0);
  assert.equal(moverSelecao(-1, -1, 3), 2);
  assert.equal(moverSelecao(2, 1, 3), 0);
  assert.equal(moverSelecao(0, -1, 3), 2);
  assert.equal(moverSelecao(1, 1, 0), -1);
});
