// Pesagem manual (Parte 5): individual ou do lote, GMD, aviso de discrepância (D2) e anulação (D3).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { HOJE, AGORA, dados, subir, fecharTodos, get, enviar, cards, contar } from "./apoio.mjs";
import { FAIXA_GMD, PESO_MAX_KG } from "../src/regras.mjs";

after(fecharTodos);

const animal = (codigo) => dados.animais.find((a) => a.codigo === codigo);
const pesagensDe = (codigo) => dados.pesagens.filter((p) => p.animal_id === animal(codigo).id).sort((a, b) => a.data.localeCompare(b.data));
const ultima = (codigo) => pesagensDe(codigo).at(-1);
const umaCasa = (n) => Math.round(n * 10) / 10;
const ativosDoLote = (loteId) => dados.animais.filter((a) => a.lote_id === loteId && a.status === "ativo").map((a) => a.codigo).sort();
const DATA = "2026-12-01";
const pesar = (s, itens, extra = {}) => enviar(s, "POST", "/api/pesagens", { data: DATA, tipo: "acompanhamento", itens, ...extra });
const nPesagens = (db) => contar(db, "SELECT COUNT(*) n FROM pesagens");

test("limites por espécie e faixas de GMD plausíveis", () => {
  assert.deepEqual(PESO_MAX_KG, { bovino: 1500, ovino: 200, equino: 1200 });
  assert.deepEqual(FAIXA_GMD.bovino, { min: -2, max: 3 });
  for (const f of Object.values(FAIXA_GMD)) assert.ok(f.min < 0 && f.max > 0);
});

test("pesagem individual: grava, aparece na ficha com GMD e com quem/quando registrou", async () => {
  const s = await subir();
  const u = ultima("BOI-012");
  const novo = umaCasa(u.peso_kg + 4.2);
  const r = await pesar(s, [{ codigo: "boi-012", pesoKg: novo }], { equipamento: "Balança do curral", responsavel: "João", observacao: "Manhã" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.equal(r.corpo.quantidade, 1);
  const gmdEsperado = Math.round(((novo - u.peso_kg) / 7) * 1000) / 1000;
  assert.deepEqual(r.corpo.pesagens.map(({ id, ...x }) => x), [{ codigo: "BOI-012", data: DATA, pesoKg: novo, gmdDesdeAnterior: gmdEsperado, discrepanciaConfirmada: false }]);

  const f = (await get(s, "/api/animais/BOI-012")).corpo;
  assert.equal(f.pesoAtualKg, novo);
  assert.equal(f.gmdUltimo, gmdEsperado);
  const p = f.pesagens.at(-1);
  assert.deepEqual(p, {
    id: r.corpo.pesagens[0].id, data: DATA, pesoKg: novo, tipo: "acompanhamento", tipoRotulo: "Acompanhamento",
    diasDesdeAnterior: 7, ganhoKg: umaCasa(novo - u.peso_kg), gmdDesdeAnterior: gmdEsperado,
    equipamento: "Balança do curral", responsavel: "João", observacao: "Manhã", origemDado: "manual",
    usuario: "demo", registradoEm: AGORA, discrepanciaConfirmada: false, anulada: false, anulacao: null,
  });
  assert.equal(f.linhaDoTempo[0].tipo, "pesagem");
  // A lista do lote mostra o peso novo.
  const lote = (await get(s, "/api/lotes/1")).corpo;
  assert.equal(lote.animais.find((a) => a.codigo === "BOI-012").pesoAtualKg, novo);
});

test("validações: data futura, antes da entrada, mesmo dia, peso fora do limite, animal não ativo; nada é gravado", async () => {
  const s = await subir();
  const antes = nPesagens(s.db);
  const p = ultima("BOI-012").peso_kg;
  const porAnimal = [
    [{ codigo: "BOI-012", pesoKg: p }, { data: "2026-12-03" }, "data"],
    [{ codigo: "BOI-031", pesoKg: 300 }, { data: "2026-09-01" }, "BOI-031"],
    [{ codigo: "BOI-012", pesoKg: p }, { data: ultima("BOI-012").data }, "BOI-012"],
    [{ codigo: "BOI-012", pesoKg: 0 }, {}, "BOI-012"],
    [{ codigo: "BOI-012", pesoKg: 1600 }, {}, "BOI-012"],
    [{ codigo: "OVI-001", pesoKg: 250 }, {}, "OVI-001"],
    [{ codigo: "BOI-040", pesoKg: 500 }, {}, "BOI-040"],
    [{ codigo: "BOI-999", pesoKg: 500 }, {}, "BOI-999"],
    [{ codigo: "BOI-012", pesoKg: "300" }, {}, "BOI-012"],
  ];
  for (const [item, extra, chave] of porAnimal) {
    const r = await pesar(s, [item], extra);
    assert.equal(r.status, 400, JSON.stringify([item, extra]));
    if (chave === "data") assert.ok(r.corpo.campos.data, JSON.stringify(r.corpo));
    else assert.ok(r.corpo.animais?.[chave], JSON.stringify(r.corpo));
  }
  const r1 = await pesar(s, [{ codigo: "BOI-012", pesoKg: p }], { data: ultima("BOI-012").data });
  assert.match(r1.corpo.animais["BOI-012"], /Já tem pesagem/);
  assert.match((await pesar(s, [{ codigo: "OVI-001", pesoKg: 250 }])).corpo.animais["OVI-001"], /200 kg/);
  assert.match((await pesar(s, [{ codigo: "BOI-040", pesoKg: 500 }])).corpo.animais["BOI-040"], /vendido/);
  for (const [corpo, campo] of [
    [{ data: DATA, tipo: "rotina", itens: [{ codigo: "BOI-012", pesoKg: p }] }, "tipo"],
    [{ data: DATA, itens: [] }, "itens"],
    [{ data: DATA, itens: Array.from({ length: 201 }, () => ({ codigo: "BOI-012", pesoKg: p })) }, "itens"],
    [{ data: DATA, itens: [{ codigo: "BOI-012", pesoKg: p }, { codigo: "BOI-012", pesoKg: p }] }, "itens"],
    [{ data: DATA, itens: [{ codigo: "BOI-012", pesoKg: p }], equipamento: "a\nb" }, "equipamento"],
    [{ data: DATA, itens: [{ codigo: "BOI-012", pesoKg: p }], confirmarDiscrepancia: "sim" }, "confirmarDiscrepancia"],
    [{ data: DATA, itens: [{ codigo: "BOI-012", pesoKg: p }], loteId: 1 }, "loteId"],
  ]) {
    const r = await enviar(s, "POST", "/api/pesagens", corpo);
    assert.equal(r.status, 400, JSON.stringify(corpo).slice(0, 200));
    assert.ok(r.corpo.campos[campo], JSON.stringify(r.corpo));
  }
  assert.equal(nPesagens(s.db), antes);
  assert.equal((await enviar(s, "POST", "/api/pesagens", "x=1", "application/x-www-form-urlencoded")).status, 415);
});

test("D2: peso muito diferente pede confirmação (409) e só grava com confirmarDiscrepancia; fica marcada", async () => {
  const s = await subir();
  const antes = nPesagens(s.db);
  const u = ultima("BOI-012");
  const alto = umaCasa(u.peso_kg + 50); // ~7 kg/dia em 7 dias
  const r = await pesar(s, [{ codigo: "BOI-012", pesoKg: alto }, { codigo: "BOI-013", pesoKg: umaCasa(ultima("BOI-013").peso_kg + 4) }]);
  assert.equal(r.status, 409, JSON.stringify(r.corpo));
  assert.equal(r.corpo.precisaConfirmar, true);
  assert.deepEqual(Object.keys(r.corpo.avisos), ["BOI-012"]);
  assert.match(r.corpo.avisos["BOI-012"], /kg\/dia/);
  assert.equal(nPesagens(s.db), antes, "nada gravado sem confirmar");
  // Perda grande também avisa.
  const baixo = await pesar(s, [{ codigo: "BOI-014", pesoKg: umaCasa(ultima("BOI-014").peso_kg - 20) }]);
  assert.equal(baixo.status, 409);

  const ok = await pesar(s, [{ codigo: "BOI-012", pesoKg: alto }, { codigo: "BOI-013", pesoKg: umaCasa(ultima("BOI-013").peso_kg + 4) }], { confirmarDiscrepancia: true });
  assert.equal(ok.status, 201, JSON.stringify(ok.corpo));
  assert.deepEqual(ok.corpo.pesagens.map((p) => [p.codigo, p.discrepanciaConfirmada]), [["BOI-012", true], ["BOI-013", false]]);
  assert.equal((await get(s, "/api/animais/BOI-012")).corpo.pesagens.at(-1).discrepanciaConfirmada, true);
  // Erro de validação vem antes do aviso: 400, não 409.
  const misto = await pesar(s, [{ codigo: "BOI-015", pesoKg: umaCasa(ultima("BOI-015").peso_kg + 60) }, { codigo: "BOI-040", pesoKg: 500 }], { data: "2026-11-30" });
  assert.equal(misto.status, 400);
});

test("D3: anular tira a pesagem do GMD, do peso atual e do Dashboard, mas ela continua na ficha como anulada", async () => {
  const s = await subir();
  const antesCards = await cards(s);
  const antesFicha = (await get(s, "/api/animais/BOI-012")).corpo;
  const u = ultima("BOI-012");
  const r = await pesar(s, [{ codigo: "BOI-012", pesoKg: umaCasa(u.peso_kg + 5) }]);
  assert.equal(r.status, 201);
  const id = r.corpo.pesagens[0].id;
  assert.notEqual((await cards(s)).pesoMedio.kg, antesCards.pesoMedio.kg);

  assert.equal((await enviar(s, "POST", `/api/pesagens/${id}/anular`, {})).status, 400, "motivo obrigatório");
  assert.equal((await enviar(s, "POST", `/api/pesagens/${id}/anular`, { motivo: "a\nb" })).status, 400);
  const a = await enviar(s, "POST", `/api/pesagens/${id}/anular`, { motivo: "Balança descalibrada" });
  assert.equal(a.status, 200, JSON.stringify(a.corpo));
  assert.deepEqual(a.corpo, { id, codigo: "BOI-012", anulada: true });

  const f = (await get(s, "/api/animais/BOI-012")).corpo;
  assert.equal(f.pesoAtualKg, antesFicha.pesoAtualKg);
  assert.equal(f.gmdUltimo, antesFicha.gmdUltimo);
  const anulada = f.pesagens.find((p) => p.id === id);
  assert.equal(anulada.anulada, true);
  assert.deepEqual(anulada.anulacao, { motivo: "Balança descalibrada", usuario: "demo", em: AGORA });
  assert.equal(anulada.gmdDesdeAnterior, null);
  assert.equal(anulada.diasDesdeAnterior, null);
  assert.deepEqual(await cards(s), antesCards, "Dashboard volta ao que era");
  assert.equal((await get(s, "/api/lotes/1")).corpo.animais.find((x) => x.codigo === "BOI-012").pesoAtualKg, antesFicha.pesoAtualKg);
  const lista = (await get(s, "/api/pesagens?lote=1&porPagina=200")).corpo;
  assert.equal(lista.itens.find((p) => p.id === id).anulada, true);
  assert.equal(lista.resumo.pesagens, lista.itens.filter((p) => !p.anulada).length);

  // Não anula duas vezes; auditoria registrada; nada apagado.
  const outra = await enviar(s, "POST", `/api/pesagens/${id}/anular`, { motivo: "de novo" });
  assert.equal(outra.status, 409);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM pesagens WHERE id = ?", id), 1);
  const aud = s.db.prepare("SELECT * FROM auditoria WHERE entidade = 'pesagem' AND registro_id = ?").all(id);
  assert.equal(aud.length, 1);
  assert.equal(aud[0].acao, "anulado");
  assert.equal(aud[0].usuario, "demo");
  assert.match(aud[0].mudancas, /Balança descalibrada/);

  // Depois de anulada, o mesmo dia pode ser pesado de novo.
  const nova = await pesar(s, [{ codigo: "BOI-012", pesoKg: umaCasa(u.peso_kg + 3) }]);
  assert.equal(nova.status, 201, JSON.stringify(nova.corpo));
  assert.equal(nova.corpo.pesagens[0].gmdDesdeAnterior, Math.round(((umaCasa(u.peso_kg + 3) - u.peso_kg) / 7) * 1000) / 1000, "GMD ignora a anulada");

  for (const x of ["99999", "abc"]) assert.equal((await enviar(s, "POST", `/api/pesagens/${x}/anular`, { motivo: "x" })).status, 404, x);
  // Pesagem de animal vendido não é anulada (a venda usou esse peso).
  const vendida = s.db.prepare("SELECT p.id FROM pesagens p JOIN animais a ON a.id = p.animal_id WHERE a.codigo = 'BOI-040' ORDER BY p.data DESC LIMIT 1").get().id;
  assert.equal((await enviar(s, "POST", `/api/pesagens/${vendida}/anular`, { motivo: "x" })).status, 409);
});

test("GMD só com intervalo maior que zero: anular a do meio liga a seguinte à anterior válida", async () => {
  const s = await subir();
  const ps = pesagensDe("OVI-005");
  const meio = s.db.prepare("SELECT id FROM pesagens WHERE animal_id = ? AND data = ?").get(animal("OVI-005").id, ps.at(-2).data).id;
  assert.equal((await enviar(s, "POST", `/api/pesagens/${meio}/anular`, { motivo: "Erro de digitação" })).status, 200);
  const f = (await get(s, "/api/animais/OVI-005")).corpo;
  const [a, b] = [ps.at(-3), ps.at(-1)];
  const dias = (Date.parse(b.data) - Date.parse(a.data)) / 86_400_000;
  assert.equal(f.pesagens.at(-1).diasDesdeAnterior, dias);
  assert.equal(f.gmdUltimo, Math.round(((b.peso_kg - a.peso_kg) / dias) * 1000) / 1000);
  // Primeira pesagem (sem anterior): GMD vazio, nunca zero.
  assert.equal(f.pesagens[0].gmdDesdeAnterior, null);
});

test("pesagem do lote: tudo ou nada com o erro por animal; depois grava todos", async () => {
  const s = await subir();
  const antes = nPesagens(s.db);
  const codigos = ativosDoLote(1);
  assert.equal(codigos.length, 25);
  const itens = codigos.map((c) => ({ codigo: c, pesoKg: umaCasa(ultima(c).peso_kg + 4) }));
  const ruim = itens.map((it, i) => (i === 3 ? { ...it, pesoKg: -1 } : it));
  const r = await pesar(s, ruim);
  assert.equal(r.status, 400);
  assert.match(r.corpo.erro, /Nada foi gravado/);
  assert.deepEqual(Object.keys(r.corpo.animais), [codigos[3]]);
  assert.match(r.corpo.campos.itens, new RegExp(codigos[3]));
  assert.equal(nPesagens(s.db), antes);

  const ok = await pesar(s, itens);
  assert.equal(ok.status, 201, JSON.stringify(ok.corpo).slice(0, 300));
  assert.equal(ok.corpo.quantidade, 25);
  assert.equal(nPesagens(s.db), antes + 25);

  const d = (await get(s, "/api/lotes/1")).corpo;
  assert.deepEqual(d.resumo.ultimaPesagem, { data: DATA, animais: 25 });
  assert.equal(d.resumo.animaisComGmd, 25);
  const gmds = codigos.map((c) => (umaCasa(ultima(c).peso_kg + 4) - ultima(c).peso_kg) / 7);
  assert.equal(d.resumo.gmdMedioKgDia, Math.round((gmds.reduce((x, y) => x + y, 0) / 25) * 1000) / 1000);
  assert.ok(d.animais.every((a) => a.dataUltimaPesagem === DATA && typeof a.gmdUltimo === "number"));
});

test("dashboard reflete a pesagem: muda o peso médio e cria o ponto do mês em Peso e evolução; anulada sai", async () => {
  const s = await subir();
  const antes = await cards(s);
  const codigos = ativosDoLote(1);
  const itens = codigos.map((c) => ({ codigo: c, pesoKg: umaCasa(ultima(c).peso_kg + 5) }));
  assert.equal((await pesar(s, itens)).status, 201);

  const dash = (await get(s, "/api/dashboard")).corpo;
  // Peso médio = média da última pesagem de cada ativo (conta independente).
  const ultimos = dados.animais.filter((a) => a.status === "ativo").map((a) => (codigos.includes(a.codigo) ? umaCasa(ultima(a.codigo).peso_kg + 5) : ultima(a.codigo).peso_kg));
  const esperado = Math.round(ultimos.reduce((t, p) => t + Math.round(p * 10), 0) / ultimos.length) / 10;
  assert.equal(dash.cards.pesoMedio.kg, esperado);
  assert.notEqual(dash.cards.pesoMedio.kg, antes.pesoMedio.kg);
  const serie = dash.blocos.peso.series.find((x) => x.chave === "lote-1");
  const dez = serie.pontos.find((p) => p.mes === "2026-12");
  const media = Math.round(itens.reduce((t, it) => t + Math.round(it.pesoKg * 10), 0) / 25) / 10;
  assert.deepEqual(dez, { mes: "2026-12", pesoMedioKg: media, pesagens: 25 });
  assert.equal(dash.blocos.atividades[0].tipo, "pesagem");

  // Anular uma tira do ponto do mês.
  const id = s.db.prepare("SELECT id FROM pesagens WHERE data = ? ORDER BY id LIMIT 1").get(DATA).id;
  assert.equal((await enviar(s, "POST", `/api/pesagens/${id}/anular`, { motivo: "Teste" })).status, 200);
  const dez2 = (await get(s, "/api/dashboard")).corpo.blocos.peso.series.find((x) => x.chave === "lote-1").pontos.find((p) => p.mes === "2026-12");
  assert.equal(dez2.pesagens, 24);
});

test("lista de pesagens: filtros por espécie, lote e período; filtro inválido dá 400", async () => {
  const s = await subir();
  const ov = await get(s, "/api/pesagens?especie=ovino&periodo=365");
  assert.equal(ov.status, 200);
  assert.equal(ov.corpo.total, dados.pesagens.filter((p) => dados.animais.find((a) => a.id === p.animal_id).especie === "ovino").length);
  assert.ok(ov.corpo.itens.every((p) => p.especie === "ovino"));
  // Mais nova primeiro.
  const datas = ov.corpo.itens.map((p) => p.data);
  assert.deepEqual(datas, [...datas].sort().reverse());
  const l1 = (await get(s, "/api/pesagens?lote=1&periodo=30")).corpo;
  assert.equal(l1.periodo.dias, 30);
  assert.ok(l1.itens.length > 0 && l1.itens.every((p) => p.loteId === 1 && p.data >= l1.periodo.inicio));
  const item = l1.itens[0];
  for (const k of ["id", "data", "codigo", "especie", "loteNome", "pesoKg", "tipo", "tipoRotulo", "gmdDesdeAnterior", "anulada"]) assert.ok(k in item, k);
  for (const q of ["?especie=gato", "?lote=99", "?periodo=7"]) assert.equal((await get(s, `/api/pesagens${q}`)).status, 400, q);
  const op = (await get(s, "/api/pesagens/opcoes")).corpo;
  assert.deepEqual(op.tipos.map((t) => t.valor), ["entrada", "acompanhamento", "pre_venda", "saida", "outro"]);
  assert.deepEqual(op.limites.pesoMaxKgPorEspecie, PESO_MAX_KG);
  assert.deepEqual(op.limites.faixaGmd, FAIXA_GMD);
  assert.equal(op.hoje, HOJE);
});

test("lista de pesagens paginada no banco: páginas de 20 somam o todo, GMD igual ao da ficha", async () => {
  const s = await subir();
  const p200 = (await get(s, "/api/pesagens?periodo=365&porPagina=200")).corpo;
  const tudo = { total: p200.total, resumo: p200.resumo, itens: [...p200.itens] };
  for (let n = 2; n <= p200.paginas; n++) tudo.itens.push(...(await get(s, `/api/pesagens?periodo=365&porPagina=200&pagina=${n}`)).corpo.itens);
  assert.equal(tudo.itens.length, tudo.total);
  assert.ok(tudo.total > 20);
  assert.equal(new Set(tudo.itens.map((x) => x.id)).size, tudo.total, "sem repetir nem pular linha");
  const p1 = (await get(s, "/api/pesagens?periodo=365")).corpo;
  assert.equal(p1.itens.length, 20);
  assert.equal(p1.pagina, 1);
  assert.equal(p1.paginas, Math.ceil(tudo.total / 20));
  assert.deepEqual(p1.resumo, tudo.resumo, "o resumo é do período inteiro, não da página");
  const juntas = [];
  for (let n = 1; n <= p1.paginas; n++) juntas.push(...(await get(s, `/api/pesagens?periodo=365&pagina=${n}`)).corpo.itens);
  assert.deepEqual(juntas, tudo.itens);
  // Página além da última vira a última.
  assert.equal((await get(s, "/api/pesagens?periodo=365&pagina=999")).corpo.pagina, p1.paginas);
  // GMD de cada linha = o da ficha do animal (que calcula com o histórico inteiro).
  for (const item of tudo.itens.slice(0, 30)) {
    const ficha = (await get(s, `/api/animais/${item.codigo}`)).corpo;
    const naFicha = ficha.pesagens.find((x) => x.id === item.id);
    assert.equal(item.gmdDesdeAnterior, naFicha.gmdDesdeAnterior, item.codigo);
  }
  for (const q of ["?pagina=0", "?pagina=abc", "?porPagina=-1", "?pagina=1.5"]) assert.equal((await get(s, `/api/pesagens${q}`)).status, 400, q);
  assert.equal((await get(s, "/api/pesagens?porPagina=5000")).corpo.porPagina, 200, "teto de 200 por página");
});

test("lista de pesagens da tela nova: brinco, peso anterior, busca, abas por espécie, GMD médio e sem pesagem", async () => {
  const s = await subir();
  const todas = (await get(s, "/api/pesagens?periodo=365&porPagina=200")).corpo;
  const itens = [...todas.itens];
  for (let n = 2; n <= todas.paginas; n++) itens.push(...(await get(s, `/api/pesagens?periodo=365&porPagina=200&pagina=${n}`)).corpo.itens);

  // Cada linha traz brinco, raça, status do animal e o peso anterior válido (base do GMD).
  for (const item of itens.slice(0, 40)) {
    const a = animal(item.codigo);
    assert.equal(item.brinco, a.brinco);
    assert.equal(item.raca, a.raca);
    assert.equal(item.animalStatus, a.status);
    if (item.gmdDesdeAnterior !== null) assert.equal(umaCasa(item.pesoKg - item.pesoAnteriorKg), item.ganhoKg, item.codigo);
    if (item.anulada) assert.equal(item.pesoAnteriorKg, null);
  }

  // Abas: a soma das espécies é o total; com espécie, o total é o da aba.
  assert.deepEqual(Object.keys(todas.porEspecie).sort(), ["bovino", "equino", "ovino"]);
  const soma = Object.values(todas.porEspecie).reduce((x, y) => x + y, 0);
  assert.equal(soma, todas.total);
  const ov = (await get(s, "/api/pesagens?periodo=365&especie=ovino")).corpo;
  assert.equal(ov.total, todas.porEspecie.ovino);
  assert.deepEqual(ov.porEspecie, todas.porEspecie, "as abas não mudam com a espécie escolhida");

  // GMD médio = média dos GMD das linhas válidas (só intervalo positivo), arredondada.
  const gmds = itens.filter((p) => !p.anulada && p.gmdDesdeAnterior !== null).map((p) => p.gmdDesdeAnterior);
  assert.equal(todas.resumo.pesagensComGmd, gmds.length);
  assert.ok(Math.abs(todas.resumo.gmdMedioKgDia - gmds.reduce((x, y) => x + y, 0) / gmds.length) < 0.001);

  // Sem pesagem há mais de 60 dias: a mesma regra do alerta (data de entrada se nunca pesou).
  const limite = new Date(Date.parse(`${HOJE}T12:00:00Z`) - 60 * 86400000).toISOString().slice(0, 10);
  const esperado = dados.animais.filter((a) => {
    if (a.status !== "ativo") return false;
    const ult = dados.pesagens.filter((p) => p.animal_id === a.id && !p.anulada_em).map((p) => p.data).sort().at(-1);
    return (ult ?? a.data_entrada) < limite;
  }).length;
  assert.deepEqual(todas.resumo.semPesagem, { dias: 60, animais: esperado });

  // Busca por código (sem diferenciar maiúsculas); % é texto, não curinga.
  const cod = itens[0].codigo;
  const b = (await get(s, `/api/pesagens?periodo=365&porPagina=200&q=${encodeURIComponent(cod.toLowerCase())}`)).corpo;
  assert.ok(b.total > 0 && b.itens.every((p) => p.codigo === cod || (p.brinco ?? "").toLowerCase().includes(cod.toLowerCase())));
  assert.equal(b.filtros.q, cod.toLowerCase());
  assert.equal((await get(s, "/api/pesagens?q=%25")).corpo.total, 0);
  assert.equal((await get(s, `/api/pesagens?q=${"x".repeat(61)}`)).status, 400);
  assert.equal((await get(s, "/api/pesagens?q=a&q=b")).status, 400);
});
