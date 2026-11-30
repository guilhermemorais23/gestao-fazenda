// Entrada de animal (Parte 5): compra, nascimento e transferência, de um ou de vários animais.
// A compra lança UMA despesa (spec 13.4); nascimento e transferência não lançam nada.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { HOJE, AGORA, subir, fecharTodos, get, enviar, cards, contar } from "./apoio.mjs";
import { ratear } from "../src/regras.mjs";

after(fecharTodos);

const garrote = (extra = {}) => ({ sexo: "M", categoria: "garrote", ...extra });
const COMPRA = {
  tipo: "compra",
  data: "2026-11-30",
  especie: "bovino",
  raca: "Nelore",
  loteId: 2,
  localId: 5,
  fornecedor: "Fazenda Santa Clara (fictícia)",
  responsavel: "João (capataz)",
  documento: "NF 123",
  observacoes: "Chegaram bem.",
  valorTotalCentavos: 1_000_001,
  animais: [garrote({ brinco: "nv-01", pesoKg: 350.4 }), garrote({ pesoKg: 362 }), garrote()],
};

const totais = (db) =>
  db.prepare("SELECT (SELECT COUNT(*) FROM animais) a, (SELECT COUNT(*) FROM lancamentos) l, (SELECT COUNT(*) FROM entradas) e, (SELECT COUNT(*) FROM pesagens) p, (SELECT COUNT(*) FROM auditoria) au").get();

test("ratear: partes inteiras que somam exatamente o total; a diferença vai para os primeiros", () => {
  assert.deepEqual(ratear(1_000_001, 3), [333_334, 333_334, 333_333]);
  assert.deepEqual(ratear(3_200_000, 10), Array(10).fill(320_000));
  assert.deepEqual(ratear(5, 7), [1, 1, 1, 1, 1, 0, 0]);
  for (const [t, n] of [[999_999_999, 7], [1, 1], [123_457, 200]]) {
    const p = ratear(t, n);
    assert.equal(p.length, n);
    assert.equal(p.reduce((s, x) => s + x, 0), t);
    assert.ok(p.every(Number.isInteger));
    assert.ok(Math.max(...p) - Math.min(...p) <= 1);
  }
});

test("compra de 3 bovinos: 3 animais, 1 entrada e exatamente 1 despesa com o valor total", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const r = await enviar(s, "POST", "/api/entradas", COMPRA);
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo.codigos, ["BOI-041", "BOI-042", "BOI-043"]);
  assert.equal(r.location, `/api/entradas/${r.corpo.id}`);
  const depois = totais(s.db);
  assert.equal(depois.a - antes.a, 3);
  assert.equal(depois.e - antes.e, 1);
  assert.equal(depois.l - antes.l, 1, "uma despesa só");
  assert.equal(depois.p - antes.p, 2, "duas pesagens de entrada");

  const lanc = s.db.prepare("SELECT * FROM lancamentos WHERE id = ?").get(r.corpo.lancamentoId);
  assert.equal(lanc.tipo, "despesa");
  assert.equal(lanc.origem, "compra_animais");
  assert.equal(lanc.valor_centavos, 1_000_001);
  assert.equal(lanc.data_competencia, "2026-11-30");
  assert.equal(lanc.lote_id, 2);
  assert.equal(lanc.entrada_id, r.corpo.id);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM lancamentos WHERE entrada_id = ?", r.corpo.id), 1);

  // Custo de aquisição: rateio exato, soma = total.
  const custos = s.db.prepare("SELECT custo_aquisicao_centavos c FROM animais WHERE entrada_id = ? ORDER BY codigo").all(r.corpo.id).map((x) => x.c);
  assert.deepEqual(custos, [333_334, 333_334, 333_333]);

  const f = (await get(s, "/api/animais/BOI-041")).corpo;
  assert.equal(f.custoAquisicaoCentavos, 333_334);
  assert.equal(f.animal.origem, "compra");
  assert.equal(f.animal.brinco, "NV-01");
  assert.equal(f.animal.raca, "Nelore");
  assert.equal(f.animal.loteId, 2);
  assert.equal(f.animal.localId, 5);
  assert.deepEqual(f.animal.entrada, {
    id: r.corpo.id, tipo: "compra", tipoRotulo: "Compra", data: "2026-11-30", quantidade: 3,
    fornecedor: "Fazenda Santa Clara (fictícia)", documento: "NF 123", lancamentoId: r.corpo.lancamentoId, valorTotalCentavos: 1_000_001,
  });
  assert.equal(f.pesoAtualKg, 350.4);
  assert.equal(f.pesagens[0].tipo, "entrada");
  assert.equal(f.auditoria.length, 1);
  assert.equal(f.auditoria[0].acao, "criado");
  assert.equal(f.auditoria[0].usuario, "demo");
  assert.equal(f.auditoria[0].dataHora, AGORA);
  assert.equal((await get(s, "/api/animais/BOI-043")).corpo.custoAquisicaoCentavos, 333_333);

  // Resumo da entrada.
  const e = await get(s, `/api/entradas/${r.corpo.id}`);
  assert.equal(e.status, 200);
  assert.equal(e.corpo.quantidade, 3);
  assert.equal(e.corpo.valorTotalCentavos, 1_000_001);
  assert.equal(e.corpo.loteNome, "Confinamento bovinos");
  assert.equal(e.corpo.localNome, "Curral de manejo");
  assert.equal(e.corpo.lancamento.valorCentavos, 1_000_001);
  assert.match(e.corpo.lancamento.descricao, /Compra de 3 bovinos \(BOI-041 a BOI-043\)/);
  assert.deepEqual(e.corpo.animais.map((a) => [a.codigo, a.custoAquisicaoCentavos, a.pesoEntradaKg]), [
    ["BOI-041", 333_334, 350.4], ["BOI-042", 333_334, 362], ["BOI-043", 333_333, null],
  ]);
  // A despesa aparece no detalhe do lote.
  const lote = (await get(s, "/api/lotes/2")).corpo;
  assert.ok(lote.lancamentos.some((l) => l.id === r.corpo.lancamentoId && l.valorCentavos === 1_000_001));
});

test("compra por valor por cabeça: total = cabeça × quantidade; compra sem lote é aceita", async () => {
  const s = await subir();
  const corpo = { ...COMPRA, loteId: null, valorTotalCentavos: undefined, valorCabecaCentavos: 250_050, animais: [garrote(), garrote()] };
  const r = await enviar(s, "POST", "/api/entradas", corpo);
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  const l = s.db.prepare("SELECT valor_centavos v, lote_id FROM lancamentos WHERE id = ?").get(r.corpo.lancamentoId);
  assert.deepEqual({ ...l }, { v: 500_100, lote_id: null });
  assert.equal((await get(s, `/api/entradas/${r.corpo.id}`)).corpo.valorTotalCentavos, 500_100);
});

test("nascimento e transferência: criam os animais e 0 lançamentos", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const nasc = await enviar(s, "POST", "/api/entradas", {
    tipo: "nascimento", data: "2026-12-01", especie: "ovino", loteId: 3, localId: 3,
    animais: [{ sexo: "F", categoria: "cordeira", pesoKg: 3.8 }, { sexo: "M", categoria: "cordeiro", nascimento: "2026-12-01" }],
  });
  assert.equal(nasc.status, 201, JSON.stringify(nasc.corpo));
  assert.equal(nasc.corpo.lancamentoId, null);
  assert.deepEqual(nasc.corpo.codigos, ["OVI-021", "OVI-022"]);
  const f = (await get(s, "/api/animais/OVI-021")).corpo;
  assert.equal(f.animal.nascimento, "2026-12-01", "nascido na fazenda: nascimento = data da entrada");
  assert.equal(f.animal.origem, "nascimento");
  assert.equal(f.custoAquisicaoCentavos, null);

  const transf = await enviar(s, "POST", "/api/entradas", {
    tipo: "transferencia", data: "2026-11-28", especie: "equino", localId: 2, fornecedor: "Fazenda do irmão",
    animais: [{ sexo: "F", categoria: "egua", nome: "Brisa", nascimento: "2019-05-01", pesoKg: 410 }],
  });
  assert.equal(transf.status, 201, JSON.stringify(transf.corpo));
  assert.equal(transf.corpo.lancamentoId, null);
  const depois = totais(s.db);
  assert.equal(depois.l, antes.l, "nenhum lançamento");
  assert.equal(depois.a - antes.a, 3);
  assert.equal(depois.e - antes.e, 2);
  assert.equal((await get(s, "/api/animais/EQU-009")).corpo.animal.nome, "Brisa");
});

test("validações: data futura, lote de outra espécie, valor zero/fracionado, valor em nascimento, nada é gravado", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const casos = [
    [{ ...COMPRA, data: "2026-12-03" }, ["data"]],
    [{ ...COMPRA, loteId: 3 }, ["loteId"]],
    [{ ...COMPRA, valorTotalCentavos: 0 }, ["valorTotalCentavos"]],
    [{ ...COMPRA, valorTotalCentavos: 100.5 }, ["valorTotalCentavos"]],
    [{ ...COMPRA, valorTotalCentavos: "1000" }, ["valorTotalCentavos"]],
    [{ ...COMPRA, valorTotalCentavos: undefined }, ["valorTotalCentavos"]],
    [{ ...COMPRA, valorCabecaCentavos: 100 }, ["valorCabecaCentavos"]],
    [{ ...COMPRA, tipo: "nascimento", valorTotalCentavos: 100, animais: [garrote()] }, ["valorTotalCentavos"]],
    [{ ...COMPRA, tipo: "doacao" }, ["tipo"]],
    [{ ...COMPRA, localId: 6 }, ["localId"]],
    [{ ...COMPRA, animais: [] }, ["animais"]],
    [{ ...COMPRA, documento: "NF\n1" }, ["documento"]],
    [{ ...COMPRA, extra: 1 }, ["extra"]],
    [{}, ["tipo", "data", "especie", "localId", "animais"]],
  ];
  for (const [corpo, campos] of casos) {
    const r = await enviar(s, "POST", "/api/entradas", corpo);
    assert.equal(r.status, 400, JSON.stringify(corpo));
    assert.deepEqual(Object.keys(r.corpo.campos).sort(), [...campos].sort(), JSON.stringify(r.corpo.campos));
  }
  assert.deepEqual({ ...totais(s.db) }, { ...antes });
});

test("grupo tudo ou nada: um animal ruim e nada é gravado; o erro aponta a linha", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const r = await enviar(s, "POST", "/api/entradas", {
    ...COMPRA,
    animais: [garrote(), { sexo: "F", categoria: "garrote" }, garrote({ brinco: "BR-0001" }), garrote({ pesoKg: 1600 }), garrote({ brinco: "X1" }), garrote({ brinco: "x1" })],
  });
  assert.equal(r.status, 400);
  assert.match(r.corpo.erro, /Nada foi gravado/);
  assert.deepEqual(Object.keys(r.corpo.animais), ["2", "3", "4", "6"]);
  assert.match(r.corpo.animais["2"], /macho/);
  assert.match(r.corpo.animais["3"], /BR-0001 já está em uso \(BOI-001\)/);
  assert.match(r.corpo.animais["4"], /1\.500 kg/);
  assert.match(r.corpo.animais["6"], /repetido/);
  assert.match(r.corpo.campos.animais, /^Linha 2:/);
  // Nascimento: data de nascimento diferente da entrada é recusada; nascimento depois da entrada também.
  const n = await enviar(s, "POST", "/api/entradas", { tipo: "nascimento", data: "2026-12-01", especie: "ovino", localId: 3, animais: [{ sexo: "F", categoria: "cordeira", nascimento: "2026-11-01" }] });
  assert.equal(n.status, 400);
  assert.ok(n.corpo.animais["1"]);
  const t = await enviar(s, "POST", "/api/entradas", { ...COMPRA, animais: [garrote({ nascimento: "2026-12-01" })] });
  assert.equal(t.status, 400);
  assert.match(t.corpo.animais["1"], /nascimento/i);
  // Ovino com peso acima do limite da espécie (200 kg).
  const o = await enviar(s, "POST", "/api/entradas", { tipo: "transferencia", data: "2026-12-01", especie: "ovino", localId: 3, animais: [{ sexo: "F", categoria: "ovelha", pesoKg: 250 }] });
  assert.equal(o.status, 400);
  assert.match(o.corpo.animais["1"], /200 kg/);
  assert.deepEqual({ ...totais(s.db) }, { ...antes });
});

test("limite de 200 animais por entrada; 201 com 200 animais e uma só despesa", async () => {
  const s = await subir();
  const muitos = Array.from({ length: 201 }, () => garrote());
  const r = await enviar(s, "POST", "/api/entradas", { ...COMPRA, animais: muitos });
  assert.equal(r.status, 400);
  assert.match(r.corpo.campos.animais, /200/);
  const ok = await enviar(s, "POST", "/api/entradas", { ...COMPRA, valorTotalCentavos: 123_457, animais: muitos.slice(1) });
  assert.equal(ok.status, 201, JSON.stringify(ok.corpo).slice(0, 300));
  assert.equal(ok.corpo.codigos.length, 200);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM lancamentos WHERE entrada_id = ?", ok.corpo.id), 1);
  assert.equal(contar(s.db, "SELECT SUM(custo_aquisicao_centavos) n FROM animais WHERE entrada_id = ?", ok.corpo.id), 123_457);
});

test("segurança: 415 sem JSON; 400 para JSON quebrado ou lista; 404 entrada inexistente", async () => {
  const s = await subir();
  assert.equal((await enviar(s, "POST", "/api/entradas", "tipo=compra", "application/x-www-form-urlencoded")).status, 415);
  assert.equal((await enviar(s, "POST", "/api/entradas", COMPRA, "text/plain")).status, 415);
  assert.equal((await enviar(s, "POST", "/api/entradas", "{quebrado")).status, 400);
  assert.equal((await enviar(s, "POST", "/api/entradas", [COMPRA])).status, 400);
  for (const id of ["999", "abc", "1;DROP"]) assert.equal((await get(s, `/api/entradas/${encodeURIComponent(id)}`)).status, 404, id);
  // 200 linhas completas passam de 16 KB: a entrada aceita até 64 KB; acima disso, 413.
  const cheias = Array.from({ length: 200 }, (_, i) => garrote({ brinco: `LONGO-${String(i).padStart(4, "0")}`, nome: "N".repeat(60), pesoKg: 300.5, nascimento: "2025-01-01" }));
  const corpo = { ...COMPRA, animais: cheias };
  assert.ok(JSON.stringify(corpo).length > 16 * 1024);
  assert.equal((await enviar(s, "POST", "/api/entradas", corpo)).status, 201);
  const enorme = await enviar(s, "POST", "/api/entradas", { ...COMPRA, observacoes: "x".repeat(70 * 1024) });
  assert.equal(enorme.status, 413);
  assert.match(enorme.corpo.erro, /64 KB/);
  assert.match((await enviar(s, "POST", "/api/pesagens", { data: HOJE, itens: [], observacao: "x".repeat(20 * 1024) })).corpo.erro, /16 KB/);
});

test("opções da entrada: tipos, limites por espécie e próximo código", async () => {
  const s = await subir();
  const { status, corpo } = await get(s, "/api/entradas/opcoes");
  assert.equal(status, 200);
  assert.deepEqual(corpo.tipos.map((t) => t.valor), ["compra", "nascimento", "transferencia"]);
  assert.deepEqual(corpo.limites.pesoMaxKgPorEspecie, { bovino: 1500, ovino: 200, equino: 1200 });
  assert.equal(corpo.limites.animais, 200);
  assert.equal(corpo.proximoCodigo.bovino, "BOI-041");
  assert.ok(corpo.categoriasPorEspecie.bovino.length > 0);
  assert.ok(corpo.locais.every((l) => l.tipo !== "deposito"));
});

test("seed: a compra dos garrotes é uma entrada ligada à despesa que já existia", async () => {
  const s = await subir();
  const e = s.db.prepare("SELECT * FROM entradas").all();
  assert.equal(e.length, 1);
  const lanc = s.db.prepare("SELECT * FROM lancamentos WHERE origem = 'compra_animais'").all();
  assert.equal(lanc.length, 1);
  assert.equal(lanc[0].entrada_id, e[0].id);
  assert.equal(e[0].tipo, "compra");
  assert.equal(e[0].valor_total_centavos, lanc[0].valor_centavos);
  assert.equal(e[0].data, lanc[0].data_competencia);
  const animais = s.db.prepare("SELECT codigo, custo_aquisicao_centavos c FROM animais WHERE entrada_id = ? ORDER BY codigo").all(e[0].id);
  assert.deepEqual(animais.map((a) => a.codigo), Array.from({ length: 10 }, (_, i) => `BOI-0${31 + i}`));
  assert.ok(animais.every((a) => a.c === 320_000));
  const r = await get(s, `/api/entradas/${e[0].id}`);
  assert.equal(r.corpo.quantidade, 10);
  assert.equal(r.corpo.lancamento.id, lanc[0].id);
});

test("dashboard reflete a compra: despesas do período e animais ativos", async () => {
  const s = await subir();
  const antes = await cards(s);
  const r = await enviar(s, "POST", "/api/entradas", { ...COMPRA, data: HOJE });
  assert.equal(r.status, 201);
  const depois = await cards(s);
  assert.equal(depois.despesas.valorCentavos - antes.despesas.valorCentavos, 1_000_001);
  assert.equal(depois.animaisAtivos.total - antes.animaisAtivos.total, 3);
  assert.equal(depois.especies.bovinos - antes.especies.bovinos, 3);
  assert.equal(depois.resultado.valorCentavos, antes.resultado.valorCentavos - 1_000_001);
});
