// Estoque e alimentação (Parte 6): produtos, entrada por compra (1 movimentação + 1 despesa),
// consumo por lote (0 lançamentos), saldo sempre calculado, custo médio móvel (D1), alerta de
// estoque mínimo calculado e custo de alimentação no lote e no animal (D3, rateio por cabeça).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { HOJE, AGORA, subir, fecharTodos, get, enviar, cards, contar } from "./apoio.mjs";
import { ratear, lerQuantidade } from "../src/regras.mjs";

after(fecharTodos);

const entrada = (s, corpo) => enviar(s, "POST", "/api/estoque/entradas", corpo);
const consumo = (s, corpo) => enviar(s, "POST", "/api/estoque/consumos", corpo);
const produto = async (s, id) => (await get(s, "/api/estoque")).corpo.itens.find((p) => p.id === id);
const totais = (db) => db.prepare("SELECT (SELECT COUNT(*) FROM movimentacoes_estoque) m, (SELECT COUNT(*) FROM lancamentos) l, (SELECT COUNT(*) FROM auditoria) au").get();

// Comprado = em estoque + consumido, centavo por centavo; saldo = soma das movimentações.
async function conferirFechamento(s) {
  const itens = (await get(s, "/api/estoque")).corpo.itens;
  for (const p of itens) {
    const r = s.db
      .prepare(
        `SELECT COALESCE(SUM(CASE tipo WHEN 'entrada' THEN custo_centavos END), 0) comprado,
                COALESCE(SUM(CASE tipo WHEN 'consumo' THEN custo_centavos END), 0) consumido,
                COALESCE(SUM(CASE tipo WHEN 'entrada' THEN CAST(ROUND(quantidade * 10) AS INTEGER) ELSE -CAST(ROUND(quantidade * 10) AS INTEGER) END), 0) saldo10
           FROM movimentacoes_estoque WHERE produto_id = ?`,
      )
      .get(p.id);
    assert.equal(r.comprado, p.valorEstimadoCentavos + r.consumido, `${p.nome}: comprado = em estoque + consumido`);
    assert.equal(p.saldo, r.saldo10 / 10, `${p.nome}: saldo = soma das movimentações`);
    assert.ok(Number.isInteger(p.valorEstimadoCentavos) && p.valorEstimadoCentavos >= 0);
    // A despesa de cada compra é o custo gravado na entrada (uma só).
    const errado = s.db
      .prepare(
        `SELECT m.id FROM movimentacoes_estoque m LEFT JOIN lancamentos l ON l.movimentacao_id = m.id
          WHERE m.produto_id = ? AND m.tipo = 'entrada' AND (l.id IS NULL OR l.valor_centavos <> m.custo_centavos OR l.origem <> 'compra_estoque')`,
      )
      .all(p.id);
    assert.deepEqual(errado, [], `${p.nome}: cada entrada tem a sua despesa`);
  }
}

test("seed: cada consumo guarda o seu custo e a conta do estoque fecha centavo por centavo", async () => {
  const s = await subir();
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM movimentacoes_estoque WHERE tipo = 'consumo' AND (custo_centavos IS NULL OR animais_no_lote IS NULL OR animais_no_lote < 1)"), 0);
  await conferirFechamento(s);
  const { corpo } = await get(s, "/api/estoque");
  assert.deepEqual(corpo.itens.map((p) => [p.nome, p.categoria, p.unidade, p.saldo, p.estoqueMinimo, p.abaixoMinimo, p.status]), [
    ["Ração de confinamento", "racao", "kg", corpo.itens[0].saldo, 2000, false, "ativo"],
    ["Ração ovinos", "racao", "kg", corpo.itens[1].saldo, 300, false, "ativo"],
    ["Suplemento mineral", "suplemento", "kg", 150, 300, true, "ativo"],
  ]);
  assert.equal(Math.round(corpo.itens.reduce((t, p) => t + p.saldo, 0) * 10) / 10, 3279);
  assert.equal(corpo.totais.valorEstimadoCentavos, (await cards(s)).estoque.valorEstimadoCentavos);
  assert.equal(corpo.totais.abaixoMinimo, 1);
});

test("compra: 1 movimentação + 1 despesa compra_estoque; meio centavo arredonda para cima; Dashboard soma a despesa", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const c0 = await cards(s);
  const r = await entrada(s, {
    produtoId: 3, quantidade: 200.5, custoUnitarioCentavos: 425, data: HOJE,
    fornecedor: "Agro Campo (fictícia)", documento: "NF 77", responsavel: "João (capataz)", observacao: "Sacos de 25 kg",
  });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual(Object.keys(r.corpo).sort(), ["custoTotalCentavos", "lancamentoId", "movimentacaoId"]);
  const depois = totais(s.db);
  assert.equal(depois.m - antes.m, 1, "uma movimentação");
  assert.equal(depois.l - antes.l, 1, "uma despesa");
  // 200,5 kg x R$ 4,25 = R$ 852,125 -> 85.213 centavos (meio centavo para cima).
  assert.equal(r.corpo.custoTotalCentavos, 85_213);
  const l = s.db.prepare("SELECT * FROM lancamentos WHERE id = ?").get(r.corpo.lancamentoId);
  assert.equal(l.tipo, "despesa");
  assert.equal(l.origem, "compra_estoque");
  assert.equal(l.categoria, "Ração e insumos");
  assert.equal(l.movimentacao_id, r.corpo.movimentacaoId);
  assert.equal(l.valor_centavos, 85_213);
  assert.equal(l.data_competencia, HOJE);
  assert.match(l.descricao, /Suplemento mineral/);
  const m = s.db.prepare("SELECT * FROM movimentacoes_estoque WHERE id = ?").get(r.corpo.movimentacaoId);
  assert.deepEqual(
    [m.tipo, m.quantidade, m.custo_unitario_centavos, m.custo_centavos, m.fornecedor, m.documento, m.responsavel, m.observacao, m.usuario, m.registrado_em, m.lote_id],
    ["entrada", 200.5, 425, 85_213, "Agro Campo (fictícia)", "NF 77", "João (capataz)", "Sacos de 25 kg", "demo", AGORA, null],
  );
  // Dashboard reflete: a compra soma nas despesas e no saldo.
  const c1 = await cards(s);
  assert.equal(c1.despesas.valorCentavos, c0.despesas.valorCentavos + 85_213);
  assert.equal(c1.estoque.saldoKg, Math.round((c0.estoque.saldoKg + 200.5) * 10) / 10);

  // Custo total informado: o unitário é derivado (só informativo); a despesa é o total.
  const t = await entrada(s, { produtoId: 2, quantidade: 300, custoTotalCentavos: 70_001, data: "2026-11-20" });
  assert.equal(t.status, 201, JSON.stringify(t.corpo));
  assert.equal(s.db.prepare("SELECT valor_centavos v FROM lancamentos WHERE movimentacao_id = ?").get(t.corpo.movimentacaoId).v, 70_001);
  assert.equal(s.db.prepare("SELECT custo_unitario_centavos u FROM movimentacoes_estoque WHERE id = ?").get(t.corpo.movimentacaoId).u, 233);
  await conferirFechamento(s);
});

test("compra recusada: sem custo, os dois custos, quantidade inválida, data futura, produto inexistente ou inativo", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const base = { produtoId: 1, quantidade: 100, custoUnitarioCentavos: 190, data: HOJE };
  const casos = [
    [{ ...base, custoUnitarioCentavos: undefined }, "custoUnitarioCentavos"],
    [{ ...base, custoTotalCentavos: 19_000 }, "custoTotalCentavos"],
    [{ ...base, custoUnitarioCentavos: 1.5 }, "custoUnitarioCentavos"],
    [{ ...base, quantidade: 0 }, "quantidade"],
    [{ ...base, quantidade: -5 }, "quantidade"],
    [{ ...base, quantidade: "100" }, "quantidade"],
    [{ ...base, data: "2026-12-03" }, "data"],
    [{ ...base, data: "2026-02-30" }, "data"],
    [{ ...base, produtoId: 99 }, "produtoId"],
    [{ ...base, fornecedor: "A\nB" }, "fornecedor"],
    [{ ...base, extra: 1 }, "extra"],
  ];
  for (const [corpo, campo] of casos) {
    const r = await entrada(s, corpo);
    assert.equal(r.status, 400, `${campo}: ${JSON.stringify(r.corpo)}`);
    assert.ok(campo in r.corpo.campos, `${campo}: ${JSON.stringify(r.corpo.campos)}`);
  }
  assert.deepEqual(totais(s.db), antes, "nada foi gravado");
});

test("consumo: 0 lançamentos, custo médio móvel vai para o lote e o Dashboard baixa os kg", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const c0 = await cards(s);
  const p0 = await produto(s, 1);
  const lote0 = (await get(s, "/api/lotes/2")).corpo.custoAlimentacao;
  const r = await consumo(s, { produtoId: 1, quantidade: 100, data: HOJE, loteId: 2, responsavel: "João (capataz)", observacao: "Trato da manhã" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  // Custo = quantidade x custo médio do produto naquele dia (meio centavo para cima).
  const esperado = Math.floor((p0.valorEstimadoCentavos * 1000 * 2 + p0.saldo * 10) / (2 * p0.saldo * 10));
  assert.deepEqual(r.corpo, { movimentacaoId: r.corpo.movimentacaoId, custoCentavos: esperado, animaisNoLote: 14 });
  const depois = totais(s.db);
  assert.equal(depois.m - antes.m, 1);
  assert.equal(depois.l, antes.l, "consumo não cria lançamento");
  // Dashboard reflete: os kg do card caem 100; despesas iguais; o valor cai o custo do consumo.
  const c1 = await cards(s);
  assert.equal(c1.estoque.saldoKg, Math.round((c0.estoque.saldoKg - 100) * 10) / 10);
  assert.equal(c1.despesas.valorCentavos, c0.despesas.valorCentavos);
  assert.equal(c1.estoque.valorEstimadoCentavos, c0.estoque.valorEstimadoCentavos - esperado);
  // O custo vai para o lote.
  const lote1 = (await get(s, "/api/lotes/2")).corpo.custoAlimentacao;
  assert.equal(lote1.totalCentavos, lote0.totalCentavos + esperado);
  assert.equal(lote1.fornecimentos, lote0.fornecimentos + 1);
  assert.deepEqual(lote1.produtos.map((p) => [p.produtoId, p.nome, p.unidade]), [[1, "Ração de confinamento", "kg"]]);
  const m = s.db.prepare("SELECT * FROM movimentacoes_estoque WHERE id = ?").get(r.corpo.movimentacaoId);
  assert.deepEqual([m.tipo, m.lote_id, m.custo_centavos, m.animais_no_lote, m.responsavel, m.observacao, m.usuario], ["consumo", 2, esperado, 14, "João (capataz)", "Trato da manhã", "demo"]);
  await conferirFechamento(s);
});

test("consumo recusado: saldo insuficiente (hoje ou num dia passado), data futura, quantidade <= 0, produto inativo, lote encerrado", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const recusa = async (corpo, campo, msg) => {
    const r = await consumo(s, corpo);
    assert.equal(r.status, 400, `${campo}: ${JSON.stringify(r.corpo)}`);
    assert.equal(r.corpo.erro, "Confira os campos destacados.");
    assert.ok(campo in r.corpo.campos, `${campo}: ${JSON.stringify(r.corpo.campos)}`);
    if (msg) assert.match(r.corpo.campos[campo], msg);
  };
  // Suplemento: saldo 150 kg.
  await recusa({ produtoId: 3, quantidade: 200, data: HOJE, loteId: 1 }, "quantidade", /Saldo de 150 kg em 02\/12\/2026; consumo de 200 kg/);
  // Retroativo: em 27/08 havia 450 kg, mas os consumos seguintes ficariam sem saldo.
  await recusa({ produtoId: 3, quantidade: 400, data: "2026-08-27", loteId: 1 }, "quantidade", /ficaria negativo em \d{2}\/\d{2}\/2026/);
  await recusa({ produtoId: 1, quantidade: 10, data: "2026-12-03", loteId: 2 }, "data", /futuro/);
  for (const q of [0, -1, "10", null]) await recusa({ produtoId: 1, quantidade: q, data: HOJE, loteId: 2 }, "quantidade");
  await recusa({ produtoId: 1, quantidade: 10, data: HOJE }, "loteId");
  await recusa({ produtoId: 1, quantidade: 10, data: HOJE, loteId: 99 }, "loteId");
  // Antes de o lote existir.
  await recusa({ produtoId: 1, quantidade: 10, data: "2026-08-01", loteId: 2 }, "data", /formado/);
  assert.deepEqual(totais(s.db), antes, "nada foi gravado");

  // Lote encerrado (vazio).
  const lote = await enviar(s, "POST", "/api/lotes", { nome: "Vazio", especie: "bovino", objetivo: "engorda", dataFormacao: "2026-11-01", localId: 1 });
  assert.equal(lote.status, 201);
  assert.equal((await enviar(s, "PUT", `/api/lotes/${lote.corpo.id}`, { status: "encerrado" })).status, 200);
  await recusa({ produtoId: 1, quantidade: 10, data: HOJE, loteId: lote.corpo.id }, "loteId", /encerrado/);
  // Lote ativo sem nenhum animal naquele dia: não há por quem ratear.
  const outro = await enviar(s, "POST", "/api/lotes", { nome: "Sem animais", especie: "bovino", objetivo: "engorda", dataFormacao: "2026-11-01", localId: 1 });
  await recusa({ produtoId: 1, quantidade: 10, data: HOJE, loteId: outro.corpo.id }, "loteId", /não tinha animais/);

  // Produto inativo (saldo zero).
  const p = await enviar(s, "POST", "/api/estoque/produtos", { nome: "Milho moído", categoria: "milho", unidade: "kg", estoqueMinimo: 0 });
  assert.equal(p.status, 201, JSON.stringify(p.corpo));
  assert.equal((await enviar(s, "PUT", `/api/estoque/produtos/${p.corpo.id}`, { status: "inativo" })).status, 200);
  await recusa({ produtoId: p.corpo.id, quantidade: 1, data: HOJE, loteId: 2 }, "produtoId", /inativo/);
  const e = await entrada(s, { produtoId: p.corpo.id, quantidade: 1, custoUnitarioCentavos: 100, data: HOJE });
  assert.equal(e.status, 400);
  assert.match(e.corpo.campos.produtoId, /inativo/);
});

test("consumo retroativo recalcula o custo dos consumos seguintes e a conta continua fechando", async () => {
  const s = await subir();
  // Compra retroativa mais cara antes do último consumo do seed: o custo médio dali em diante muda.
  const custoAntes = s.db.prepare("SELECT custo_centavos c FROM movimentacoes_estoque WHERE produto_id = 2 AND tipo = 'consumo' ORDER BY data DESC, id DESC LIMIT 1").get().c;
  const r = await entrada(s, { produtoId: 2, quantidade: 100, custoUnitarioCentavos: 900, data: "2026-11-20" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  const custoDepois = s.db.prepare("SELECT custo_centavos c FROM movimentacoes_estoque WHERE produto_id = 2 AND tipo = 'consumo' ORDER BY data DESC, id DESC LIMIT 1").get().c;
  assert.ok(custoDepois > custoAntes, "o consumo de 25/11 ficou mais caro");
  const c = await consumo(s, { produtoId: 2, quantidade: 33.3, data: "2026-10-01", loteId: 3 });
  assert.equal(c.status, 201, JSON.stringify(c.corpo));
  await conferirFechamento(s);
  // Consumir tudo zera o valor junto com o saldo.
  const p = await produto(s, 2);
  const tudo = await consumo(s, { produtoId: 2, quantidade: p.saldo, data: HOJE, loteId: 3 });
  assert.equal(tudo.status, 201, JSON.stringify(tudo.corpo));
  assert.equal(tudo.corpo.custoCentavos, p.valorEstimadoCentavos);
  const z = await produto(s, 2);
  assert.deepEqual([z.saldo, z.valorEstimadoCentavos, z.custoMedioCentavos], [0, 0, null]);
  await conferirFechamento(s);
});

test("alerta automático de estoque mínimo: abre abaixo do mínimo e é resolvido depois de uma compra", async () => {
  const s = await subir();
  const alertas = async () => (await get(s, "/api/dashboard")).corpo.blocos.alertas;
  let a = await alertas();
  // 5 do seed + 1 calculado (B7: o Dashboard sincroniza como a tela de Alertas).
  assert.equal(a.length, 6);
  assert.deepEqual(a.filter((x) => x.tipo === "estoque_minimo").map((x) => x.produtoNome), ["Suplemento mineral"]);
  const status = (produtoId) => s.db.prepare("SELECT status FROM alertas WHERE tipo = 'estoque_minimo' AND produto_id = ? ORDER BY id").all(produtoId).map((x) => x.status);
  assert.deepEqual(status(3), ["novo"]);

  assert.equal((await entrada(s, { produtoId: 3, quantidade: 200, custoUnitarioCentavos: 430, data: HOJE })).status, 201);
  a = await alertas();
  assert.equal(a.length, 5);
  assert.equal(a.filter((x) => x.tipo === "estoque_minimo").length, 0);
  assert.deepEqual((await get(s, "/api/dashboard")).corpo.blocos.estoqueCritico, []);
  assert.equal((await produto(s, 3)).abaixoMinimo, false);
  assert.deepEqual(status(3), ["resolvido"], "o alerta fica no histórico, resolvido");

  // Ração ovinos cai abaixo de 300 kg: o alerta aparece sozinho.
  const p = await produto(s, 2);
  assert.equal((await consumo(s, { produtoId: 2, quantidade: Math.round((p.saldo - 250) * 10) / 10, data: HOJE, loteId: 3 })).status, 201);
  a = await alertas();
  const novo = a.find((x) => x.tipo === "estoque_minimo");
  assert.equal(novo.produtoNome, "Ração ovinos");
  assert.equal(novo.titulo, "Ração ovinos abaixo do mínimo (250 kg; mínimo 300 kg)");
  assert.equal(novo.criadoEm, HOJE);
  assert.equal(novo.status, "novo");
  assert.equal(a.length, 6);
  assert.deepEqual(status(2), ["novo"]);
  // Outro consumo abaixo do mínimo não abre um segundo alerta; o título acompanha o saldo.
  assert.equal((await consumo(s, { produtoId: 2, quantidade: 50, data: HOJE, loteId: 3 })).status, 201);
  assert.deepEqual(status(2), ["novo"]);
  assert.equal((await alertas()).find((x) => x.tipo === "estoque_minimo").titulo, "Ração ovinos abaixo do mínimo (200 kg; mínimo 300 kg)");
  // Baixar o mínimo resolve o alerta junto com a edição.
  assert.equal((await enviar(s, "PUT", "/api/estoque/produtos/2", { estoqueMinimo: 100 })).status, 200);
  assert.deepEqual(status(2), ["resolvido"]);
  // Consumo com data passada que deixa o saldo de hoje abaixo do mínimo também abre o alerta.
  assert.equal((await consumo(s, { produtoId: 2, quantidade: 150, data: "2026-11-26", loteId: 3 })).status, 201);
  assert.deepEqual(status(2), ["resolvido", "novo"]);
});

test("produto: cadastro com auditoria, nome único, sem apagar; inativa só com saldo zero; unidade fixa depois da movimentação", async () => {
  const s = await subir();
  const r = await enviar(s, "POST", "/api/estoque/produtos", { nome: "Sal mineral 80", categoria: "sal_mineral", unidade: "kg", estoqueMinimo: 100, observacoes: "Cocho coberto" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.equal(r.location, `/api/estoque/produtos/${r.corpo.id}`);
  const d = (await get(s, `/api/estoque/produtos/${r.corpo.id}`)).corpo;
  assert.deepEqual(
    [d.produto.nome, d.produto.categoria, d.produto.categoriaRotulo, d.produto.unidade, d.produto.estoqueMinimo, d.produto.saldo, d.produto.status, d.produto.temMovimentacao],
    ["Sal mineral 80", "sal_mineral", "Sal mineral", "kg", 100, 0, "ativo", false],
  );
  assert.deepEqual(d.movimentacoes, []);
  // Nasce com saldo zero e mínimo 100: o alerta automático abre na mesma transação.
  assert.deepEqual(s.db.prepare("SELECT status, criado_em FROM alertas WHERE produto_id = ?").all(r.corpo.id).map((x) => [x.status, x.criado_em]), [["novo", HOJE]]);
  assert.equal(d.auditoria.length, 1);
  assert.deepEqual([d.auditoria[0].acao, d.auditoria[0].usuario, d.auditoria[0].dataHora], ["criado", "demo", AGORA]);

  const dup = await enviar(s, "POST", "/api/estoque/produtos", { nome: " sal MINERAL 80 ", categoria: "outro", unidade: "kg", estoqueMinimo: 0 });
  assert.equal(dup.status, 400);
  assert.match(dup.corpo.campos.nome, /Já existe/);
  const ruim = await enviar(s, "POST", "/api/estoque/produtos", { nome: "X", categoria: "pedra", unidade: "saco", estoqueMinimo: -1 });
  assert.deepEqual(Object.keys(ruim.corpo.campos).sort(), ["categoria", "estoqueMinimo", "unidade"]);
  assert.equal((await enviar(s, "POST", "/api/estoque/produtos", { nome: "Y", categoria: "outro", unidade: "kg", estoqueMinimo: 0, status: "inativo" })).status, 400);

  // Sem movimentação a unidade pode mudar; com movimentação, não.
  const id = r.corpo.id;
  assert.equal((await enviar(s, "PUT", `/api/estoque/produtos/${id}`, { unidade: "unidade" })).status, 200);
  const frac = await entrada(s, { produtoId: id, quantidade: 2.5, custoUnitarioCentavos: 100, data: HOJE });
  assert.equal(frac.status, 400);
  assert.match(frac.corpo.campos.quantidade, /inteiro/);
  assert.equal((await entrada(s, { produtoId: id, quantidade: 3, custoUnitarioCentavos: 100, data: HOJE })).status, 201);
  const un = await enviar(s, "PUT", `/api/estoque/produtos/${id}`, { unidade: "kg" });
  assert.equal(un.status, 400);
  assert.match(un.corpo.campos.unidade, /movimentação/);
  const ina = await enviar(s, "PUT", `/api/estoque/produtos/${id}`, { status: "inativo" });
  assert.equal(ina.status, 400);
  assert.match(ina.corpo.campos.status, /saldo de 3 unidade/);
  assert.equal((await enviar(s, "PUT", "/api/estoque/produtos/3", { status: "inativo" })).status, 400);

  // Edição auditada (só o que mudou).
  assert.equal((await enviar(s, "PUT", `/api/estoque/produtos/${id}`, { estoqueMinimo: 5, nome: "Sal mineral 80 (cocho)" })).status, 200);
  const aud = (await get(s, `/api/estoque/produtos/${id}`)).corpo.auditoria;
  assert.equal(aud[0].acao, "editado");
  assert.deepEqual(aud[0].mudancas.map((m) => [m.campo, m.antes, m.depois]), [["nome", "Sal mineral 80", "Sal mineral 80 (cocho)"], ["estoqueMinimo", 100, 5]]);
  assert.equal(aud.length, 3, "criado, unidade, nome/mínimo");

  const del = await enviar(s, "DELETE", "/api/estoque/produtos/1");
  assert.equal(del.status, 405);
  for (const x of ["99", "abc", "0"]) assert.equal((await get(s, `/api/estoque/produtos/${x}`)).status, 404, x);
  assert.equal((await enviar(s, "PUT", "/api/estoque/produtos/99", { nome: "Z" })).status, 404);
});

test("detalhe do produto: histórico com saldo depois de cada movimentação e a despesa da compra", async () => {
  const s = await subir();
  const { status, corpo } = await get(s, "/api/estoque/produtos/3");
  assert.equal(status, 200);
  assert.equal(corpo.produto.temMovimentacao, true);
  const movs = corpo.movimentacoes;
  assert.equal(movs.length, 8);
  assert.equal(movs[0].saldoApos, 150, "do mais novo para o mais antigo");
  assert.equal(movs.at(-1).tipo, "entrada");
  assert.equal(movs.at(-1).saldoApos, 500);
  assert.ok(movs.at(-1).lancamentoId > 0);
  assert.deepEqual(movs.filter((m) => m.tipo === "consumo").map((m) => m.loteNome), Array(7).fill("Recria bovinos"));
  assert.ok(movs.every((m) => Number.isInteger(m.custoCentavos)));
});

test("custo de alimentação por lote no período e custo estimado do animal pelo histórico de lote (D3)", async () => {
  const s = await subir();
  const ficha = async (c) => (await get(s, `/api/animais/${c}`)).corpo.custoAlimentacao;
  const f1 = await ficha("OVI-001");
  const f2 = await ficha("OVI-002");
  assert.equal(f1.estimado, true);
  assert.equal(f1.rotulo, "estimado (rateio por cabeça)");

  const novo = await enviar(s, "POST", "/api/lotes", { nome: "Ovinos B", especie: "ovino", objetivo: "engorda", dataFormacao: "2026-11-28", localId: 3 });
  assert.equal(novo.status, 201);
  const mv = await enviar(s, "POST", "/api/movimentacoes", { animais: ["OVI-001"], loteDestinoId: novo.corpo.id, data: "2026-11-28" });
  assert.equal(mv.status, 201, JSON.stringify(mv.corpo));
  // Lançado depois da transferência, com data anterior: OVI-001 ainda estava no lote Ovinos.
  const a = await consumo(s, { produtoId: 2, quantidade: 20, data: "2026-11-27", loteId: 3 });
  const b = await consumo(s, { produtoId: 2, quantidade: 20, data: "2026-11-29", loteId: 3 });
  const c = await consumo(s, { produtoId: 2, quantidade: 10, data: "2026-11-30", loteId: novo.corpo.id });
  for (const r of [a, b, c]) assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual([a.corpo.animaisNoLote, b.corpo.animaisNoLote, c.corpo.animaisNoLote], [20, 19, 1]);

  const g1 = await ficha("OVI-001");
  const g2 = await ficha("OVI-002");
  // OVI-001 é o primeiro do lote (menor id): no rateio exato recebe o centavo a mais.
  assert.equal(g1.totalCentavos - f1.totalCentavos, ratear(a.corpo.custoCentavos, 20)[0] + c.corpo.custoCentavos);
  assert.equal(g2.totalCentavos - f2.totalCentavos, ratear(a.corpo.custoCentavos, 20)[1] + ratear(b.corpo.custoCentavos, 19)[0]);
  assert.deepEqual(g1.porLote.map((l) => l.loteNome), ["Ovinos", "Ovinos B"]);
  assert.equal(g1.porLote[1].custoCentavos, c.corpo.custoCentavos);

  // A soma das partes estimadas de todos os animais = custo de todos os consumos.
  const codigos = s.db.prepare("SELECT codigo FROM animais ORDER BY id").all().map((x) => x.codigo);
  let soma = 0;
  for (const cod of codigos) soma += (await ficha(cod)).totalCentavos;
  assert.equal(soma, contar(s.db, "SELECT SUM(custo_centavos) n FROM movimentacoes_estoque WHERE tipo = 'consumo'"));
  assert.equal((await ficha("EQU-001")).totalCentavos, 0, "equino sem lote não recebe consumo (D4)");

  // Alimentação: período e lote.
  const al = (await get(s, "/api/alimentacao?lote=3&periodo=30")).corpo;
  assert.deepEqual(al.periodo, { dias: 30, inicio: "2026-11-03", fim: HOJE });
  assert.deepEqual(al.filtros, { periodo: 30, lote: 3 });
  assert.ok(al.fornecimentos.every((f) => f.loteId === 3 && f.data >= "2026-11-03" && f.data <= HOJE));
  assert.equal(al.fornecimentos[0].data, "2026-11-29", "mais novo primeiro");
  assert.equal(al.fornecimentos[0].animaisNoLote, 19);
  const somaLote3 = contar(s.db, "SELECT SUM(custo_centavos) n FROM movimentacoes_estoque WHERE tipo = 'consumo' AND lote_id = 3 AND data BETWEEN '2026-11-03' AND ?", HOJE);
  assert.deepEqual(al.porLote.map((l) => [l.loteId, l.custoCentavos]), [[3, somaLote3]]);
  assert.equal(al.totalCentavos, somaLote3);
  const todos = (await get(s, "/api/alimentacao")).corpo;
  assert.deepEqual(todos.porLote.map((l) => l.loteId), [1, 2, 3, novo.corpo.id]);
  assert.equal(todos.totalCentavos, todos.porLote.reduce((t, l) => t + l.custoCentavos, 0));
  for (const q of ["?periodo=7", "?lote=99", "?lote=abc"]) assert.equal((await get(s, `/api/alimentacao${q}`)).status, 400, q);

  // Detalhe do lote: custo de alimentação de todo o histórico do lote.
  const det = (await get(s, "/api/lotes/3")).corpo.custoAlimentacao;
  assert.equal(det.totalCentavos, contar(s.db, "SELECT SUM(custo_centavos) n FROM movimentacoes_estoque WHERE tipo = 'consumo' AND lote_id = 3"));
});

test("opções, lista e formato: só JSON (415), 16 KB (413), campo desconhecido e corpo que não é objeto", async () => {
  const s = await subir();
  const o = (await get(s, "/api/estoque/opcoes")).corpo;
  assert.deepEqual(o.categorias.map((c) => c.valor), ["racao", "suplemento", "sal_mineral", "milho", "silagem", "ingrediente", "medicamento_vacina", "outro"]);
  assert.deepEqual(o.unidades.map((u) => u.valor), ["kg", "litro", "unidade"]);
  assert.deepEqual(o.produtos.map((p) => [p.id, p.unidade, p.saldo]).map((x) => x[0]), [1, 2, 3]);
  assert.deepEqual(o.lotes.map((l) => l.id), [1, 2, 3]);
  assert.equal(o.hoje, HOJE);
  for (const rota of ["/api/estoque/produtos", "/api/estoque/entradas", "/api/estoque/consumos"]) {
    assert.equal((await enviar(s, "POST", rota, "nome=x", "application/x-www-form-urlencoded")).status, 415, rota);
    assert.equal((await enviar(s, "POST", rota, JSON.stringify({ observacao: "x".repeat(17 * 1024) }))).status, 413, rota);
    assert.equal((await enviar(s, "POST", rota, "[1]")).status, 400, rota);
  }
  assert.equal((await enviar(s, "PUT", "/api/estoque/produtos/1", "x", "text/plain")).status, 415);
});

test("observação da entrada e do consumo aceita várias linhas (até 500); os outros textos continuam numa linha só", async () => {
  const s = await subir();
  const obs = "Sacos de 25 kg\nEntregue no galpão\r\nConferido";
  const e = await entrada(s, { produtoId: 1, quantidade: 100, custoUnitarioCentavos: 190, data: HOJE, observacao: obs });
  assert.equal(e.status, 201, JSON.stringify(e.corpo));
  assert.equal(s.db.prepare("SELECT observacao FROM movimentacoes_estoque WHERE id = ?").get(e.corpo.movimentacaoId).observacao, obs);
  const c = await consumo(s, { produtoId: 1, quantidade: 10, data: HOJE, loteId: 2, observacao: "Trato da manhã\nCocho 2" });
  assert.equal(c.status, 201, JSON.stringify(c.corpo));
  const longa = await consumo(s, { produtoId: 1, quantidade: 10, data: HOJE, loteId: 2, observacao: "a\n".repeat(251) });
  assert.equal(longa.status, 400);
  assert.match(longa.corpo.campos.observacao, /no máximo 500/);
  const r = await consumo(s, { produtoId: 1, quantidade: 10, data: HOJE, loteId: 2, responsavel: "Jo\não" });
  assert.equal(r.status, 400);
  assert.match(r.corpo.campos.responsavel, /uma linha só/);
});

test("quantidade com mais de uma casa decimal é recusada no próprio campo, sem arredondar", async () => {
  const s = await subir();
  const antes = totais(s.db);
  const e = await entrada(s, { produtoId: 1, quantidade: 412.56, custoUnitarioCentavos: 190, data: HOJE });
  assert.equal(e.status, 400, JSON.stringify(e.corpo));
  assert.match(e.corpo.campos.quantidade, /uma casa decimal/);
  const c = await consumo(s, { produtoId: 1, quantidade: 10.05, data: HOJE, loteId: 2 });
  assert.equal(c.status, 400, JSON.stringify(c.corpo));
  assert.match(c.corpo.campos.quantidade, /uma casa decimal/);
  const p = await enviar(s, "PUT", "/api/estoque/produtos/1", { estoqueMinimo: 300.25 });
  assert.equal(p.status, 400, JSON.stringify(p.corpo));
  assert.match(p.corpo.campos.estoqueMinimo, /uma casa decimal/);
  assert.deepEqual(totais(s.db), antes, "nada foi gravado");

  // Uma casa continua valendo (inclusive valores que o float não representa exato, como 1.1).
  assert.deepEqual(lerQuantidade(412.5, "kg"), { decimos: 4125 });
  assert.deepEqual(lerQuantidade(1.1, "litro"), { decimos: 11 });
  assert.deepEqual(lerQuantidade(0.3, "kg"), { decimos: 3 });
  assert.match(lerQuantidade(412.56, "kg").erro, /^A quantidade pode ter no máximo uma casa decimal/);
  // Unidade inteira continua exigindo inteiro.
  assert.match(lerQuantidade(2.5, "unidade").erro, /número inteiro/);
  assert.match(lerQuantidade(2.55, "unidade").erro, /número inteiro/);
  assert.deepEqual(lerQuantidade(3, "unidade"), { decimos: 30 });
});

test("lista: consumo médio dos últimos 30 dias e cobertura em dias, sem mudar nenhum outro número", async () => {
  const s = await subir();
  const { corpo } = await get(s, "/api/estoque");
  const { listarEstoque, DIAS_CONSUMO } = await import("../src/estoque.mjs");
  const semHoje = listarEstoque(s.db);
  assert.equal(DIAS_CONSUMO, 30);
  // Os campos antigos continuam iguais; só entram consumoMedioDia e coberturaDias.
  assert.deepEqual(corpo.totais, semHoje.totais);
  assert.deepEqual(corpo.itens.map(({ consumoMedioDia, coberturaDias, ...resto }) => resto), semHoje.itens);
  for (const p of corpo.itens) {
    const d = s.db
      .prepare(
        "SELECT COALESCE(SUM(CAST(ROUND(quantidade * 10) AS INTEGER)), 0) d FROM movimentacoes_estoque WHERE produto_id = ? AND tipo = 'consumo' AND data > date(?, '-30 days') AND data <= ?",
      )
      .get(p.id, HOJE, HOJE).d;
    assert.ok(d > 0, `${p.nome}: o seed consome nos últimos 30 dias`);
    assert.equal(p.consumoMedioDia, Math.round(d / 30) / 10);
    assert.equal(p.coberturaDias, Math.floor((Math.round(p.saldo * 10) * 30) / d));
  }
  // Produto novo, sem consumo: sem cobertura (a tela mostra "—").
  const novo = await enviar(s, "POST", "/api/estoque/produtos", { nome: "Sal grosso", categoria: "sal_mineral", unidade: "kg", estoqueMinimo: 10 });
  assert.equal(novo.status, 201, JSON.stringify(novo.corpo));
  const p = await produto(s, novo.corpo.id);
  assert.equal(p.consumoMedioDia, null);
  assert.equal(p.coberturaDias, null);
});
