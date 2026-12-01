import { test } from "node:test";
import assert from "node:assert/strict";
import {
  baldesDoPeriodo,
  filtrarPorProduto,
  graficoConsumo,
  hrefAlimentacao,
  kgPorCabeca,
  lerProdutoUrl,
  lotesAlimentados,
  produtosConsumidos,
  resumoAlimentacao,
  textoKgPorCabeca,
} from "../lib/alimentacao.ts";
import type { Fornecimento } from "../lib/tipos.ts";
import type { Area } from "../lib/graficos.ts";

function fornecimento(id: number, extra: Partial<Fornecimento> = {}): Fornecimento {
  return {
    id,
    data: "2026-11-20",
    produtoId: id === 3 ? 8 : 5,
    produtoNome: id === 3 ? "Sal mineral" : "Ração",
    unidade: "kg",
    quantidade: 7,
    custoCentavos: 700,
    loteId: 2,
    loteNome: "Confinamento",
    animaisNoLote: 7,
    responsavel: "Pedro",
    observacao: null,
    usuario: "demo",
    registradoEm: null,
    ...extra,
  };
}

const LISTA = [
  fornecimento(1, { data: "2026-11-03", quantidade: 21 }),
  fornecimento(2),
  fornecimento(3, { unidade: "unidade", quantidade: 2, custoCentavos: null, loteId: 3, loteNome: "Recria", animaisNoLote: 0 }),
];

test("Alimentação: produto URL, links de filtros e produtos consumidos", () => {
  assert.equal(lerProdutoUrl("5", [5, 8]), 5);
  assert.equal(lerProdutoUrl("5 OR 1=1", [5, 8]), null);
  assert.equal(lerProdutoUrl("99", [5, 8]), null);
  assert.equal(hrefAlimentacao({ periodo: 90, lote: 3 }, 8), "/manejo/alimentacao?periodo=90&lote=3&produto=8");
  assert.deepEqual(produtosConsumidos(LISTA).map((p) => [p.id, p.nome]), [[5, "Ração"], [8, "Sal mineral"]]);
  assert.deepEqual(filtrarPorProduto(LISTA, 8).map((f) => f.id), [3]);
  assert.equal(filtrarPorProduto(LISTA, null).length, 3);
});

test("Alimentação: resumo mantém unidades separadas e custo desconhecido não vira parcial", () => {
  assert.deepEqual(resumoAlimentacao(LISTA), {
    kg: 28,
    outras: [{ unidade: "unidade", quantidade: 2 }],
    fornecimentos: 3,
    lotes: 2,
    custoCentavos: null,
  });
  const lotes = lotesAlimentados(LISTA, new Map([[2, "bovino"], [3, "ovino"]]));
  assert.equal(lotes.find((l) => l.loteId === 2)?.custoCentavos, 1400);
  assert.equal(lotes.find((l) => l.loteId === 3)?.custoCentavos, null);
  assert.equal(lotes.find((l) => l.loteId === 2)?.especie, "bovino");
});

test("Alimentação: kg por cabeça e gráfico contam só kg em semanas completas", () => {
  assert.equal(kgPorCabeca(LISTA[0]), 3);
  assert.equal(textoKgPorCabeca(LISTA[0]), "3 kg");
  assert.equal(kgPorCabeca(LISTA[2]), null);
  assert.equal(textoKgPorCabeca(LISTA[2]), "—");
  const periodo = { dias: 30, fim: "2026-12-01" };
  assert.equal(baldesDoPeriodo(periodo).baldes.length, 4);
  const area: Area = { largura: 240, altura: 128, esquerda: 40, direita: 10, topo: 24, base: 28 };
  const grafico = graficoConsumo(LISTA, periodo, area);
  assert.equal(grafico.foraDoGrafico, 1);
  assert.equal(grafico.paineis.length, 1);
  assert.equal(grafico.paineis[0].pontos.length, 4);
  assert.equal(grafico.paineis[0].pontos[2].kgSemana, 7);
});
