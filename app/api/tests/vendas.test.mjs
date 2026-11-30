// Venda de animal (Parte 7): 1 receita (+ 1 despesa de frete/comissão) por venda, animal vendido sem
// apagar a ficha, pesagem de saída, tudo ou nada e índices que impedem receita duplicada.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, cards, contar } from "./apoio.mjs";

after(fecharTodos);

const vender = (s, corpo) => enviar(s, "POST", "/api/vendas", corpo);
const VENDA = {
  animais: ["BOI-026", "BOI-027"],
  data: "2026-12-02",
  comprador: "Frigorífico Boa Carne (fictício)",
  modoPreco: "kg",
  precoCentavos: 1_200,
  pesos: { "BOI-026": 520.5, "BOI-027": 498 },
  despesasCentavos: 30_001,
  despesasDescricao: "Frete e comissão",
  recebimento: "recebido",
  formaPagamento: "transferencia",
};
const totais = (db) => db.prepare("SELECT (SELECT COUNT(*) FROM lancamentos) l, (SELECT COUNT(*) FROM vendas) v, (SELECT COUNT(*) FROM pesagens) p, (SELECT COUNT(*) FROM animais WHERE status = 'ativo') a").get();

test("seed: a venda do BOI-040 é um registro de venda com a mesma receita", async () => {
  const s = await subir();
  const l = (await get(s, "/api/vendas")).corpo;
  assert.equal(l.total, 1);
  const v = l.vendas[0];
  assert.deepEqual(v.animais.map((a) => a.codigo), ["BOI-040"]);
  assert.equal(v.modoPreco, "kg");
  assert.equal(v.recebimento, "recebido");
  const receita = s.db.prepare("SELECT * FROM lancamentos WHERE origem = 'venda_animal'").get();
  assert.equal(v.valorTotalCentavos, receita.valor_centavos);
  assert.equal(v.receitaLancamentoId, receita.id);
});

test("venda por kg de 2 animais: 1 receita + 1 despesa, animais vendidos, pesagem de saída e Dashboard", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const c0 = await cards(s);
  const r = await vender(s, VENDA);
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  // 520,5 × 12,00 = 6.246,00; 498 × 12,00 = 5.976,00.
  assert.equal(r.corpo.valorTotalCentavos, 624_600 + 597_600);
  const depois = totais(s.db);
  assert.equal(depois.l, antes.l + 2, "1 receita + 1 despesa");
  assert.equal(depois.v, antes.v + 1);
  assert.equal(depois.p, antes.p + 2, "pesagem de saída dos dois");
  assert.equal(depois.a, antes.a - 2);
  const c1 = await cards(s);
  assert.equal(c1.receitas.valorCentavos, c0.receitas.valorCentavos + 1_222_200);
  assert.equal(c1.despesas.valorCentavos, c0.despesas.valorCentavos + 30_001);
  assert.equal(c1.animaisAtivos.total, c0.animaisAtivos.total - 2);
  const d = (await get(s, `/api/vendas/${r.corpo.id}`)).corpo.venda;
  assert.deepEqual(d.animais.map((a) => [a.codigo, a.valorCentavos, a.despesasCentavos]), [["BOI-026", 624_600, 15_001], ["BOI-027", 597_600, 15_000]]);
  assert.equal(d.liquidoCentavos, 1_222_200 - 30_001);
  // A ficha continua, com status vendido, saída na data e a venda ligada.
  const f = (await get(s, "/api/animais/BOI-026")).corpo;
  assert.equal(f.animal.status, "vendido");
  assert.equal(f.animal.dataSaida, "2026-12-02");
  assert.equal(f.animal.venda.valorCentavos, 624_600);
  assert.equal(f.pesoAtualKg, 520.5);
  assert.equal(f.pesagens.at(-1).tipo, "saida");
  assert.equal(f.custoConsolidado.venda.despesasCentavos, 15_001);
  assert.ok(f.linhaDoTempo.some((e) => e.tipo === "venda"));
  assert.equal(f.auditoria[0].mudancas[0].depois, "vendido");
  // Um animal de cada venda tem no máximo uma receita.
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM lancamentos WHERE venda_id = ? AND origem = 'venda_animal'", r.corpo.id), 1);
  assert.throws(
    () =>
      s.db
        .prepare("INSERT INTO lancamentos (tipo, categoria, descricao, valor_centavos, data_competencia, origem, venda_id) VALUES ('receita', 'Venda de animais', 'x', 1, '2026-12-02', 'venda_animal', ?)")
        .run(r.corpo.id),
    /UNIQUE/,
  );
  // Dashboard: atividade da venda agrupa os dois animais.
  const at = (await get(s, "/api/dashboard")).corpo.blocos.atividades;
  assert.equal(at[0].descricao, "Venda de 2 bovinos");
  assert.equal(at[0].valorCentavos, 1_222_200);
});

test("venda por cabeça, pendente: receita pendente entra no a receber; sem despesa; sem peso, sem pesagem", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const r = await vender(s, { animais: ["OVI-001", "OVI-002", "OVI-003"], data: "2026-12-01", comprador: "Sítio Vizinho (fictício)", modoPreco: "cabeca", precoCentavos: 85_000, recebimento: "pendente" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.equal(r.corpo.valorTotalCentavos, 255_000);
  assert.equal(r.corpo.despesaId, null);
  assert.equal(totais(s.db).l, antes.l + 1);
  assert.equal(totais(s.db).p, antes.p);
  const f = (await get(s, "/api/financeiro?status=em_aberto&periodo=todos")).corpo;
  assert.equal(f.resumo.aReceberCentavos, 255_000);
  // Receita de vários animais não aponta um animal só.
  assert.equal(s.db.prepare("SELECT animal_id FROM lancamentos WHERE id = ?").get(r.corpo.receitaId).animal_id, null);
  // Recebeu: muda o status no financeiro.
  const l = s.db.prepare("SELECT * FROM lancamentos WHERE id = ?").get(r.corpo.receitaId);
  const p = await enviar(s, "PUT", `/api/financeiro/lancamentos/${l.id}`, { status: "pago", dataPagamento: "2026-12-02" });
  assert.equal(p.status, 200, JSON.stringify(p.corpo));
  assert.equal((await get(s, `/api/vendas/${r.corpo.id}`)).corpo.venda.recebimento, "recebido");
});

test("tudo ou nada: animal vendido, inexistente, repetido ou data antes da pesagem -> nada gravado", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const casos = [
    [{ ...VENDA, animais: ["BOI-026", "BOI-040"], pesos: { "BOI-026": 500, "BOI-040": 500 } }, /BOI-040: Já está fora/],
    [{ ...VENDA, animais: ["BOI-026", "BOI-999"], pesos: { "BOI-026": 500 } }, /BOI-999: Animal não encontrado/],
    [{ ...VENDA, animais: ["BOI-026", "BOI-026"] }, /duas vezes/],
    [{ ...VENDA, data: "2026-11-01" }, /pesagem em/],
    [{ ...VENDA, pesos: { "BOI-026": 520.5 } }, /BOI-027: Informe o peso/],
    [{ ...VENDA, pesos: { "BOI-026": 9000, "BOI-027": 498 } }, /no máximo/],
  ];
  for (const [corpo, msg] of casos) {
    const r = await vender(s, corpo);
    assert.equal(r.status, 400, JSON.stringify(r.corpo));
    assert.match(r.corpo.campos.animais, msg);
  }
  const outros = [
    [{ ...VENDA, comprador: "" }, "comprador"],
    [{ ...VENDA, precoCentavos: 0 }, "precoCentavos"],
    [{ ...VENDA, modoPreco: "arroba" }, "modoPreco"],
    [{ ...VENDA, recebimento: "talvez" }, "recebimento"],
    [{ ...VENDA, data: "2026-12-03" }, "data"],
    [{ ...VENDA, despesasCentavos: -1 }, "despesasCentavos"],
    [{ ...VENDA, animais: [] }, "animais"],
    [{ ...VENDA, extra: 1 }, "extra"],
  ];
  for (const [corpo, campo] of outros) {
    const r = await vender(s, corpo);
    assert.equal(r.status, 400, campo);
    assert.ok(r.corpo.campos[campo], `${campo}: ${JSON.stringify(r.corpo.campos)}`);
  }
  assert.deepEqual(totais(s.db), antes);
  assert.equal((await enviar(s, "DELETE", "/api/vendas/1")).status, 405);
});

test("o animal vendido não volta pela edição e não recebe pesagem nova", async () => {
  const s = await subir();
  assert.equal((await vender(s, { ...VENDA, animais: ["BOI-026"], pesos: { "BOI-026": 520.5 } })).status, 201);
  const e = await enviar(s, "PUT", "/api/animais/BOI-026", { status: "ativo" });
  assert.equal(e.status, 400);
  assert.equal((await vender(s, { ...VENDA, animais: ["BOI-026"], pesos: { "BOI-026": 520.5 } })).status, 400, "não vende duas vezes");
});

test("segurança da Parte 7: despesas da venda não passam do valor da venda", async () => {
  const s = await subir();
  const r = await enviar(s, "POST", "/api/vendas", { animais: ["BOI-001"], data: "2026-12-02", comprador: "Comprador (fictício)", modoPreco: "total", precoCentavos: 1000, despesasCentavos: 2000, recebimento: "pendente" });
  assert.equal(r.status, 400);
  assert.match(r.corpo.campos.despesasCentavos, /não podem passar/);
});
