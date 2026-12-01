// Financeiro no visual novo: cards, variação da despesa, barras dos 6 meses, rosca e vencimento.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardsFinanceiro, desenhoBarras, fatiasDespesas, hrefLista, hrefNovo, leituraBarras, rotuloMes, textoPeriodo, textoVencimento, variacaoDespesa } from "../lib/financeiroPainel.ts";
import { FILTROS_FINANCEIRO_PADRAO } from "../lib/financeiro.ts";
import type { ListaFinanceiro, PainelFinanceiro } from "../lib/tipos.ts";

function lista(todos = false): ListaFinanceiro {
  return {
    periodo: { dias: todos ? null : 30, inicio: "2026-11-03", fim: "2026-12-02", todos },
    filtros: { periodo: 30, tipo: null, categoria: null, status: null, origem: null },
    resumo: {
      receitasCentavos: 1_260_000,
      despesasCentavos: 418_000,
      resultadoCentavos: 842_000,
      recebidoCentavos: 0,
      pagoCentavos: 0,
      lancamentos: 9,
      aReceberCentavos: 560_000,
      aPagarCentavos: 234_000,
      emAberto: 3,
      rotulo: "",
    },
    porCategoria: { receitas: [], despesas: [] },
    custosPorLote: [],
    total: 0,
    lancamentos: [],
  };
}

const painel = (receitasPct: number | null, despesasPct: number | null, resultadoPct: number | null): PainelFinanceiro => ({
  hoje: "2026-12-02",
  periodo: { dias: 30, inicio: "2026-11-03", fim: "2026-12-02", todos: false },
  atual: { receitasCentavos: 1_260_000, despesasCentavos: 418_000, resultadoCentavos: 842_000 },
  anterior: null,
  variacao: { receitasPct, despesasPct, resultadoPct },
  meses: { inicio: "2026-07-01", fim: "2026-12-02", pontos: [] },
  ultimas: [],
  aVencer: { total: 0, itens: [] },
  vencimentoPor: "data_competencia",
});

test("despesa que sobe fica vermelha, mas a seta e o texto dizem alta", () => {
  assert.deepEqual(variacaoDespesa(5.2), { sinal: "baixa", seta: "↑", texto: "5,2%", leitura: "Alta de 5,2% em relação ao período anterior" });
  assert.equal(variacaoDespesa(-3)?.sinal, "alta");
  assert.equal(variacaoDespesa(-3)?.seta, "↓");
  assert.equal(variacaoDespesa(0)?.sinal, "estavel");
  assert.equal(variacaoDespesa(null), null);
});

test("5 cards: valores da lista, pílula só onde há base, links para a lista filtrada", () => {
  const c = cardsFinanceiro(lista(), painel(18.4, 5.2, null), FILTROS_FINANCEIRO_PADRAO);
  assert.deepEqual(
    c.map((x) => [x.chave, x.valor]),
    [
      ["receitas", "R$ 12.600,00"],
      ["despesas", "R$ 4.180,00"],
      ["resultado", "R$ 8.420,00"],
      ["a-pagar", "R$ 2.340,00"],
      ["a-receber", "R$ 5.600,00"],
    ],
  );
  assert.equal(c[0].variacao?.sinal, "alta");
  assert.equal(c[1].variacao?.sinal, "baixa");
  assert.equal(c[2].variacao, null);
  assert.equal(c[2].nota, "sem base no período anterior");
  assert.equal(c[0].nota, null);
  assert.equal(c[0].href, "/financeiro?tipo=receita#lancamentos");
  assert.equal(c[3].href, "/financeiro?periodo=todos&tipo=despesa&status=em_aberto#lancamentos");
  assert.equal(c[4].href, "/financeiro?periodo=todos&tipo=receita&status=em_aberto#lancamentos");
  // O card de resultado limpa os filtros da lista, mas mantém o período.
  const f = { ...FILTROS_FINANCEIRO_PADRAO, periodo: 90 as const, categoria: "Frete", status: "pago" };
  assert.equal(cardsFinanceiro(lista(), null, f)[2].href, "/financeiro?periodo=90#lancamentos");
  // Sem painel: sem pílula; todo o período: a nota diz isso.
  assert.ok(cardsFinanceiro(lista(), null, f).every((x) => x.variacao === null));
  assert.equal(cardsFinanceiro(lista(true), null, f)[0].nota, "todo o período");
});

test("resultado negativo marca o card", () => {
  const l = lista();
  l.resumo.resultadoCentavos = -120_000;
  const r = cardsFinanceiro(l, null, FILTROS_FINANCEIRO_PADRAO)[2];
  assert.equal(r.negativo, true);
  assert.equal(r.valor, "−R$ 1.200,00");
});

test("links, período e vencimento em palavras", () => {
  assert.equal(hrefLista(FILTROS_FINANCEIRO_PADRAO), "/financeiro#lancamentos");
  assert.equal(hrefNovo("receita"), "/financeiro/novo?tipo=receita");
  assert.equal(textoPeriodo(lista().periodo), "Últimos 30 dias: 03/11 a 02/12/2026");
  assert.equal(textoPeriodo(lista(true).periodo), "Todo o período");
  assert.deepEqual([0, 1, 2, 7].map(textoVencimento), ["Vence hoje", "Vence amanhã", "Vence em 2 dias", "Vence em 7 dias"]);
  assert.equal(rotuloMes("2026-07"), "Jul");
});

test("barras: duas colunas por mês na mesma base, grade de 0 ao teto", () => {
  const pontos = [
    { mes: "2026-11", receitasCentavos: 1_500_000, despesasCentavos: 400_000 },
    { mes: "2026-12", receitasCentavos: 0, despesasCentavos: 200_000 },
  ];
  const d = desenhoBarras(pontos, { largura: 520, altura: 220, esquerda: 60, direita: 10, topo: 10, base: 30 });
  assert.equal(d.baseY, 190);
  assert.equal(d.grupos.length, 2);
  assert.equal(d.grupos[0].rotulo, "Nov");
  assert.equal(d.grupos[0].receita.y + d.grupos[0].receita.altura, 190);
  assert.equal(d.grupos[0].receita.altura, 180, "o maior valor = teto (R$ 15 mil)");
  assert.equal(d.grupos[1].receita.altura, 0);
  assert.ok(d.grupos[0].receita.x < d.grupos[0].despesa.x, "receita à esquerda");
  assert.equal(d.linhas[0].y, 190);
  assert.equal(d.linhas.at(-1)?.y, 10);
  assert.equal(d.linhas.at(-1)?.texto, "R$ 15 mil");
  assert.match(leituraBarras(pontos), /^Nov: receitas R\$ 15\.000,00, despesas R\$ 4\.000,00; Dez:/);
  // Tudo zero: nada desenhado, sem dividir por zero.
  const z = desenhoBarras([{ mes: "2026-12", receitasCentavos: 0, despesasCentavos: 0 }], { largura: 300, altura: 200, esquerda: 40, direita: 0, topo: 0, base: 20 });
  assert.equal(z.grupos[0].despesa.altura, 0);
  assert.deepEqual(z.linhas.map((l) => l.valor), [0]);
});

test("rosca: até 5 fatias, o resto em Outros, % somando 100", () => {
  const itens = [
    { categoria: "Ração e insumos", valorCentavos: 176_000 },
    { categoria: "Medicamentos e vacinas", valorCentavos: 76_000 },
    { categoria: "Mão de obra", valorCentavos: 52_000 },
    { categoria: "Frete", valorCentavos: 40_000 },
    { categoria: "Combustível", valorCentavos: 30_000 },
    { categoria: "Manutenção", valorCentavos: 44_000 },
    { categoria: "Zerada", valorCentavos: 0 },
  ];
  const r = fatiasDespesas(itens);
  assert.equal(r.total, 418_000);
  assert.deepEqual(
    r.fatias.map((f) => f.rotulo),
    ["Ração e insumos", "Medicamentos e vacinas", "Outros", "Mão de obra", "Manutenção"],
  );
  assert.equal(r.fatias.find((f) => f.rotulo === "Outros")?.quantidade, 70_000);
  assert.equal(r.fatias.reduce((t, f) => t + f.pct, 0), 100);
  // Com 5 ou menos, todas pelo nome; vazio: total 0.
  assert.equal(fatiasDespesas(itens.slice(0, 5)).fatias.length, 5);
  assert.ok(!fatiasDespesas(itens.slice(0, 5)).fatias.some((f) => f.rotulo === "Outros"));
  assert.deepEqual(fatiasDespesas([]), { total: 0, fatias: [] });
});
