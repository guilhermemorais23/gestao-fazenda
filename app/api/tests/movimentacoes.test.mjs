// Transferência de animais (Parte 4): POST /api/movimentacoes, histórico, ficha e Dashboard.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, cards, conferirInvariante, contar, dados, AGORA } from "./apoio.mjs";

after(fecharTodos);

const mover = (s, corpo) => enviar(s, "POST", "/api/movimentacoes", corpo);
const animalDb = (s, codigo) => s.db.prepare("SELECT lote_id, local_id, status FROM animais WHERE codigo = ?").get(codigo);
const totais = (s) =>
  s.db.prepare("SELECT (SELECT COUNT(*) FROM movimentacoes_animal) m, (SELECT group_concat(lote_id || '/' || local_id) FROM animais) a").get();

// ---------- Seed ----------

test("seed: BOI-031 a BOI-040 têm Curral de manejo -> Confinamento no dia seguinte à chegada; invariante vale", async () => {
  const s = await subir();
  const linhas = s.db
    .prepare(
      `SELECT a.codigo, a.data_entrada, m.data, m.lote_origem_id, m.local_origem_id, m.lote_destino_id, m.local_destino_id, m.usuario
         FROM movimentacoes_animal m JOIN animais a ON a.id = m.animal_id ORDER BY a.codigo`,
    )
    .all();
  assert.deepEqual(
    linhas.map((l) => l.codigo),
    Array.from({ length: 10 }, (_, i) => `BOI-0${31 + i}`),
  );
  for (const l of linhas) {
    assert.equal(l.data_entrada, "2026-09-18", l.codigo);
    assert.equal(l.data, "2026-09-19", "dia seguinte à chegada");
    assert.deepEqual([l.lote_origem_id, l.local_origem_id, l.lote_destino_id, l.local_destino_id], [2, 5, 2, 4], l.codigo);
    assert.equal(l.usuario, "demo");
  }
  conferirInvariante(s.db);
});

// ---------- Transferência simples e Dashboard ----------

test("Dashboard reflete: BOI-001 da Recria para o Confinamento -> Em confinamento 14 -> 15 e contagem por lote", async () => {
  const s = await subir();
  assert.equal((await cards(s)).confinamento.total, 14);
  assert.equal((await cards(s, "?lote=1")).animaisAtivos.total, 25);
  assert.equal((await cards(s, "?lote=2")).animaisAtivos.total, 14);

  const r = await mover(s, { animais: ["BOI-001"], loteDestinoId: 2, data: "2026-12-01", motivo: "Início da terminação" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo, { movimentacoes: 1, animais: ["BOI-001"], aviso: null });
  // Foi para o lote e, sem local informado, para o local do lote.
  assert.deepEqual({ ...animalDb(s, "BOI-001") }, { lote_id: 2, local_id: 4, status: "ativo" });

  const c = await cards(s);
  assert.equal(c.confinamento.total, 15);
  assert.equal(c.animaisAtivos.total, 67, "transferir não muda o total");
  assert.equal((await cards(s, "?lote=1")).animaisAtivos.total, 24);
  assert.equal((await cards(s, "?lote=2")).animaisAtivos.total, 15);
  assert.equal((await get(s, "/api/animais?lote=2")).corpo.total, 15);
  assert.equal((await get(s, "/api/animais?local=4")).corpo.total, 15);
  const lotes = (await get(s, "/api/lotes")).corpo.itens;
  assert.deepEqual(lotes.map((l) => [l.id, l.animais]), [[1, 24], [2, 15], [3, 20]]);
  const locais = (await get(s, "/api/locais")).corpo.itens;
  assert.equal(locais.find((l) => l.id === 1).animais, 24);
  assert.equal(locais.find((l) => l.id === 4).animais, 15);

  const m = s.db.prepare("SELECT * FROM movimentacoes_animal WHERE animal_id = 1").get();
  assert.deepEqual(
    [m.data, m.lote_origem_id, m.local_origem_id, m.lote_destino_id, m.local_destino_id, m.motivo, m.usuario, m.registrado_em],
    ["2026-12-01", 1, 1, 2, 4, "Início da terminação", "demo", AGORA],
  );
  conferirInvariante(s.db);
});

test("transferência só de local: o lote fica; Dashboard do lote não muda", async () => {
  const s = await subir();
  const r = await mover(s, { animais: ["BOI-006"], localDestinoId: 5, data: "2026-12-02" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual({ ...animalDb(s, "BOI-006") }, { lote_id: 1, local_id: 5, status: "ativo" });
  assert.equal((await cards(s, "?lote=1")).animaisAtivos.total, 25);
  assert.equal(s.db.prepare("SELECT motivo FROM movimentacoes_animal WHERE animal_id = 6").get().motivo, null, "motivo é opcional");
  conferirInvariante(s.db);
});

test("remover do lote (semLote): fica sem lote e no mesmo local", async () => {
  const s = await subir();
  const r = await mover(s, { animais: ["BOI-005"], semLote: true, data: "2026-12-02", motivo: "Separado para tratamento" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual({ ...animalDb(s, "BOI-005") }, { lote_id: null, local_id: 1, status: "ativo" });
  assert.equal((await get(s, "/api/animais?lote=sem&especie=bovino")).corpo.itens[0].codigo, "BOI-005");
  conferirInvariante(s.db);
});

// ---------- Grupo: tudo ou nada ----------

test("grupo: todos de uma vez, com a mesma data e o mesmo motivo; um registro por animal", async () => {
  const s = await subir();
  const grupo = ["BOI-010", "BOI-011", "BOI-012"];
  const r = await mover(s, { animais: grupo, loteDestinoId: 2, localDestinoId: 5, data: "2026-11-30", motivo: "Pesagem de entrada no confinamento" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.equal(r.corpo.movimentacoes, 3);
  assert.deepEqual(r.corpo.animais, grupo);
  const linhas = s.db
    .prepare("SELECT a.codigo, m.data, m.motivo, m.lote_destino_id, m.local_destino_id FROM movimentacoes_animal m JOIN animais a ON a.id = m.animal_id WHERE m.data = '2026-11-30' ORDER BY a.codigo")
    .all();
  assert.deepEqual(
    linhas.map((l) => [l.codigo, l.motivo, l.lote_destino_id, l.local_destino_id]),
    grupo.map((c) => [c, "Pesagem de entrada no confinamento", 2, 5]),
  );
  conferirInvariante(s.db);
});

test("grupo: um animal inválido -> nada é gravado e o erro diz qual animal", async () => {
  const s = await subir();
  const antes = totais(s);
  const r = await mover(s, { animais: ["BOI-002", "BOI-003", "OVI-001", "BOI-040", "BOI-999"], loteDestinoId: 2, data: "2026-12-01" });
  assert.equal(r.status, 400);
  assert.match(r.corpo.erro, /Nada foi gravado/);
  assert.deepEqual(Object.keys(r.corpo.animais).sort(), ["BOI-040", "BOI-999", "OVI-001"]);
  assert.match(r.corpo.animais["OVI-001"], /ovino/);
  assert.match(r.corpo.animais["OVI-001"], /Confinamento bovinos/);
  assert.match(r.corpo.animais["BOI-040"], /vendido/);
  assert.match(r.corpo.animais["BOI-999"], /não encontrado/);
  assert.match(r.corpo.campos.animais, /OVI-001/);
  assert.deepEqual(totais(s), antes, "nenhuma linha nova e nenhum animal mudou");
  assert.deepEqual({ ...animalDb(s, "BOI-002") }, { lote_id: 1, local_id: 1, status: "ativo" });
});

// ---------- Validações ----------

test("validações do destino: lote encerrado, local depósito, local inativo, lote inexistente", async () => {
  const s = await subir();
  const novo = await enviar(s, "POST", "/api/lotes", { nome: "Lote vazio", especie: "bovino", objetivo: "engorda", localId: 1, dataFormacao: "2026-11-01" });
  assert.equal(novo.status, 201, JSON.stringify(novo.corpo));
  const enc = await enviar(s, "PUT", `/api/lotes/${novo.corpo.id}`, { status: "encerrado" });
  assert.equal(enc.status, 200, JSON.stringify(enc.corpo));
  const r1 = await mover(s, { animais: ["BOI-001"], loteDestinoId: novo.corpo.id, data: "2026-12-01" });
  assert.equal(r1.status, 400);
  assert.match(r1.corpo.campos.loteDestinoId, /encerrado/);

  const r2 = await mover(s, { animais: ["BOI-001"], localDestinoId: 6, data: "2026-12-01" });
  assert.equal(r2.status, 400);
  assert.match(r2.corpo.campos.localDestinoId, /depósito/);

  const inativo = await enviar(s, "PUT", "/api/locais/5", { status: "inativo" });
  assert.equal(inativo.status, 200, JSON.stringify(inativo.corpo));
  const r3 = await mover(s, { animais: ["BOI-001"], localDestinoId: 5, data: "2026-12-01" });
  assert.equal(r3.status, 400);
  assert.match(r3.corpo.campos.localDestinoId, /inativo/);

  const r4 = await mover(s, { animais: ["BOI-001"], loteDestinoId: 99, localDestinoId: 99, data: "2026-12-01" });
  assert.equal(r4.status, 400);
  assert.match(r4.corpo.campos.loteDestinoId, /não existe/);
  assert.match(r4.corpo.campos.localDestinoId, /não existe/);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM movimentacoes_animal"), 10, "só as do seed");
});

test("validações por animal: destino igual à origem e datas (futura, antes da entrada, antes da última movimentação)", async () => {
  const s = await subir();
  const igual = await mover(s, { animais: ["BOI-001"], loteDestinoId: 1, localDestinoId: 1, data: "2026-12-01" });
  assert.equal(igual.status, 400);
  assert.match(igual.corpo.animais["BOI-001"], /Já está no lote Recria bovinos e no local Pasto 1/);

  const futura = await mover(s, { animais: ["BOI-001"], loteDestinoId: 2, data: "2026-12-03" });
  assert.equal(futura.status, 400);
  assert.match(futura.corpo.campos.data, /futuro/);

  // BOI-031 entrou em 18/09 e foi para o Confinamento em 19/09.
  const antesEntrada = await mover(s, { animais: ["BOI-031"], localDestinoId: 5, data: "2026-09-17" });
  assert.equal(antesEntrada.status, 400);
  assert.match(antesEntrada.corpo.animais["BOI-031"], /Entrou em 18\/09\/2026/);
  const antesUltima = await mover(s, { animais: ["BOI-031"], localDestinoId: 5, data: "2026-09-18" });
  assert.equal(antesUltima.status, 400);
  assert.match(antesUltima.corpo.animais["BOI-031"], /19\/09\/2026/);
  const mesmoDia = await mover(s, { animais: ["BOI-031"], localDestinoId: 5, data: "2026-09-19" });
  assert.equal(mesmoDia.status, 201, "no mesmo dia da última movimentação pode");

  // Lote formado depois da data pedida.
  const lote = await enviar(s, "POST", "/api/lotes", { nome: "Engorda nova", especie: "bovino", objetivo: "engorda", localId: 4, dataFormacao: "2026-11-20" });
  const antesFormacao = await mover(s, { animais: ["BOI-002"], loteDestinoId: lote.corpo.id, data: "2026-11-19" });
  assert.equal(antesFormacao.status, 400);
  assert.match(antesFormacao.corpo.campos.data, /formado em 20\/11\/2026/);
  conferirInvariante(s.db);
});

test("validações do corpo: lista vazia, repetida, sem destino, campo estranho, data inválida, motivo longo", async () => {
  const s = await subir();
  const casos = [
    [{ animais: [], loteDestinoId: 2, data: "2026-12-01" }, "animais"],
    [{ animais: "BOI-001", loteDestinoId: 2, data: "2026-12-01" }, "animais"],
    [{ animais: ["BOI-001", "boi-001"], loteDestinoId: 2, data: "2026-12-01" }, "animais"],
    [{ animais: Array.from({ length: 201 }, (_, i) => `BOI-${String(i + 1).padStart(3, "0")}`), loteDestinoId: 2, data: "2026-12-01" }, "animais"],
    [{ animais: ["BOI-001"], data: "2026-12-01" }, "loteDestinoId"],
    [{ animais: ["BOI-001"], loteDestinoId: "2", data: "2026-12-01" }, "loteDestinoId"],
    [{ animais: ["BOI-001"], semLote: true, loteDestinoId: 2, data: "2026-12-01" }, "semLote"],
    [{ animais: ["BOI-001"], loteDestinoId: 2 }, "data"],
    [{ animais: ["BOI-001"], loteDestinoId: 2, data: "2026-02-30" }, "data"],
    [{ animais: ["BOI-001"], loteDestinoId: 2, data: "2026-12-01", motivo: "x".repeat(201) }, "motivo"],
    [{ animais: ["BOI-001"], loteDestinoId: 2, data: "2026-12-01", usuario: "admin" }, "usuario"],
  ];
  for (const [corpo, campo] of casos) {
    const r = await mover(s, corpo);
    assert.equal(r.status, 400, JSON.stringify(corpo).slice(0, 80));
    assert.equal(typeof r.corpo.campos[campo], "string", `${campo}: ${JSON.stringify(r.corpo)}`);
  }
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM movimentacoes_animal"), 10);
});

test("segurança: sem JSON dá 415, corpo grande 413, lista no corpo 400, aspas não quebram o SQL", async () => {
  const s = await subir();
  for (const tipo of ["application/x-www-form-urlencoded", "text/plain", null]) {
    const r = await enviar(s, "POST", "/api/movimentacoes", "animais=BOI-001", tipo);
    assert.equal(r.status, 415, String(tipo));
  }
  const grande = await mover(s, { animais: ["BOI-001"], loteDestinoId: 2, data: "2026-12-01", motivo: "x".repeat(20_000) });
  assert.equal(grande.status, 413);
  assert.equal((await enviar(s, "POST", "/api/movimentacoes", "[1]")).status, 400);
  const sql = await mover(s, { animais: ["BOI-001'; DROP TABLE animais; --"], loteDestinoId: 2, data: "2026-12-01" });
  assert.equal(sql.status, 400);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM animais"), 68);
});

// ---------- Capacidade (D3: só avisa) ----------

test("capacidade: passar do limite só avisa; a transferência é gravada", async () => {
  const s = await subir();
  const local = await enviar(s, "POST", "/api/locais", { nome: "Baia 1", tipo: "baia", capacidade: 1 });
  assert.equal(local.status, 201, JSON.stringify(local.corpo));
  const r = await mover(s, { animais: ["BOI-001", "BOI-002"], localDestinoId: local.corpo.id, data: "2026-12-01" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.equal(r.corpo.aviso, "Acima da capacidade: Baia 1: 2/1");
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM animais WHERE local_id = ?", local.corpo.id), 2);
  const item = (await get(s, "/api/locais")).corpo.itens.find((l) => l.id === local.corpo.id);
  assert.equal(item.acimaDaCapacidade, true);
  // Dentro da capacidade: sem aviso.
  const ok = await mover(s, { animais: ["BOI-003"], localDestinoId: 5, data: "2026-12-01" });
  assert.equal(ok.corpo.aviso, null);
});

// ---------- Ficha do animal ----------

test("ficha: BOI-035 do seed mostra entrada no Curral e a transferência para o Confinamento, em ordem", async () => {
  const s = await subir();
  const f = (await get(s, "/api/animais/BOI-035")).corpo;
  assert.deepEqual(f.movimentacoes.map((m) => [m.data, m.tipo]), [["2026-09-18", "entrada"], ["2026-09-19", "transferencia"]]);
  assert.match(f.movimentacoes[0].texto, /Curral de manejo/, "a entrada mostra onde ele chegou");
  assert.equal(f.movimentacoes[0].localNome, "Curral de manejo");
  const t = f.movimentacoes[1];
  assert.deepEqual(t.origem, { loteId: 2, loteNome: "Confinamento bovinos", localId: 5, localNome: "Curral de manejo" });
  assert.deepEqual(t.destino, { loteId: 2, loteNome: "Confinamento bovinos", localId: 4, localNome: "Confinamento" });
  assert.equal(t.loteNome, "Confinamento bovinos");
  assert.equal(t.localNome, "Confinamento");
  assert.equal(t.valorCentavos, null);
  assert.equal(t.usuario, "demo");
  assert.equal(typeof t.motivo, "string");
  assert.match(t.texto, /Curral de manejo → Confinamento/);
  // Linha do tempo (mais novo primeiro): ... transferência 19/09, pesagem de entrada 18/09, entrada 18/09.
  const fim = f.linhaDoTempo.slice(-3).map((e) => [e.data, e.tipo]);
  assert.deepEqual(fim, [["2026-09-19", "transferencia"], ["2026-09-18", "pesagem"], ["2026-09-18", "entrada"]]);
  assert.equal(f.linhaDoTempo.length, 1 + 3 + 1, "entrada + 3 pesagens + 1 transferência");
});

test("ficha: duas transferências novas entram em ordem nas movimentações e na linha do tempo", async () => {
  const s = await subir();
  assert.equal((await mover(s, { animais: ["BOI-007"], localDestinoId: 5, data: "2026-11-01", motivo: "Manejo" })).status, 201);
  assert.equal((await mover(s, { animais: ["BOI-007"], loteDestinoId: 2, data: "2026-11-25" })).status, 201);
  const f = (await get(s, "/api/animais/BOI-007")).corpo;
  assert.deepEqual(f.movimentacoes.map((m) => [m.data, m.tipo]), [
    [dados.animais[6].data_entrada, "entrada"],
    ["2026-11-01", "transferencia"],
    ["2026-11-25", "transferencia"],
  ]);
  assert.match(f.movimentacoes[0].texto, /Recria bovinos, Pasto 1 \(recria\)/, "entrada continua com o lugar de chegada");
  assert.match(f.movimentacoes[1].texto, /Pasto 1 \(recria\) → Curral de manejo/);
  assert.match(f.movimentacoes[1].texto, /Manejo/);
  assert.match(f.movimentacoes[2].texto, /lote Recria bovinos → Confinamento bovinos/);
  assert.match(f.movimentacoes[2].texto, /Curral de manejo → Confinamento/);
  assert.equal(f.animal.loteNome, "Confinamento bovinos");
  assert.equal(f.animal.localNome, "Confinamento");
  const tl = f.linhaDoTempo.map((e) => [e.data, e.tipo]);
  const i25 = tl.findIndex(([d, t]) => d === "2026-11-25" && t === "transferencia");
  const i24 = tl.findIndex(([d, t]) => d === "2026-11-24" && t === "pesagem");
  const i01 = tl.findIndex(([d, t]) => d === "2026-11-01" && t === "transferencia");
  assert.ok(i25 === 0 && i24 === 1 && i01 > i24, JSON.stringify(tl));
  assert.deepEqual(tl.map(([d]) => d), [...tl.map(([d]) => d)].sort().reverse(), "do mais novo para o mais antigo");
  conferirInvariante(s.db);
});
