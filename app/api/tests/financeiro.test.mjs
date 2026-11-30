// Financeiro (Parte 7): resumo igual ao Dashboard, lançamento manual com auditoria, cancelamento
// (nunca apagar), lançamento automático travado e custo consolidado por animal e lote.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, cards, contar } from "./apoio.mjs";

after(fecharTodos);

const novo = (s, corpo) => enviar(s, "POST", "/api/financeiro/lancamentos", corpo);
const DESPESA = { tipo: "despesa", categoria: "Manutenção", descricao: "Troca de bebedouro", valorCentavos: 45_000, dataCompetencia: "2026-12-01", status: "pago" };

test("resumo do Financeiro = cards do Dashboard; por categoria soma o total", async () => {
  const s = await subir();
  for (const p of ["30", "90", "365"]) {
    const f = (await get(s, `/api/financeiro?periodo=${p}`)).corpo;
    const c = await cards(s, `?periodo=${p}`);
    assert.equal(f.resumo.receitasCentavos, c.receitas.valorCentavos, `receitas ${p}`);
    assert.equal(f.resumo.despesasCentavos, c.despesas.valorCentavos, `despesas ${p}`);
    assert.equal(f.resumo.resultadoCentavos, c.resultado.valorCentavos, `resultado ${p}`);
    assert.equal(f.porCategoria.despesas.reduce((t, x) => t + x.valorCentavos, 0), f.resumo.despesasCentavos);
    assert.equal(f.porCategoria.receitas.reduce((t, x) => t + x.valorCentavos, 0), f.resumo.receitasCentavos);
  }
  const todos = (await get(s, "/api/financeiro?periodo=todos")).corpo;
  assert.equal(todos.total, contar(s.db, "SELECT COUNT(*) n FROM lancamentos"));
  assert.ok(todos.lancamentos.every((l) => l.status === "pago"), "o seed nasce pago");
  const venda = todos.lancamentos.find((l) => l.origem.tipo === "venda_animal");
  assert.equal(venda.origem.href, "/vendas/1");
  assert.equal(venda.automatico, true);
});

test("despesa manual: 201, soma no Dashboard, auditoria e filtros", async () => {
  const s = await subir();
  const antes = await cards(s);
  const r = await novo(s, { ...DESPESA, contraparte: "Casa do Criador (fictícia)", formaPagamento: "pix" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  const depois = await cards(s);
  assert.equal(depois.despesas.valorCentavos, antes.despesas.valorCentavos + 45_000);
  assert.equal(depois.receitas.valorCentavos, antes.receitas.valorCentavos);
  const d = (await get(s, `/api/financeiro/lancamentos/${r.corpo.id}`)).corpo;
  assert.equal(d.lancamento.dataPagamento, "2026-12-01", "pago sem data = data de competência");
  assert.equal(d.lancamento.origem.tipo, "manual");
  assert.equal(d.auditoria[0].acao, "criado");
  assert.equal(d.auditoria[0].usuario, "demo");
  const filtrado = (await get(s, "/api/financeiro?categoria=Manuten%C3%A7%C3%A3o&tipo=despesa")).corpo;
  assert.ok(filtrado.lancamentos.every((l) => l.categoria === "Manutenção" && l.tipo === "despesa"));
  assert.ok(filtrado.lancamentos.some((l) => l.id === r.corpo.id));
  // Previsto com data futura: aparece em aberto (a pagar), fora do período de hoje.
  const p = await novo(s, { ...DESPESA, descricao: "Vacinas de janeiro", dataCompetencia: "2027-01-10", status: "previsto" });
  assert.equal(p.status, 201);
  const f = (await get(s, "/api/financeiro?status=em_aberto&periodo=todos")).corpo;
  assert.equal(f.resumo.aPagarCentavos, 45_000);
  assert.deepEqual(f.lancamentos.map((l) => l.id), [p.corpo.id]);
});

test("validação: categoria só automática, valor, descrição, vínculo duplo, campo estranho e status", async () => {
  const s = await subir();
  const n = contar(s.db, "SELECT COUNT(*) n FROM lancamentos");
  const casos = [
    [{ ...DESPESA, categoria: "Compra de animais" }, "categoria", /Entrada de animal/],
    [{ ...DESPESA, tipo: "receita", categoria: "Venda de animais" }, "categoria", /Vendas/],
    [{ ...DESPESA, tipo: "receita" }, "categoria", /receita/],
    [{ ...DESPESA, valorCentavos: 0 }, "valorCentavos", /maior que 0/],
    [{ ...DESPESA, valorCentavos: 12.5 }, "valorCentavos", /inteiro/],
    [{ ...DESPESA, descricao: "  " }, "descricao", /descrição/],
    [{ ...DESPESA, descricao: "a\nb" }, "descricao", /linha/],
    [{ ...DESPESA, loteId: 1, animalCodigo: "BOI-001" }, "loteId", /não aos dois/],
    [{ ...DESPESA, animalCodigo: "BOI-999" }, "animalCodigo", /Não existe/],
    [{ ...DESPESA, loteId: 99 }, "loteId", /não existe/],
    [{ ...DESPESA, status: "cancelado" }, "status", /nasce/],
    [{ ...DESPESA, status: "pendente", dataPagamento: "2026-12-01" }, "dataPagamento", /pago/],
    [{ ...DESPESA, dataPagamento: "2026-12-05" }, "dataPagamento", /futuro/],
    [{ ...DESPESA, dataCompetencia: "2028-01-01" }, "dataCompetencia", /um ano/],
    [{ ...DESPESA, formaPagamento: "bitcoin" }, "formaPagamento", /inválida/],
    [{ ...DESPESA, origem: "venda_animal" }, "origem", /reconhecido/],
  ];
  for (const [corpo, campo, msg] of casos) {
    const r = await novo(s, corpo);
    assert.equal(r.status, 400, `${campo}: ${JSON.stringify(r.corpo)}`);
    assert.match(r.corpo.campos[campo], msg, campo);
  }
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM lancamentos"), n, "nada gravado");
  assert.equal((await enviar(s, "POST", "/api/financeiro/lancamentos", "tipo=despesa", "application/x-www-form-urlencoded")).status, 415);
  assert.equal((await get(s, "/api/financeiro?periodo=7")).status, 400);
  assert.equal((await get(s, "/api/financeiro?categoria=Qualquer")).status, 400);
  assert.equal((await get(s, "/api/financeiro/lancamentos/abc")).status, 404);
});

test("cancelar o manual: sai do Dashboard e da soma, continua na lista; não volta; nunca é apagado", async () => {
  const s = await subir();
  const antes = await cards(s);
  const { corpo } = await novo(s, DESPESA);
  const r = await enviar(s, "PUT", `/api/financeiro/lancamentos/${corpo.id}`, { ...DESPESA, status: "cancelado" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.deepEqual((await cards(s)).despesas, antes.despesas);
  const d = (await get(s, `/api/financeiro/lancamentos/${corpo.id}`)).corpo;
  assert.equal(d.lancamento.status, "cancelado");
  assert.equal(d.lancamento.dataPagamento, null);
  assert.equal(d.auditoria[0].acao, "anulado");
  const volta = await enviar(s, "PUT", `/api/financeiro/lancamentos/${corpo.id}`, { ...DESPESA, status: "pago" });
  assert.equal(volta.status, 400);
  assert.match(volta.corpo.campos.status, /não volta/);
  assert.equal((await enviar(s, "DELETE", `/api/financeiro/lancamentos/${corpo.id}`)).status, 405);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM lancamentos WHERE id = ?", corpo.id), 1);
});

test("automático (compra/venda): valor e cancelamento travados; status e pagamento mudam", async () => {
  const s = await subir();
  const compra = s.db.prepare("SELECT * FROM lancamentos WHERE origem = 'compra_animais'").get();
  const base = { tipo: "despesa", categoria: compra.categoria, descricao: compra.descricao, valorCentavos: compra.valor_centavos, dataCompetencia: compra.data_competencia };
  let r = await enviar(s, "PUT", `/api/financeiro/lancamentos/${compra.id}`, { ...base, valorCentavos: 1 });
  assert.equal(r.status, 400);
  assert.match(r.corpo.campos.valorCentavos, /compra ou pela venda/);
  r = await enviar(s, "PUT", `/api/financeiro/lancamentos/${compra.id}`, { ...base, status: "cancelado" });
  assert.equal(r.status, 400);
  assert.match(r.corpo.campos.status, /não é cancelado/);
  r = await enviar(s, "PUT", `/api/financeiro/lancamentos/${compra.id}`, { ...base, status: "pendente", observacao: "Segunda parcela em aberto" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  const d = (await get(s, `/api/financeiro/lancamentos/${compra.id}`)).corpo.lancamento;
  assert.equal(d.status, "pendente");
  assert.equal(d.valorCentavos, compra.valor_centavos);
  assert.equal(d.observacao, "Segunda parcela em aberto");
  // O banco também recusa cancelar automático (CHECK).
  assert.throws(() => s.db.prepare("UPDATE lancamentos SET status = 'cancelado', data_pagamento = NULL WHERE id = ?").run(compra.id), /CHECK/);
});

test("custo consolidado: despesa ligada ao lote é rateada por cabeça; ligada ao animal vai inteira", async () => {
  const s = await subir();
  const loteAntes = (await get(s, "/api/lotes/2")).corpo.custoConsolidado;
  const boiAntes = (await get(s, "/api/animais/BOI-031")).corpo.custoConsolidado;
  // 14 animais ativos no confinamento em 01/12: R$ 140,00 -> R$ 10,00 cada.
  assert.equal((await novo(s, { ...DESPESA, valorCentavos: 14_000, loteId: 2 })).status, 201);
  assert.equal((await novo(s, { ...DESPESA, descricao: "Curativo", valorCentavos: 2_500, animalCodigo: "boi-031" })).status, 201);
  const lote = (await get(s, "/api/lotes/2")).corpo.custoConsolidado;
  const boi = (await get(s, "/api/animais/BOI-031")).corpo.custoConsolidado;
  assert.equal(lote.outrosCentavos, loteAntes.outrosCentavos + 14_000 + 2_500);
  assert.equal(lote.totalCentavos, lote.aquisicaoCentavos + lote.alimentacaoCentavos + lote.sanidadeCentavos + lote.outrosCentavos);
  assert.equal(boi.outrosCentavos, boiAntes.outrosCentavos + 1_000 + 2_500);
  assert.equal(boi.aquisicaoCentavos, 320_000);
  assert.equal(boi.totalCentavos, boi.aquisicaoCentavos + boi.alimentacaoCentavos + boi.sanidadeCentavos + boi.outrosCentavos);
  // O BOI-040 vendido antes da despesa não entra no rateio; o resultado dele é receita − custos.
  const v = (await get(s, "/api/animais/BOI-040")).corpo;
  assert.equal(v.custoConsolidado.outrosCentavos, 0);
  assert.equal(v.custoConsolidado.venda.resultadoCentavos, v.custoConsolidado.venda.receitaCentavos - v.custoConsolidado.totalCentavos);
  assert.equal(v.animal.venda.id, 1);
});

test("segurança da Parte 7: competência de mais de 10 anos atrás é recusada", async () => {
  const s = await subir();
  const r = await enviar(s, "POST", "/api/financeiro/lancamentos", { tipo: "despesa", categoria: "Combustível", descricao: "Diesel", valorCentavos: 1000, dataCompetencia: "2010-01-01", status: "pendente" });
  assert.equal(r.status, 400);
  assert.match(r.corpo.campos.dataCompetencia, /10 anos/);
});
