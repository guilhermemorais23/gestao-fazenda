// Painel do Financeiro (visual novo): mesmos números da lista e da Visão geral, 6 meses que somam
// o SQL, últimas sem cancelado e contas a vencer = em aberto com data de competência futura.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, entrarComo, contar, HOJE } from "./apoio.mjs";

after(fecharTodos);

const novo = (s, corpo) => enviar(s, "POST", "/api/financeiro/lancamentos", corpo);
const DESPESA = { tipo: "despesa", categoria: "Manutenção", descricao: "Conserto da cerca", valorCentavos: 116_000, dataCompetencia: "2026-12-04", status: "pendente" };

test("totais = resumo da lista; variação do resultado = a da Visão geral", async () => {
  const s = await subir();
  for (const p of ["30", "90", "365"]) {
    const painel = (await get(s, `/api/financeiro/painel?periodo=${p}`)).corpo;
    const lista = (await get(s, `/api/financeiro?periodo=${p}`)).corpo;
    assert.equal(painel.atual.receitasCentavos, lista.resumo.receitasCentavos, `receitas ${p}`);
    assert.equal(painel.atual.despesasCentavos, lista.resumo.despesasCentavos, `despesas ${p}`);
    assert.equal(painel.atual.resultadoCentavos, lista.resumo.resultadoCentavos, `resultado ${p}`);
    assert.equal(painel.periodo.inicio, lista.periodo.inicio);
    // O período anterior tem a mesma duração e termina na véspera.
    const dias = (Date.parse(painel.anterior.fim) - Date.parse(painel.anterior.inicio)) / 86_400_000 + 1;
    assert.equal(dias, Number(p));
    assert.equal(Date.parse(painel.periodo.inicio) - Date.parse(painel.anterior.fim), 86_400_000);
    const ant = contar(
      s.db,
      `SELECT COALESCE(SUM(valor_centavos), 0) n FROM lancamentos WHERE tipo = 'despesa' AND status <> 'cancelado' AND data_competencia BETWEEN '${painel.anterior.inicio}' AND '${painel.anterior.fim}'`,
    );
    assert.equal(painel.anterior.despesasCentavos, ant);
    const topo = (await get(s, `/api/dashboard?periodo=${p}`)).corpo.topo;
    assert.equal(painel.variacao.resultadoPct, topo.financeiro.variacaoPct, `variação ${p}`);
  }
  const todos = (await get(s, "/api/financeiro/painel?periodo=todos")).corpo;
  assert.equal(todos.anterior, null);
  assert.deepEqual(todos.variacao, { receitasPct: null, despesasPct: null, resultadoPct: null });
  assert.equal(todos.periodo.todos, true);
});

test("6 meses de calendário até hoje, somando o SQL (sem cancelado)", async () => {
  const s = await subir();
  const { meses } = (await get(s, "/api/financeiro/painel")).corpo;
  assert.deepEqual(
    meses.pontos.map((m) => m.mes),
    ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"],
  );
  assert.equal(meses.inicio, "2026-07-01");
  assert.equal(meses.fim, HOJE);
  for (const tipo of ["receita", "despesa"]) {
    const sql = contar(
      s.db,
      `SELECT COALESCE(SUM(valor_centavos), 0) n FROM lancamentos WHERE tipo = '${tipo}' AND status <> 'cancelado' AND data_competencia BETWEEN '2026-07-01' AND '${HOJE}'`,
    );
    const soma = meses.pontos.reduce((t, m) => t + (tipo === "receita" ? m.receitasCentavos : m.despesasCentavos), 0);
    assert.equal(soma, sql, tipo);
  }
});

test("últimas: 5, sem cancelado e sem data futura; a vencer: em aberto com data futura", async () => {
  const s = await subir();
  const antes = (await get(s, "/api/financeiro/painel")).corpo;
  assert.equal(antes.ultimas.length, 5);
  assert.equal(antes.vencimentoPor, "data_competencia");
  assert.deepEqual(antes.aVencer, { total: 0, itens: [] }, "o seed nasce pago");

  const a = await novo(s, DESPESA);
  const b = await novo(s, { ...DESPESA, descricao: "Vacinas", valorCentavos: 68_000, dataCompetencia: "2026-12-09", status: "previsto" });
  const r = await novo(s, { ...DESPESA, tipo: "receita", categoria: "Venda de produtos", descricao: "Lã", valorCentavos: 50_000, dataCompetencia: HOJE });
  // Pendente no passado não vence mais (fica na lista em aberto), e pago futuro não é conta.
  await novo(s, { ...DESPESA, descricao: "Atrasada", dataCompetencia: "2026-11-20" });
  await novo(s, { ...DESPESA, descricao: "Paga adiantada", dataCompetencia: "2026-12-10", status: "pago" });
  for (const x of [a, b, r]) assert.equal(x.status, 201, JSON.stringify(x.corpo));

  const depois = (await get(s, "/api/financeiro/painel")).corpo;
  assert.deepEqual(
    depois.aVencer.itens.map((l) => [l.id, l.dias]),
    [
      [r.corpo.id, 0],
      [a.corpo.id, 2],
      [b.corpo.id, 7],
    ],
  );
  assert.equal(depois.aVencer.total, 3);
  assert.equal(depois.aVencer.itens[1].valorCentavos, 116_000);
  assert.ok(depois.ultimas.every((l) => l.dataCompetencia <= HOJE && l.status !== "cancelado"));
  assert.equal(depois.ultimas[0].id, r.corpo.id, "a mais recente primeiro");

  // Cancelar tira das últimas e das contas a vencer.
  const c = await enviar(s, "PUT", `/api/financeiro/lancamentos/${r.corpo.id}`, { status: "cancelado" });
  assert.equal(c.status, 200, JSON.stringify(c.corpo));
  const fim = (await get(s, "/api/financeiro/painel")).corpo;
  assert.ok(!fim.ultimas.some((l) => l.id === r.corpo.id));
  assert.ok(!fim.aVencer.itens.some((l) => l.id === r.corpo.id));
});

test("período inválido: 400; com login, o Campo não vê o painel", async () => {
  const s = await subir();
  for (const q of ["?periodo=7", "?periodo=abc", "?periodo=30&periodo=90"]) {
    const r = await get(s, `/api/financeiro/painel${q}`);
    assert.equal(r.status, 400, q);
  }
  const l = await subir({ auth: true });
  const campo = await entrarComo(l, "campo", "fazenda-campo");
  assert.equal((await get(l, "/api/financeiro/painel", campo)).status, 403);
  const admin = await entrarComo(l, "admin", "fazenda-admin");
  assert.equal((await get(l, "/api/financeiro/painel", admin)).status, 200);
});
