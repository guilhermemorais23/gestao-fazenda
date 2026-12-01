import { test } from "node:test";
import assert from "node:assert/strict";
import { CARDS, BLOCOS, dicaDoCard, valoresDosCards } from "../lib/dashboard.ts";
import type { Dashboard } from "../lib/tipos.ts";

test("8 cards com os títulos do design, na ordem, cada um com chave única", () => {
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
  assert.equal(new Set(CARDS.map((c) => c.chave)).size, CARDS.length);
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

test("títulos e dicas não trazem número fixo (os números vêm da API)", () => {
  for (const texto of [...CARDS.map((c) => c.dica), ...BLOCOS.map((b) => b.descricao)]) {
    assert.doesNotMatch(texto, /\d/, texto);
  }
});

function dados(extra: { fazendaToda?: boolean; resultado?: number; pesoKg?: number | null } = {}): Dashboard {
  const fazendaToda = extra.fazendaToda ?? false;
  const resultado = extra.resultado ?? -1234500;
  return {
    ficticio: true,
    fazenda: { nome: "Fazenda Horizonte", municipio: "Campo Verde", uf: "MS", areaHa: 850 },
    dataReferencia: "2026-12-02",
    hoje: "2026-12-02",
    periodo: { dias: 30, inicio: "2026-11-03", fim: "2026-12-02" },
    filtros: { periodo: 30, especie: null, lote: null },
    semResultado: false,
    cards: {
      animaisAtivos: { total: 67 },
      especies: { bovinos: 39, ovinos: 20, equinos: 8 },
      confinamento: { total: 14 },
      pesoMedio: { kg: extra.pesoKg === undefined ? 312.4 : extra.pesoKg, animaisPesados: 67 },
      estoque: { saldoKg: 6250, valorEstimadoCentavos: 1234567, fazendaToda, produtos: [] },
      despesas: { valorCentavos: 5000000, fazendaToda },
      receitas: { valorCentavos: 5000000 + resultado, fazendaToda },
      resultado: { valorCentavos: resultado, negativo: resultado < 0, rotulo: "Resultado simplificado (receitas − despesas)", fazendaToda },
    },
    blocos: {
      rebanho: [],
      peso: { agrupamento: "mes", minimoPesagens: 3, series: [] },
      financeiro: { agrupamento: "semana", fazendaToda, barras: [] },
      estoqueCritico: [],
      alertas: [],
      atividades: [],
    },
  };
}

test("valores dos cards vêm formatados da resposta da API", () => {
  const v = valoresDosCards(dados());
  assert.equal(v.animaisAtivos.valor, "67");
  assert.equal(v.especies.valor, "39 · 20 · 8");
  assert.equal(v.confinamento.valor, "14");
  assert.equal(v.pesoMedio.valor, "312,4 kg");
  assert.equal(v.pesoMedio.aux, "67 animais pesados");
  assert.equal(v.estoque.valor, "6.250 kg");
  assert.equal(v.estoque.aux, "Valor estimado R$ 12.345,67");
  assert.equal(v.despesas.valor, "R$ 50.000,00");
  assert.equal(v.receitas.valor, "R$ 37.655,00");
  assert.equal(v.resultado.valor, "−R$ 12.345,00");
  assert.equal(v.resultado.negativo, true);
  assert.equal(v.resultado.aux, "Resultado simplificado (receitas − despesas)");
  assert.equal(v.despesas.fazendaToda, false);
});

test("resultado positivo leva sinal de mais e não fica negativo", () => {
  const v = valoresDosCards(dados({ resultado: 250000 }));
  assert.equal(v.resultado.valor, "+R$ 2.500,00");
  assert.equal(v.resultado.negativo, false);
});

test("com filtro de espécie/lote, financeiro e estoque avisam 'Fazenda toda'", () => {
  const v = valoresDosCards(dados({ fazendaToda: true }));
  for (const chave of ["estoque", "despesas", "receitas", "resultado"] as const) {
    assert.equal(v[chave].fazendaToda, true, chave);
  }
  assert.equal(v.animaisAtivos.fazendaToda, false);
});

test("sem pesagem (filtro vazio): peso médio fica com traço", () => {
  const v = valoresDosCards(dados({ pesoKg: null }));
  assert.equal(v.pesoMedio.valor, null);
});

test("API fora do ar: todos os cards ficam sem valor (traço)", () => {
  const v = valoresDosCards(null);
  for (const card of CARDS) assert.equal(v[card.chave].valor, null, card.chave);
});

test("dica do card Animais ativos muda quando há filtro de espécie ou lote", () => {
  const card = CARDS.find((c) => c.chave === "animaisAtivos")!;
  const semFiltro = { especie: null, lote: null };
  assert.equal(dicaDoCard(card, semFiltro), "Total de animais ativos na fazenda.");
  assert.equal(dicaDoCard(card, { especie: "ovino", lote: null }), "Animais ativos com os filtros escolhidos.");
  assert.equal(dicaDoCard(card, { especie: null, lote: 2 }), "Animais ativos com os filtros escolhidos.");
});

test("os outros cards mantêm a dica com ou sem filtro", () => {
  for (const card of CARDS.filter((c) => c.chave !== "animaisAtivos")) {
    assert.equal(dicaDoCard(card, { especie: "bovino", lote: 1 }), card.dica);
  }
});

// Visual novo (D2): os cards de cara são Rebanho, Estoque, Resultado e Pendências. Pendências vem
// dos alertas (cardsDoTopo), por isso aqui ficam 3; o Peso médio passou para "Ver mais números".
test("dashboard simples: cards principais de cara, os outros em Ver mais números", async () => {
  const { CARDS_PRINCIPAIS } = await import("../lib/dashboard.ts");
  assert.deepEqual([...CARDS_PRINCIPAIS], ["animaisAtivos", "estoque", "resultado"]);
  for (const c of CARDS_PRINCIPAIS) assert.ok(CARDS.some((x) => x.chave === c), c);
});

test("cada painel do Dashboard tem Ver mais para a página do assunto", async () => {
  const { VER_MAIS_DOS_BLOCOS } = await import("../lib/dashboard.ts");
  for (const b of BLOCOS) assert.ok(VER_MAIS_DOS_BLOCOS[b.titulo]?.href.startsWith("/"), b.titulo);
});
