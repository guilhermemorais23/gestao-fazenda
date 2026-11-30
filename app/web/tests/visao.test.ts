// Visão geral nova (imagem aprovada em 30/11): variação, cards, rosca, peso, financeiro, eixo,
// alertas e ações por perfil. Tudo função pura (lib/painel.ts e lib/graficos.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { acoesRapidas, cardsResumo, fatiasRosca, pesoMedioMensal, reaisInteiros, seriesFinanceiras, subtituloDoAlerta, variacao } from "../lib/painel.ts";
import { caminhoDaArea, eixoY, pontosNaFaixa } from "../lib/graficos.ts";
import type { Dashboard, SeriePeso, TopoDashboard } from "../lib/tipos.ts";

function painel(): Dashboard {
  const r = 298348;
  return {
    ficticio: true,
    fazenda: null,
    dataReferencia: "2026-11-30",
    hoje: "2026-11-30",
    periodo: { dias: 30, inicio: "2026-11-01", fim: "2026-11-30" },
    filtros: { periodo: 30, especie: null, lote: null },
    semResultado: false,
    cards: {
      animaisAtivos: { total: 67 },
      especies: { bovinos: 39, ovinos: 20, equinos: 8 },
      confinamento: { total: 14 },
      pesoMedio: { kg: 286.9, animaisPesados: 67 },
      estoque: { saldoKg: 3279, valorEstimadoCentavos: 674005, fazendaToda: false, produtos: [] },
      despesas: { valorCentavos: 816000, fazendaToda: false },
      receitas: { valorCentavos: 816000 + r, fazendaToda: false },
      resultado: { valorCentavos: r, negativo: false, rotulo: "", fazendaToda: false },
    },
    blocos: {
      rebanho: [],
      peso: { agrupamento: "mes", minimoPesagens: 3, series: [] },
      financeiro: { agrupamento: "semana", fazendaToda: false, barras: [] },
      estoqueCritico: [],
      alertas: [],
      atividades: [],
    },
  } as Dashboard;
}

const topo = (o: Partial<TopoDashboard> = {}): TopoDashboard => ({
  rebanho: { atual: 68, variacaoPct: 4.6 },
  estoqueKg: { atual: 1280.4, variacaoPct: -2.14 },
  financeiro: { resultadoCentavos: 842_049, variacaoPct: 12 },
  tarefas: { pendentes: 2 },
  pesoMedio: { variacaoPct: 3.2 },
  financeiroSemanal: [{ rotulo: "Sem 1", receitasCentavos: 100, despesasCentavos: 50 }],
  financeiroMensal: [{ rotulo: "nov", receitasCentavos: 100, despesasCentavos: 50 }],
  receitasTotalCentavos: 100,
  despesasTotalCentavos: 50,
  ...o,
});

test("variação: seta, texto com vírgula e sentido; null/NaN sem pílula", () => {
  assert.deepEqual([variacao(4.56)?.seta, variacao(4.56)?.texto, variacao(4.56)?.sinal], ["↑", "4,6%", "alta"]);
  assert.deepEqual([variacao(-2.1)?.seta, variacao(-2.1)?.texto, variacao(-2.1)?.sinal], ["↓", "2,1%", "baixa"]);
  assert.equal(variacao(737.5)?.texto, "737,5%");
  assert.equal(variacao(1234)?.texto, "1.234%");
  assert.equal(variacao(12)?.texto, "12%");
  assert.equal(variacao(0)?.sinal, "estavel");
  assert.equal(variacao(0.01)?.sinal, "estavel", "arredonda para 0%: sem seta");
  assert.match(variacao(-3)?.leitura ?? "", /^Queda de 3%/);
  for (const nada of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) assert.equal(variacao(nada), null);
});

test("cards do topo: Rebanho, Estoque, Financeiro e Tarefas com os números do topo", () => {
  const c = cardsResumo({ ...painel(), topo: topo() });
  assert.deepEqual(c.map((x) => x.chave), ["rebanho", "estoque", "financeiro", "tarefas"]);
  assert.deepEqual(c.map((x) => x.valor), ["68 animais", "1.280 kg", "R$ 8.420", "2 pendentes"]);
  assert.deepEqual(c.map((x) => x.variacao?.texto ?? null), ["4,6%", "2,1%", "12%", null]);
  assert.deepEqual(c.map((x) => x.href), ["/animais", "/estoque", "/financeiro", "/manejo/atividades"]);
  assert.equal(reaisInteiros(-120_000), "−R$ 1.200");
  assert.equal(reaisInteiros(0), "R$ 0");
  const negativo = cardsResumo({ ...painel(), topo: topo({ financeiro: { resultadoCentavos: -5000, variacaoPct: null } }) });
  assert.equal(negativo[2].negativo, true);
  assert.equal(negativo[2].variacao, null);
  assert.equal(cardsResumo({ ...painel(), topo: topo({ tarefas: { pendentes: 1 } }) })[3].valor, "1 pendente");
  assert.equal(cardsResumo({ ...painel(), topo: topo({ rebanho: { atual: 1, variacaoPct: null } }) })[0].valor, "1 animal");
});

test("cards do topo sem `topo` (API antiga): valores dos cards de sempre, sem pílula; Tarefas com traço", () => {
  const c = cardsResumo(painel());
  assert.deepEqual(c.map((x) => x.valor), ["67 animais", "3.279 kg", "R$ 2.983", null]);
  assert.ok(c.every((x) => x.variacao === null));
  assert.ok(cardsResumo(null).every((x) => x.valor === null && x.variacao === null));
});

test("cards do topo do Campo: Confinamento no lugar do Financeiro e nenhum R$", () => {
  const c = cardsResumo({ ...painel(), semDinheiro: true, topo: topo({ financeiro: null, financeiroSemanal: [], financeiroMensal: [], receitasTotalCentavos: null, despesasTotalCentavos: null }) });
  assert.deepEqual(c.map((x) => x.chave), ["rebanho", "estoque", "confinamento", "tarefas"]);
  assert.equal(c[2].valor, "14 animais");
  assert.ok(!/R\$/.test(JSON.stringify(c)));
});

test("rosca: maiores primeiro, ângulos de 0 a 360 sem buraco e % inteiras que somam 100", () => {
  const { total, fatias } = fatiasRosca([
    { rotulo: "Ovinos", quantidade: 20, especie: "ovino" },
    { rotulo: "Bovinos", quantidade: 39, especie: "bovino" },
    { rotulo: "Equinos", quantidade: 8, especie: "equino" },
  ]);
  assert.equal(total, 67);
  assert.deepEqual(fatias.map((f) => f.rotulo), ["Bovinos", "Ovinos", "Equinos"]);
  assert.deepEqual(fatias.map((f) => f.especie), ["bovino", "ovino", "equino"]);
  assert.deepEqual(fatias.map((f) => f.pct), [58, 30, 12]);
  assert.equal(fatias.reduce((s, f) => s + f.pct, 0), 100);
  assert.equal(fatias[0].inicioGraus, 0);
  assert.equal(fatias.at(-1)!.fimGraus, 360);
  for (let i = 1; i < fatias.length; i++) assert.equal(fatias[i].inicioGraus, fatias[i - 1].fimGraus);
  assert.ok(Math.abs(fatias[0].fimGraus - (39 / 67) * 360) < 1e-9);
  // 3 iguais: 34 + 33 + 33 = 100 (maior resto), não 99.
  const tres = fatiasRosca([1, 1, 1].map((q, i) => ({ rotulo: `E${i}`, quantidade: q })));
  assert.equal(tres.fatias.reduce((s, f) => s + f.pct, 0), 100);
  assert.deepEqual(fatiasRosca([]), { total: 0, fatias: [] });
  assert.deepEqual(fatiasRosca([{ rotulo: "Zero", quantidade: 0 }]).fatias, []);
  assert.deepEqual(fatiasRosca([{ rotulo: "Só", quantidade: 5 }]).fatias.map((f) => [f.pct, f.inicioGraus, f.fimGraus]), [[100, 0, 360]]);
});

test("peso médio por mês: média das séries pesada pelas pesagens, em ordem de mês", () => {
  const s = (rotulo: string, pontos: [string, number, number][]): SeriePeso => ({
    chave: rotulo,
    rotulo,
    especie: "bovino",
    loteId: 1,
    pontos: pontos.map(([mes, pesoMedioKg, pesagens]) => ({ mes, pesoMedioKg, pesagens })),
  });
  const m = pesoMedioMensal([
    s("A", [
      ["2026-11", 300, 10],
      ["2026-10", 280, 10],
    ]),
    s("B", [["2026-11", 40, 30]]),
  ]);
  assert.deepEqual(m, [
    { mes: "2026-10", kg: 280 },
    { mes: "2026-11", kg: 105 },
  ]);
  assert.deepEqual(pesoMedioMensal([]), []);
});

test("receitas x despesas: semana e mês do topo; sem topo, as barras de sempre (sem seletor)", () => {
  const comTopo = seriesFinanceiras({ ...painel(), topo: topo() });
  assert.deepEqual(Object.keys(comTopo.opcoes), ["semana", "mes"]);
  assert.deepEqual([comTopo.receitas, comTopo.despesas], [100, 50]);
  const d = painel();
  d.blocos.financeiro = { agrupamento: "mes", fazendaToda: false, barras: [{ inicio: "2026-11-01", fim: "2026-11-30", receitasCentavos: 9, despesasCentavos: 3 }] };
  assert.deepEqual(seriesFinanceiras(d).opcoes, { mes: [{ rotulo: "nov", receitasCentavos: 9, despesasCentavos: 3 }] });
  assert.deepEqual([seriesFinanceiras(d).receitas, seriesFinanceiras(d).despesas], [816000 + 298348, 816000]);
});

test("eixo y e área: marcas redondas, peso fora do zero, área fechada na base", () => {
  assert.deepEqual(eixoY([0, 380_000], true), { min: 0, max: 400_000, marcas: [0, 100_000, 200_000, 300_000, 400_000] });
  const peso = eixoY([268, 292, 326], false);
  assert.ok(peso.min <= 268 && peso.max >= 326 && peso.min > 0, JSON.stringify(peso));
  assert.equal(peso.marcas[0], peso.min);
  assert.equal(peso.marcas.at(-1), peso.max);
  const plano = eixoY([300, 300], false);
  assert.ok(plano.max > plano.min);
  assert.deepEqual(eixoY([], false), { min: 0, max: 0, marcas: [0] });
  const a = { largura: 100, altura: 60, esquerda: 10, direita: 10, topo: 10, base: 10 };
  const p = pontosNaFaixa([200, 300], { min: 200, max: 300 }, a);
  assert.deepEqual(p, [
    { x: 10, y: 50 },
    { x: 90, y: 10 },
  ]);
  assert.equal(caminhoDaArea(p, 50), "M10.0,50.0 L90.0,10.0 L90.0,50.0 L10.0,50.0 Z");
  assert.equal(caminhoDaArea([], 50), "");
});

test("subtítulo do alerta: prazo e do que se trata", () => {
  assert.equal(subtituloDoAlerta({ diasParaPrazo: 3, loteNome: "Recria", animalCodigo: null, produtoNome: null }), "Em 3 dias · Lote Recria");
  assert.equal(subtituloDoAlerta({ diasParaPrazo: null, loteNome: null, animalCodigo: null, produtoNome: "Sal mineral" }), "Sem data · Sal mineral");
  assert.equal(subtituloDoAlerta({ diasParaPrazo: 0, loteNome: null, animalCodigo: null, produtoNome: null }), "Hoje");
});

test("ações rápidas: 6 para o administrador; o Campo fica com pesagem, manejo e estoque (consumo)", () => {
  const admin = acoesRapidas(false);
  assert.deepEqual(admin.map((a) => a.rotulo), ["Registrar pesagem", "Registrar manejo", "Movimentar estoque", "Novo animal", "Criar lote", "Lançar financeiro"]);
  assert.deepEqual(admin.map((a) => a.href), ["/pesagens/registrar", "/manejo/sanidade/novo", "/estoque/entrada", "/animais/novo", "/lotes/novo", "/financeiro/novo"]);
  assert.deepEqual(admin.map((a) => a.soAdmin), [false, false, false, true, true, true]);
  // Campo: entrada de estoque é cadastro (gera despesa), então "Movimentar estoque" vai para o consumo.
  assert.deepEqual(acoesRapidas(true).map((a) => a.href), ["/pesagens/registrar", "/manejo/sanidade/novo", "/estoque/consumo"]);
  assert.ok(acoesRapidas(true).every((a) => !a.soAdmin));
});
