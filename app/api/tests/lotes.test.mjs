// Rotas /api/lotes (Parte 4): lista, detalhe, cadastro, edição, encerramento e mudança de local.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, cards, conferirInvariante, contar, dados, AGORA, entrarComo } from "./apoio.mjs";

after(fecharTodos);

const NOVO = { nome: "Engorda 2027", especie: "bovino", objetivo: "engorda", dataFormacao: "2026-11-15", localId: 1, responsavel: "Carlos", observacoes: "Garrotes pesados" };

test("lista: 3 lotes com os campos da spec, contagem de ativos e peso médio igual ao do Dashboard", async () => {
  const s = await subir();
  const { status, corpo } = await get(s, "/api/lotes");
  assert.equal(status, 200);
  assert.equal(corpo.total, 3);
  assert.deepEqual(
    corpo.itens.map((l) => [l.id, l.nome, l.especie, l.objetivo, l.localNome, l.status, l.animais]),
    [
      [1, "Recria bovinos", "bovino", "recria", "Pasto 1 (recria)", "ativo", 25],
      [2, "Confinamento bovinos", "bovino", "confinamento", "Confinamento", "ativo", 14],
      [3, "Ovinos", "ovino", "cria", "Piquete dos ovinos", "ativo", 20],
    ],
  );
  assert.deepEqual(Object.keys(corpo.itens[0]).sort(), [
    "animais", "animaisComGmd", "animaisPesados", "custoTotalCentavos", "dataFormacao", "especie", "gmdMedioKgDia", "id", "localId", "localNome", "nome", "objetivo", "objetivoRotulo",
    "observacoes", "pesoMedioKg", "responsavel", "status",
  ]);
  for (const l of corpo.itens) {
    const c = await cards(s, `?lote=${l.id}`);
    assert.equal(l.pesoMedioKg, c.pesoMedio.kg, l.nome);
    assert.equal(l.animaisPesados, c.pesoMedio.animaisPesados, l.nome);
  }
  assert.equal(corpo.itens[0].dataFormacao, dados.animais[0].data_entrada, "Recria formada na chegada dos animais");
});

test("opções: espécies, objetivos da spec, status e só os locais que recebem animal", async () => {
  const s = await subir();
  const { corpo } = await get(s, "/api/lotes/opcoes");
  assert.deepEqual(corpo.objetivos.map((o) => o.valor), ["cria", "recria", "engorda", "confinamento", "reproducao", "outro"]);
  assert.deepEqual(corpo.especies.map((e) => e.valor), ["bovino", "ovino", "equino"]);
  assert.deepEqual(corpo.status.map((x) => x.valor), ["ativo", "encerrado"]);
  assert.deepEqual(corpo.locais.map((l) => l.id), [1, 2, 3, 4, 5]);
});

test("detalhe do lote 2: animais, resumo, lançamentos ligados e consumo de ração", async () => {
  const s = await subir();
  const { status, corpo } = await get(s, "/api/lotes/2");
  assert.equal(status, 200);
  assert.equal(corpo.lote.nome, "Confinamento bovinos");
  assert.equal(corpo.animais.length, 14);
  assert.ok(!corpo.animais.some((a) => a.codigo === "BOI-040"), "vendido não aparece");
  assert.deepEqual(Object.keys(corpo.animais[0]).sort(), ["brinco", "categoria", "codigo", "dataUltimaPesagem", "gmdUltimo", "localId", "localNome", "nome", "pesoAtualKg", "sexo"]);
  const { gmdMedioKgDia, ...resumo } = corpo.resumo;
  assert.deepEqual(resumo, {
    animais: 14, pesoMedioKg: (await cards(s, "?lote=2")).pesoMedio.kg, animaisPesados: 14, animaisComGmd: 14, ultimaPesagem: { data: "2026-11-13", animais: 14 },
  });
  // GMD médio = média do último GMD de cada animal (conta independente, pelo seed).
  const gmds = corpo.animais.map((a) => {
    const ps = dados.pesagens.filter((p) => p.animal_id === dados.animais.find((x) => x.codigo === a.codigo).id).sort((x, y) => x.data.localeCompare(y.data));
    const [p1, p2] = ps.slice(-2);
    return (p2.peso_kg - p1.peso_kg) / ((Date.parse(p2.data) - Date.parse(p1.data)) / 86_400_000);
  });
  assert.equal(gmdMedioKgDia, Math.round((gmds.reduce((t, g) => t + g, 0) / gmds.length) * 1000) / 1000);
  assert.ok(gmdMedioKgDia > 1 && gmdMedioKgDia < 1.6);
  const compra = dados.lancamentos.filter((l) => l.lote_id === 2);
  assert.deepEqual(corpo.lancamentos.map((l) => [l.id, l.valorCentavos]), compra.map((l) => [l.id, l.valor_centavos]));
  assert.equal(corpo.lancamentos[0].tipo, "despesa");
  const kg = dados.movimentacoes.filter((m) => m.tipo === "consumo" && m.lote_id === 2).reduce((t, m) => t + m.quantidade, 0);
  assert.deepEqual(corpo.consumo, { totalKg: kg, produtos: [{ produtoId: 1, nome: "Ração de confinamento", kg }] });
  assert.deepEqual(corpo.auditoria, []);
  for (const id of ["99", "abc", "0", "1.5"]) {
    const r = await get(s, `/api/lotes/${id}`);
    assert.equal(r.status, 404, id);
    assert.equal(r.corpo.erro, "Lote não encontrado");
  }
});

test("criar: 201 com id, aparece na lista, no Dashboard (filtro) e grava auditoria 'criado'", async () => {
  const s = await subir();
  const r = await enviar(s, "POST", "/api/lotes", NOVO);
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo, { id: 4 });
  assert.equal(r.location, "/api/lotes/4");
  const d = (await get(s, "/api/lotes/4")).corpo;
  assert.deepEqual(d.lote, {
    id: 4, nome: "Engorda 2027", especie: "bovino", objetivo: "engorda", objetivoRotulo: "Engorda", dataFormacao: "2026-11-15",
    localId: 1, localNome: "Pasto 1 (recria)", responsavel: "Carlos", observacoes: "Garrotes pesados", status: "ativo",
    animais: 0, pesoMedioKg: null, animaisPesados: 0,
  });
  assert.equal(d.auditoria.length, 1);
  assert.equal(d.auditoria[0].acao, "criado");
  assert.equal(d.auditoria[0].usuario, "demo");
  assert.equal(d.auditoria[0].dataHora, AGORA);
  assert.ok(d.auditoria[0].mudancas.some((m) => m.campo === "nome" && m.rotulo === "Nome" && m.depois === "Engorda 2027"));
  assert.ok((await get(s, "/api/filtros")).corpo.lotes.some((l) => l.id === 4));
  assert.equal((await get(s, "/api/dashboard?lote=4")).status, 200);
  // Sem data de formação: hoje.
  const r2 = await enviar(s, "POST", "/api/lotes", { nome: "Cria ovinos", especie: "ovino", objetivo: "cria", localId: 3 });
  assert.equal(r2.status, 201, JSON.stringify(r2.corpo));
  assert.equal((await get(s, `/api/lotes/${r2.corpo.id}`)).corpo.lote.dataFormacao, "2026-12-02");
});

test("criar: dado inválido dá 400 por campo e nada é gravado", async () => {
  const s = await subir();
  const antes = contar(s.db, "SELECT COUNT(*) n FROM lotes");
  const casos = [
    [{}, ["nome", "especie", "objetivo", "localId"]],
    [{ ...NOVO, nome: "  recria BOVINOS " }, ["nome"]],
    [{ ...NOVO, especie: "gato" }, ["especie"]],
    [{ ...NOVO, objetivo: "lazer" }, ["objetivo"]],
    [{ ...NOVO, localId: 6 }, ["localId"]],
    [{ ...NOVO, localId: 99 }, ["localId"]],
    [{ ...NOVO, dataFormacao: "2026-12-03" }, ["dataFormacao"]],
    [{ ...NOVO, status: "encerrado" }, ["status"]],
    [{ ...NOVO, nome: "x".repeat(61) }, ["nome"]],
    [{ ...NOVO, id: 9 }, ["id"]],
  ];
  for (const [corpo, campos] of casos) {
    const r = await enviar(s, "POST", "/api/lotes", corpo);
    assert.equal(r.status, 400, JSON.stringify(corpo));
    assert.equal(r.corpo.erro, "Confira os campos destacados.");
    assert.deepEqual(Object.keys(r.corpo.campos).sort(), [...campos].sort(), JSON.stringify(r.corpo.campos));
  }
  assert.match((await enviar(s, "POST", "/api/lotes", { ...NOVO, localId: 6 })).corpo.campos.localId, /depósito/);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM lotes"), antes);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM auditoria"), 0);
});

test("editar: auditoria só do que mudou; espécie não muda; mandar igual não grava", async () => {
  const s = await subir();
  const r = await enviar(s, "PUT", "/api/lotes/3", { responsavel: "Ana", observacoes: "Lote de cria" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo, { id: 3, movimentacoes: 0, aviso: null });
  const aud = (await get(s, "/api/lotes/3")).corpo.auditoria;
  assert.equal(aud.length, 1);
  assert.deepEqual(aud[0].mudancas.map((m) => [m.campo, m.antes, m.depois]), [["responsavel", "João (capataz)", "Ana"], ["observacoes", null, "Lote de cria"]]);
  const igual = await enviar(s, "PUT", "/api/lotes/3", { responsavel: "Ana", nome: "Ovinos", especie: "ovino" });
  assert.equal(igual.status, 200);
  assert.equal((await get(s, "/api/lotes/3")).corpo.auditoria.length, 1);
  const esp = await enviar(s, "PUT", "/api/lotes/3", { especie: "bovino" });
  assert.equal(esp.status, 400);
  assert.match(esp.corpo.campos.especie, /não muda/);
  assert.equal((await enviar(s, "PUT", "/api/lotes/99", { nome: "X" })).status, 404);
});

test("encerrar: só lote vazio; encerrado não recebe animal nem animal novo; pode reabrir; nunca é apagado", async () => {
  const s = await subir();
  const cheio = await enviar(s, "PUT", "/api/lotes/1", { status: "encerrado" });
  assert.equal(cheio.status, 400);
  assert.match(cheio.corpo.campos.status, /25 animais ativos/);

  // Esvazia o lote Ovinos? Não: cria um lote vazio, encerra, e confere.
  const novo = await enviar(s, "POST", "/api/lotes", NOVO);
  const id = novo.corpo.id;
  assert.equal((await enviar(s, "PUT", `/api/lotes/${id}`, { status: "encerrado" })).status, 200);
  assert.equal((await get(s, `/api/lotes/${id}`)).corpo.lote.status, "encerrado");
  const cadastro = await enviar(s, "POST", "/api/animais", {
    especie: "bovino", sexo: "M", categoria: "bezerro", origem: "nascimento", nascimento: "2026-12-01", dataEntrada: "2026-12-01", loteId: id, localId: 1,
  });
  assert.equal(cadastro.status, 400);
  assert.match(cadastro.corpo.campos.loteId, /encerrado/);
  assert.ok(!(await get(s, "/api/animais/opcoes")).corpo.lotes.some((l) => l.id === id), "encerrado sai das opções do cadastro");

  // Esvaziar um lote com transferência e então encerrar.
  const mov = await enviar(s, "POST", "/api/movimentacoes", { animais: dados.animais.filter((a) => a.lote_id === 3).map((a) => a.codigo), semLote: true, data: "2026-12-01" });
  assert.equal(mov.status, 201, JSON.stringify(mov.corpo));
  assert.equal((await enviar(s, "PUT", "/api/lotes/3", { status: "encerrado" })).status, 200);
  assert.equal((await enviar(s, "PUT", "/api/lotes/3", { status: "ativo" })).status, 200, "reabrir");

  for (const caminho of [`/api/lotes/${id}`, "/api/lotes/1"]) {
    const del = await enviar(s, "DELETE", caminho);
    assert.equal(del.status, 405);
    assert.match(del.corpo.erro, /nunca é apagado/);
  }
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM lotes"), 4);
  conferirInvariante(s.db);
});

test("D2: mudar o local do lote leva todos os animais ativos, uma movimentação por animal, na mesma transação", async () => {
  const s = await subir();
  const antes = contar(s.db, "SELECT COUNT(*) n FROM movimentacoes_animal");
  const r = await enviar(s, "PUT", "/api/lotes/1", { localId: 5, dataMudancaLocal: "2026-12-01" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo, { id: 1, movimentacoes: 25, aviso: null });
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM movimentacoes_animal"), antes + 25);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM animais WHERE lote_id = 1 AND local_id = 5"), 25);
  const m = s.db.prepare("SELECT * FROM movimentacoes_animal WHERE animal_id = 1").get();
  assert.deepEqual([m.data, m.lote_origem_id, m.local_origem_id, m.lote_destino_id, m.local_destino_id], ["2026-12-01", 1, 1, 1, 5]);
  assert.match(m.motivo, /Recria bovinos/);
  const d = (await get(s, "/api/lotes/1")).corpo;
  assert.equal(d.lote.localNome, "Curral de manejo");
  assert.deepEqual(d.auditoria[0].mudancas.map((x) => [x.campo, x.antes, x.depois]), [["localId", 1, 5]]);
  const ficha = (await get(s, "/api/animais/BOI-001")).corpo;
  assert.match(ficha.movimentacoes.at(-1).texto, /Pasto 1 \(recria\) → Curral de manejo/);
  assert.equal(ficha.linhaDoTempo[0].tipo, "transferencia");
  assert.equal((await cards(s, "?lote=1")).animaisAtivos.total, 25);
  conferirInvariante(s.db);

  // Lote 2 tem o BOI-040 vendido: ele não se move. Sem data: hoje. Capacidade do Curral (50) estoura só avisando.
  const r2 = await enviar(s, "PUT", "/api/lotes/2", { localId: 5 });
  assert.equal(r2.status, 200, JSON.stringify(r2.corpo));
  assert.equal(r2.corpo.movimentacoes, 14);
  assert.equal(r2.corpo.aviso, null, "25 + 14 = 39 cabem em 50");
  assert.equal(s.db.prepare("SELECT local_id FROM animais WHERE codigo = 'BOI-040'").get().local_id, 4);
  assert.equal(s.db.prepare("SELECT MAX(data) d FROM movimentacoes_animal").get().d, "2026-12-02");
  assert.equal((await cards(s)).confinamento.total, 0);
  conferirInvariante(s.db);
});

test("D2: data da mudança antes da última movimentação de um animal -> 400 e nada muda", async () => {
  const s = await subir();
  const antes = contar(s.db, "SELECT COUNT(*) n FROM movimentacoes_animal");
  const r = await enviar(s, "PUT", "/api/lotes/2", { localId: 5, dataMudancaLocal: "2026-09-18" });
  assert.equal(r.status, 400);
  assert.match(r.corpo.campos.dataMudancaLocal, /BOI-031/);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM movimentacoes_animal"), antes);
  assert.equal(s.db.prepare("SELECT local_id FROM lotes WHERE id = 2").get().local_id, 4);
  assert.equal((await enviar(s, "PUT", "/api/lotes/2", { dataMudancaLocal: "2026-12-01" })).status, 400, "data sem mudar o local");
  assert.equal((await enviar(s, "PUT", "/api/lotes/2", { localId: 6 })).status, 400, "lote não vai para o depósito");
});

test("D2: capacidade do novo local só avisa", async () => {
  const s = await subir();
  const baia = await enviar(s, "POST", "/api/locais", { nome: "Baia pequena", tipo: "baia", capacidade: 10 });
  const r = await enviar(s, "PUT", "/api/lotes/3", { localId: baia.corpo.id, dataMudancaLocal: "2026-12-01" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.aviso, "Acima da capacidade: Baia pequena: 20/10");
});

test("segurança: POST/PUT de lote sem JSON dão 415", async () => {
  const s = await subir();
  assert.equal((await enviar(s, "POST", "/api/lotes", "nome=x", "application/x-www-form-urlencoded")).status, 415);
  assert.equal((await enviar(s, "PUT", "/api/lotes/1", "nome=x", "text/plain")).status, 415);
  assert.equal((await enviar(s, "POST", "/api/lotes", "[]")).status, 400);
});

test("lista: GMD médio e custo total iguais aos do detalhe; o Campo recebe o custo como null", async () => {
  const s = await subir({ auth: true });
  const admin = await entrarComo(s, "admin", "fazenda-admin");
  const lista = (await get(s, "/api/lotes", admin)).corpo;
  for (const l of lista.itens) {
    const d = (await get(s, `/api/lotes/${l.id}`, admin)).corpo;
    assert.equal(l.gmdMedioKgDia, d.resumo.gmdMedioKgDia, l.nome);
    assert.equal(l.animaisComGmd, d.resumo.animaisComGmd, l.nome);
    assert.equal(l.custoTotalCentavos, d.custoConsolidado.totalCentavos, l.nome);
    assert.ok(l.custoTotalCentavos > 0, l.nome);
  }
  const campo = await entrarComo(s, "campo", "fazenda-campo");
  const doCampo = (await get(s, "/api/lotes", campo)).corpo;
  assert.ok(doCampo.itens.every((l) => l.custoTotalCentavos === null && l.gmdMedioKgDia === lista.itens.find((x) => x.id === l.id).gmdMedioKgDia));
});

test("detalhe: pesagens por dia (só válidas dos animais do lote) e movimentações do lote", async () => {
  const s = await subir();
  const d = (await get(s, "/api/lotes/2")).corpo;
  // Conta independente pelo seed: pesagens válidas dos ativos do lote 2, agrupadas por data.
  const ativos = new Set(dados.animais.filter((a) => a.lote_id === 2 && a.status === "ativo").map((a) => a.id));
  const porData = new Map();
  for (const p of dados.pesagens.filter((p) => ativos.has(p.animal_id) && !p.anulada_em)) {
    const x = porData.get(p.data) ?? { n: 0, decimos: 0 };
    porData.set(p.data, { n: x.n + 1, decimos: x.decimos + Math.round(p.peso_kg * 10) });
  }
  const esperado = [...porData].sort(([a], [b]) => a.localeCompare(b)).map(([data, x]) => ({ data, animais: x.n, pesoMedioKg: Math.round(x.decimos / x.n) / 10 }));
  assert.deepEqual(d.pesagens, esperado);
  assert.equal(d.pesagens.at(-1).data, d.resumo.ultimaPesagem.data);
  // Datas da mais nova para a mais antiga.
  const datas = d.movimentacoes.map((m) => m.data);
  assert.deepEqual(datas, [...datas].sort().reverse());
  assert.ok(d.movimentacoes.some((m) => m.tipo === "saida" && m.statusSaida === "vendido" && m.codigos.includes("BOI-040")), "a venda do BOI-040 aparece");

  // Transferência de 2 animais do lote 1 para o 2: aparece nos dois lotes, agrupada.
  const r = await enviar(s, "POST", "/api/movimentacoes", { animais: ["BOI-001", "BOI-002"], loteDestinoId: 2, localDestinoId: 4, data: "2026-12-01" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  const no2 = (await get(s, "/api/lotes/2")).corpo.movimentacoes[0];
  assert.deepEqual([no2.tipo, no2.data, no2.animais, no2.codigos, no2.origem.loteId, no2.destino.loteId], ["chegada", "2026-12-01", 2, ["BOI-001", "BOI-002"], 1, 2]);
  const no1 = (await get(s, "/api/lotes/1")).corpo.movimentacoes[0];
  assert.deepEqual([no1.tipo, no1.animais], ["partida", 2]);
  // Mudar o local do lote (D2) aparece como "local".
  await enviar(s, "PUT", "/api/lotes/3", { localId: 5, dataMudancaLocal: "2026-12-02" });
  const no3 = (await get(s, "/api/lotes/3")).corpo.movimentacoes[0];
  assert.deepEqual([no3.tipo, no3.animais, no3.destino.localNome], ["local", 20, "Curral de manejo"]);
  assert.equal(no3.maisCodigos, 20 - no3.codigos.length);
});
