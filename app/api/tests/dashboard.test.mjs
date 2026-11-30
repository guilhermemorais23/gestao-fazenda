import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.mjs";
import { abrirBanco } from "../src/db/abrir.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";
import { aplicarSeed } from "../src/seed/aplicar.mjs";
import { montarDashboard } from "../src/dashboard.mjs";

const HOJE = "2026-12-02";
let server;
let base;
let db;
let dados;

before(async () => {
  dados = gerarDadosDemo(HOJE);
  db = abrirBanco(":memory:");
  aplicarSeed(db, dados);
  server = createApp({ db, hoje: () => HOJE }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

async function pegar(qs = "") {
  const res = await fetch(`${base}/api/dashboard${qs}`);
  return { status: res.status, tipo: res.headers.get("content-type"), corpo: await res.json() };
}

const loteId = (nome) => dados.lotes.find((l) => l.nome === nome).id;

// ---------- Conta independente, em JavaScript puro, direto nos dados do gerador ----------
function esperado({ dias, especie = null, lote = null }) {
  const inicio = new Date(Date.parse(`${HOJE}T00:00:00Z`) - (dias - 1) * 86_400_000).toISOString().slice(0, 10);
  const noFiltro = (a) => (!especie || a.especie === especie) && (!lote || a.lote_id === lote);
  const ativos = dados.animais.filter((a) => a.status === "ativo" && noFiltro(a));
  const localTipo = (id) => dados.locais.find((l) => l.id === id)?.tipo;
  const loteLocal = (id) => dados.lotes.find((l) => l.id === id)?.local_id;
  const emConf = ativos.filter((a) => localTipo(a.local_id) === "confinamento" || localTipo(loteLocal(a.lote_id)) === "confinamento");

  const ultimos = ativos
    .map((a) => dados.pesagens.filter((p) => p.animal_id === a.id).sort((x, y) => (x.data < y.data ? 1 : -1))[0])
    .filter(Boolean);
  const pesoMedio = ultimos.length ? Math.round((ultimos.reduce((s, p) => s + p.peso_kg, 0) / ultimos.length) * 10) / 10 : null;

  let saldoTotal = 0;
  let valorTotal = 0;
  const produtos = dados.produtos.map((p) => {
    const movs = dados.movimentacoes.filter((m) => m.produto_id === p.id);
    const saldo = movs.reduce((s, m) => s + (m.tipo === "entrada" ? m.quantidade : -m.quantidade), 0);
    // D1 (Parte 6), conta própria: custo médio móvel em ordem de data (entrada antes de consumo no
    // mesmo dia); cada consumo leva quantidade × valor ÷ saldo, meio centavo para cima.
    let q = 0;
    let valor = 0;
    const ordem = [...movs].sort((a, b) => a.data.localeCompare(b.data) || (a.tipo === "entrada" ? -1 : 0) - (b.tipo === "entrada" ? -1 : 0) || a.id - b.id);
    for (const m of ordem) {
      if (m.tipo === "entrada") {
        q += m.quantidade;
        valor += m.quantidade * m.custo_unitario_centavos;
      } else {
        const custo = m.quantidade === q ? valor : Math.round((valor * m.quantidade) / q);
        q -= m.quantidade;
        valor -= custo;
      }
    }
    saldoTotal += saldo;
    valorTotal += valor;
    return { nome: p.nome, saldo, minimo: p.estoque_minimo, valor };
  });

  const noPeriodo = dados.lancamentos.filter((l) => l.data_competencia >= inicio && l.data_competencia <= HOJE);
  const soma = (tipo) => noPeriodo.filter((l) => l.tipo === tipo).reduce((s, l) => s + l.valor_centavos, 0);
  const despesas = soma("despesa");
  const receitas = soma("receita");

  const contar = (esp) => ativos.filter((a) => a.especie === esp).length;
  return {
    inicio,
    animais: ativos.length,
    especies: { bovinos: contar("bovino"), ovinos: contar("ovino"), equinos: contar("equino") },
    confinamento: emConf.length,
    pesoMedio,
    animaisPesados: ultimos.length,
    saldoTotal,
    valorTotal,
    produtos,
    despesas,
    receitas,
    resultado: receitas - despesas,
  };
}

function conferirCards(corpo, e) {
  const c = corpo.cards;
  assert.equal(c.animaisAtivos.total, e.animais, "animais ativos");
  assert.deepEqual(c.especies, e.especies, "espécies");
  assert.equal(c.confinamento.total, e.confinamento, "confinamento");
  assert.equal(c.pesoMedio.kg, e.pesoMedio, "peso médio");
  assert.equal(c.pesoMedio.animaisPesados, e.animaisPesados, "animais pesados");
  assert.equal(c.estoque.saldoKg, e.saldoTotal, "saldo de estoque");
  assert.equal(c.estoque.valorEstimadoCentavos, e.valorTotal, "valor do estoque");
  assert.deepEqual(
    c.estoque.produtos.map((p) => [p.nome, p.saldoKg, p.minimoKg, p.valorEstimadoCentavos, p.abaixoMinimo]),
    e.produtos.map((p) => [p.nome, p.saldo, p.minimo, p.valor, p.saldo < p.minimo]),
  );
  assert.equal(c.despesas.valorCentavos, e.despesas, "despesas");
  assert.equal(c.receitas.valorCentavos, e.receitas, "receitas");
  assert.equal(c.resultado.valorCentavos, e.resultado, "resultado");
  assert.equal(c.resultado.negativo, e.resultado < 0);
  assert.equal(corpo.periodo.inicio, e.inicio);
  assert.equal(corpo.periodo.fim, HOJE);
}

// ---------- Testes ----------

test("padrão (30 dias, sem filtro): cada card bate com a conta independente em JS", async () => {
  const { status, tipo, corpo } = await pegar();
  assert.equal(status, 200);
  assert.match(tipo, /application\/json/);
  assert.equal(corpo.ficticio, true);
  assert.equal(corpo.dataReferencia, HOJE);
  assert.equal(corpo.hoje, HOJE);
  assert.deepEqual(corpo.periodo, { dias: 30, inicio: "2026-11-03", fim: HOJE });
  assert.deepEqual(corpo.filtros, { periodo: 30, especie: null, lote: null });
  assert.equal(corpo.semResultado, false);
  assert.deepEqual(corpo.fazenda, { nome: "Fazenda Horizonte", municipio: "Campo Verde", uf: "MS", areaHa: 850 });
  const e = esperado({ dias: 30 });
  conferirCards(corpo, e);
  // Números da spec (D1: BOI-040 vendido).
  assert.equal(corpo.cards.animaisAtivos.total, 67);
  assert.deepEqual(corpo.cards.especies, { bovinos: 39, ovinos: 20, equinos: 8 });
  assert.equal(corpo.cards.confinamento.total, 14);
  // Sem filtro de espécie/lote não há aviso "Fazenda toda".
  assert.equal(corpo.cards.despesas.fazendaToda, false);
  assert.equal(corpo.cards.estoque.fazendaToda, false);
  assert.equal(corpo.cards.resultado.rotulo, "Resultado simplificado (receitas − despesas)");
});

test("espécie = ovino: 20 animais, 0 em confinamento, peso só de ovinos; financeiro igual e fazendaToda", async () => {
  const semFiltro = (await pegar()).corpo;
  const { status, corpo } = await pegar("?especie=ovino");
  assert.equal(status, 200);
  conferirCards(corpo, esperado({ dias: 30, especie: "ovino" }));
  assert.equal(corpo.cards.animaisAtivos.total, 20);
  assert.equal(corpo.cards.confinamento.total, 0);
  assert.ok(corpo.cards.pesoMedio.kg > 25 && corpo.cards.pesoMedio.kg < 60, "peso de ovino");
  assert.deepEqual(corpo.cards.especies, { bovinos: 0, ovinos: 20, equinos: 0 });
  for (const card of ["despesas", "receitas", "resultado"]) {
    assert.equal(corpo.cards[card].valorCentavos, semFiltro.cards[card].valorCentavos, card);
    assert.equal(corpo.cards[card].fazendaToda, true, card);
  }
  assert.equal(corpo.cards.estoque.saldoKg, semFiltro.cards.estoque.saldoKg);
  assert.equal(corpo.cards.estoque.fazendaToda, true);
  assert.equal(corpo.blocos.financeiro.fazendaToda, true);
  assert.deepEqual(corpo.blocos.financeiro.barras, semFiltro.blocos.financeiro.barras);
});

test("lote = Confinamento: 14 ativos, todos em confinamento", async () => {
  const lote = loteId("Confinamento bovinos");
  const { status, corpo } = await pegar(`?lote=${lote}`);
  assert.equal(status, 200);
  conferirCards(corpo, esperado({ dias: 30, lote }));
  assert.equal(corpo.cards.animaisAtivos.total, 14);
  assert.equal(corpo.cards.confinamento.total, 14);
  assert.deepEqual(corpo.cards.especies, { bovinos: 14, ovinos: 0, equinos: 0 });
  assert.deepEqual(corpo.filtros, { periodo: 30, especie: null, lote });
});

test("lote = Recria: nenhum em confinamento", async () => {
  const { corpo } = await pegar(`?lote=${loteId("Recria bovinos")}`);
  assert.equal(corpo.cards.animaisAtivos.total, 25);
  assert.equal(corpo.cards.confinamento.total, 0);
});

test("períodos: 90 dias e 12 meses mudam despesas, receitas e resultado; resultado = receitas − despesas", async () => {
  const d30 = (await pegar("?periodo=30")).corpo;
  const d90 = (await pegar("?periodo=90")).corpo;
  const d365 = (await pegar("?periodo=365")).corpo;
  conferirCards(d90, esperado({ dias: 90 }));
  conferirCards(d365, esperado({ dias: 365 }));
  assert.notEqual(d90.cards.despesas.valorCentavos, d30.cards.despesas.valorCentavos);
  assert.notEqual(d365.cards.despesas.valorCentavos, d90.cards.despesas.valorCentavos);
  // Os dados cobrem ~120 dias: 12 meses pega todos os lançamentos.
  const todas = dados.lancamentos.filter((l) => l.tipo === "despesa").reduce((s, l) => s + l.valor_centavos, 0);
  assert.equal(d365.cards.despesas.valorCentavos, todas);
  for (const c of [d30, d90, d365]) {
    assert.equal(c.cards.resultado.valorCentavos, c.cards.receitas.valorCentavos - c.cards.despesas.valorCentavos);
  }
  // Cards de rebanho não dependem do período.
  assert.equal(d90.cards.animaisAtivos.total, d30.cards.animaisAtivos.total);
  assert.deepEqual([d30.periodo.dias, d90.periodo.dias, d365.periodo.dias], [30, 90, 365]);
});

test("bloco financeiro: semana em 30 dias, mês em 90/365; as barras somam o total dos cards", async () => {
  for (const [periodo, agrupamento] of [[30, "semana"], [90, "mes"], [365, "mes"]]) {
    const { corpo } = await pegar(`?periodo=${periodo}`);
    const f = corpo.blocos.financeiro;
    assert.equal(f.agrupamento, agrupamento);
    assert.equal(f.barras.reduce((s, b) => s + b.despesasCentavos, 0), corpo.cards.despesas.valorCentavos, `despesas ${periodo}`);
    assert.equal(f.barras.reduce((s, b) => s + b.receitasCentavos, 0), corpo.cards.receitas.valorCentavos, `receitas ${periodo}`);
    // Barras em ordem, sem buraco nem sobreposição, cobrindo o período inteiro.
    assert.equal(f.barras[0].inicio, corpo.periodo.inicio);
    assert.equal(f.barras.at(-1).fim, corpo.periodo.fim);
    for (let i = 1; i < f.barras.length; i++) {
      const dia = new Date(Date.parse(`${f.barras[i - 1].fim}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
      assert.equal(f.barras[i].inicio, dia);
    }
  }
  assert.equal((await pegar("?periodo=365")).corpo.blocos.financeiro.barras.length, 13);
});

test("bloco rebanho: contagem por espécie igual ao card", async () => {
  const { corpo } = await pegar();
  assert.deepEqual(corpo.blocos.rebanho, [
    { especie: "bovino", rotulo: "Bovinos", quantidade: 39 },
    { especie: "ovino", rotulo: "Ovinos", quantidade: 20 },
    { especie: "equino", rotulo: "Equinos", quantidade: 8 },
  ]);
});

// Conta independente do gráfico de peso: SEMPRE o mês de hoje e os 5 anteriores (não segue o
// filtro Período); uma série por lote (ordem do id) e depois uma por espécie dos ativos sem lote;
// ponto só com 3+ pesagens no mês.
function janelaEsperada(hoje) {
  const [a, m] = hoje.split("-").map(Number);
  const total = a * 12 + (m - 1) - 5;
  const inicio = `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
  return { meses: 6, inicio, fim: hoje.slice(0, 7) };
}

function esperadoPeso({ hoje = HOJE, d = dados, especie = null, lote = null } = {}) {
  const janela = janelaEsperada(hoje);
  const rotulos = { bovino: "Bovinos", ovino: "Ovinos", equino: "Equinos" };
  const animal = new Map(d.animais.map((a) => [a.id, a]));
  const grupos = [
    ...[...d.lotes].sort((a, b) => a.id - b.id).map((l) => ({
      chave: `lote-${l.id}`, rotulo: l.nome, especie: l.especie, loteId: l.id,
      pertence: (a) => a.lote_id === l.id,
    })),
    ...["bovino", "ovino", "equino"].map((esp) => ({
      chave: `sem-lote-${esp}`, rotulo: `${rotulos[esp]} (sem lote)`, especie: esp, loteId: null,
      pertence: (a) => a.lote_id === null && a.especie === esp,
    })),
  ];
  const series = [];
  for (const g of grupos) {
    const porMes = new Map();
    for (const x of d.pesagens) {
      const a = animal.get(x.animal_id);
      if (a.status !== "ativo" || !g.pertence(a)) continue;
      if ((especie && a.especie !== especie) || (lote && a.lote_id !== lote)) continue;
      const m = x.data.slice(0, 7);
      if (m < janela.inicio || x.data > hoje) continue;
      porMes.set(m, [...(porMes.get(m) ?? []), x.peso_kg]);
    }
    const pontos = [...porMes.entries()]
      .filter(([, pesos]) => pesos.length >= 3)
      .sort(([a], [b]) => a.localeCompare(b))
      // Soma em décimos de kg inteiros: 42,65 exato arredonda para 42,7 (em float daria 42,6).
      .map(([mes, pesos]) => ({ mes, pesoMedioKg: Math.round(pesos.reduce((s, v) => s + Math.round(v * 10), 0) / pesos.length) / 10, pesagens: pesos.length }));
    if (pontos.length) series.push({ chave: g.chave, rotulo: g.rotulo, especie: g.especie, loteId: g.loteId, pontos });
  }
  return { agrupamento: "mes", minimoPesagens: 3, janela, independeDoPeriodo: true, series };
}

const CHAVES_PESO = ["lote-1", "lote-2", "lote-3", "sem-lote-equino"];

test("bloco peso: sempre os últimos 6 meses (o mês de hoje e os 5 anteriores), igual em 30, 90 e 365 dias", async () => {
  const d30 = (await pegar("?periodo=30")).corpo.blocos.peso;
  assert.deepEqual(d30.janela, { meses: 6, inicio: "2026-07", fim: "2026-12" });
  assert.equal(d30.independeDoPeriodo, true);
  assert.equal(d30.agrupamento, "mes");
  assert.equal(d30.minimoPesagens, 3);
  assert.deepEqual(d30, esperadoPeso());
  for (const periodo of [90, 365]) {
    assert.deepEqual((await pegar(`?periodo=${periodo}`)).corpo.blocos.peso, d30, `período ${periodo}`);
  }
  // Com 30 dias, o gráfico ainda mostra meses bem antes do início do período.
  const inicio30 = (await pegar("?periodo=30")).corpo.periodo.inicio;
  assert.ok(d30.series.every((s) => s.pontos[0].mes < inicio30.slice(0, 7)), "pontos anteriores ao período de 30 dias");
});

test("bloco peso: uma série por lote e uma para equinos sem lote; nenhum mês com menos de 3 pesagens", async () => {
  const p = (await pegar()).corpo.blocos.peso;
  assert.equal("pontos" in p, false, "campo antigo pontos saiu");
  assert.deepEqual(
    p.series.map((s) => [s.chave, s.rotulo, s.especie, s.loteId]),
    [
      [`lote-${loteId("Recria bovinos")}`, "Recria bovinos", "bovino", loteId("Recria bovinos")],
      [`lote-${loteId("Confinamento bovinos")}`, "Confinamento bovinos", "bovino", loteId("Confinamento bovinos")],
      [`lote-${loteId("Ovinos")}`, "Ovinos", "ovino", loteId("Ovinos")],
      ["sem-lote-equino", "Equinos (sem lote)", "equino", null],
    ],
  );
  for (const s of p.series) {
    assert.ok(s.pontos.every((pt) => pt.pesagens >= 3), `ponto com menos de 3 pesagens em ${s.chave}`);
    assert.ok(s.pontos.every((pt) => pt.mes >= p.janela.inicio && pt.mes <= p.janela.fim), `ponto fora da janela em ${s.chave}`);
  }
});

// Data do reset muda o dia do mês em que cada pesagem cai; o gráfico tem de aguentar todas.
const DATAS_DE_RESET = ["2026-12-02", "2026-11-28", "2026-11-01", "2026-12-31", "2027-03-15", "2027-02-28", "2027-01-01"];

test("bloco peso em várias datas de reset: 4 séries com 3+ meses e peso médio que nunca cai de um mês para o seguinte", () => {
  for (const hoje of DATAS_DE_RESET) {
    const d = gerarDadosDemo(hoje);
    const banco = abrirBanco(":memory:");
    try {
      aplicarSeed(banco, d);
      for (const periodo of [30, 90, 365]) {
        const p = montarDashboard(banco, { periodo, especie: null, lote: null }, hoje).blocos.peso;
        assert.deepEqual(p, esperadoPeso({ hoje, d }), `${hoje} ${periodo}d`);
        assert.deepEqual(p.series.map((s) => s.chave), CHAVES_PESO, `${hoje}: séries`);
        for (const s of p.series) {
          assert.ok(s.pontos.length >= 3, `${hoje} ${s.chave}: só ${s.pontos.length} meses`);
          for (let i = 1; i < s.pontos.length; i++) {
            assert.ok(
              s.pontos[i].pesoMedioKg >= s.pontos[i - 1].pesoMedioKg,
              `${hoje} ${s.rotulo}: ${s.pontos[i - 1].mes} ${s.pontos[i - 1].pesoMedioKg} -> ${s.pontos[i].mes} ${s.pontos[i].pesoMedioKg}`,
            );
          }
        }
      }
    } finally {
      banco.close();
    }
  }
});

test("bloco peso com filtro: espécie e lote continuam valendo dentro da janela de 6 meses", async () => {
  const ov = (await pegar("?periodo=90&especie=ovino")).corpo.blocos.peso;
  assert.deepEqual(ov, esperadoPeso({ especie: "ovino" }));
  assert.deepEqual(ov.series.map((s) => s.loteId), [loteId("Ovinos")]);
  assert.ok(ov.series[0].pontos.length >= 3);

  const eq = (await pegar("?periodo=30&especie=equino")).corpo.blocos.peso;
  assert.deepEqual(eq, esperadoPeso({ especie: "equino" }));
  assert.deepEqual(eq.series.map((s) => s.chave), ["sem-lote-equino"]);
  assert.ok(eq.series[0].pontos.length >= 3);

  const lote = loteId("Confinamento bovinos");
  const conf = (await pegar(`?periodo=365&especie=bovino&lote=${lote}`)).corpo.blocos.peso;
  assert.deepEqual(conf, esperadoPeso({ especie: "bovino", lote }));
  assert.deepEqual(conf.series.map((s) => s.chave), [`lote-${lote}`]);
});

test("blocos: estoque crítico = [Suplemento mineral]; 6 alertas (5 do seed + 1 calculado, como na tela de Alertas); atividades <= 8, mais novas primeiro", async () => {
  const { corpo } = await pegar();
  assert.deepEqual(corpo.blocos.estoqueCritico.map((p) => p.nome), ["Suplemento mineral"]);
  const sup = corpo.blocos.estoqueCritico[0];
  assert.deepEqual([sup.saldoKg, sup.minimoKg, sup.faltaKg, sup.unidade], [150, 300, 150, "kg"]);

  const alertas = corpo.blocos.alertas;
  // B7: o Dashboard sincroniza os alertas calculados, então mostra o mesmo que a tela de Alertas.
  assert.equal(alertas.length, 6);
  assert.equal(alertas.filter((a) => ["atividade", "sem_pesagem", "despesa_limite"].includes(a.tipo)).length, 2);
  assert.ok(alertas.every((a) => a.status === "novo" || a.status === "visto"));
  const vacina = alertas.find((a) => a.tipo === "vacina");
  assert.equal(vacina.diasParaPrazo, 5);
  assert.equal(vacina.loteNome, "Recria bovinos");
  assert.equal(alertas.find((a) => a.tipo === "sem_pesagem").animalCodigo, "EQU-003");
  assert.equal(alertas.find((a) => a.tipo === "estoque_minimo").produtoNome, "Suplemento mineral");
  // Sem prazo primeiro (já estão valendo), depois por prazo crescente.
  assert.deepEqual(alertas.map((a) => a.tipo), ["estoque_minimo", "sem_pesagem", "atividade", "vacina", "vermifugacao", "parto"]);

  const at = corpo.blocos.atividades;
  assert.ok(at.length > 0 && at.length <= 8);
  for (let i = 1; i < at.length; i++) assert.ok(at[i - 1].data >= at[i].data, "ordem decrescente");
  assert.equal(at[0].tipo, "venda_animal");
  assert.equal(at[0].animalCodigo, "BOI-040");
  assert.equal(at[0].valorCentavos, dados.lancamentos.find((l) => l.origem === "venda_animal").valor_centavos);
  assert.ok(at.every((a) => a.data <= HOJE));
});

test("atividades com espécie = ovino: eventos de animal só de ovinos; os outros continuam", async () => {
  const { corpo } = await pegar("?especie=ovino");
  const at = corpo.blocos.atividades;
  assert.equal(at.length, 8);
  const deAnimal = at.filter((a) => ["entrada_animal", "venda_animal", "pesagem"].includes(a.tipo));
  assert.ok(deAnimal.length > 0);
  assert.ok(deAnimal.every((a) => a.especie === "ovino"));
  assert.ok(at.some((a) => !["entrada_animal", "venda_animal", "pesagem"].includes(a.tipo)));
});

test("erros: período, espécie e lote inválidos dão 400 com mensagem em português", async () => {
  for (const [qs, msg] of [
    ["?periodo=7", /Período inválido/],
    ["?especie=gato", /Espécie inválida/],
    ["?lote=abc", /Lote inválido/],
    ["?lote=999", /Lote inválido/],
    ["?especie=bovino&especie=ovino", /Espécie inválida/],
    ["?especie=bovino'%20OR%201=1--", /Espécie inválida/],
  ]) {
    const { status, tipo, corpo } = await pegar(qs);
    assert.equal(status, 400, qs);
    assert.match(tipo, /application\/json/);
    assert.match(corpo.erro, msg, qs);
    assert.deepEqual(Object.keys(corpo), ["erro"]);
  }
});

test("espécie e lote incompatíveis: 200 com zero e semResultado", async () => {
  const { status, corpo } = await pegar(`?especie=ovino&lote=${loteId("Confinamento bovinos")}`);
  assert.equal(status, 200);
  assert.equal(corpo.semResultado, true);
  assert.equal(corpo.cards.animaisAtivos.total, 0);
  assert.equal(corpo.cards.confinamento.total, 0);
  assert.deepEqual(corpo.cards.especies, { bovinos: 0, ovinos: 0, equinos: 0 });
  assert.equal(corpo.cards.pesoMedio.kg, null);
  assert.equal(corpo.cards.pesoMedio.animaisPesados, 0);
  assert.deepEqual(corpo.blocos.peso, { agrupamento: "mes", minimoPesagens: 3, janela: { meses: 6, inicio: "2026-07", fim: "2026-12" }, independeDoPeriodo: true, series: [] });
  assert.ok(corpo.blocos.rebanho.every((r) => r.quantidade === 0));
});

test("GET /api/filtros lista períodos, espécies e os 3 lotes com a espécie", async () => {
  const res = await fetch(`${base}/api/filtros`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    periodos: [
      { valor: 30, rotulo: "Últimos 30 dias", padrao: true },
      { valor: 90, rotulo: "Últimos 90 dias", padrao: false },
      { valor: 365, rotulo: "Últimos 12 meses", padrao: false },
    ],
    especies: [
      { valor: "bovino", rotulo: "Bovinos" },
      { valor: "ovino", rotulo: "Ovinos" },
      { valor: "equino", rotulo: "Equinos" },
    ],
    lotes: [
      { id: loteId("Recria bovinos"), nome: "Recria bovinos", especie: "bovino" },
      { id: loteId("Confinamento bovinos"), nome: "Confinamento bovinos", especie: "bovino" },
      { id: loteId("Ovinos"), nome: "Ovinos", especie: "ovino" },
    ],
  });
});

test("erro interno: responde 500 em JSON sem pilha nem detalhe do banco", async () => {
  const quebrado = abrirBanco(":memory:");
  aplicarSeed(quebrado, dados);
  const srv = createApp({ db: quebrado, hoje: () => HOJE }).listen(0, "127.0.0.1");
  await new Promise((r) => srv.once("listening", r));
  quebrado.exec("DROP TABLE alertas");
  const erroOriginal = console.error;
  const registrados = [];
  console.error = (...a) => registrados.push(a.join(" "));
  try {
    const res = await fetch(`http://127.0.0.1:${srv.address().port}/api/dashboard`);
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { erro: "Erro interno" });
    assert.ok(registrados.some((l) => /alertas/.test(l)), "o motivo fica no log do servidor");
  } finally {
    console.error = erroOriginal;
    await new Promise((r) => srv.close(r));
    quebrado.close();
  }
});

test("acerto da demo: resultado de 30 dias positivo, com as receitas manuais sem dupla contagem", () => {
  for (const hoje of ["2026-12-02", "2026-11-30", "2027-01-15"]) {
    const db = abrirBanco(":memory:");
    aplicarSeed(db, gerarDadosDemo(hoje));
    const c = montarDashboard(db, { periodo: "30", especie: null, lote: null }, hoje).cards;
    assert.equal(c.resultado.negativo, false, `30 dias em ${hoje}`);
    assert.ok(c.receitas.valorCentavos > c.despesas.valorCentavos);
    // Receitas manuais não mexem em estoque, animal nem venda.
    const extras = db.prepare("SELECT * FROM lancamentos WHERE tipo = 'receita' AND origem = 'manual'").all();
    assert.equal(extras.length, 5);
    assert.ok(extras.every((l) => l.venda_id === null && l.animal_id === null && l.movimentacao_id === null));
    db.close();
  }
});
