// Rotas /api/animais: lista, opções, ficha, cadastro e edição (banco em memória, data fixa).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.mjs";
import { abrirBanco } from "../src/db/abrir.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";
import { aplicarSeed } from "../src/seed/aplicar.mjs";
import { CATEGORIAS, gmd } from "../src/regras.mjs";
import * as apoio from "./apoio.mjs";

const HOJE = "2026-12-02";
const AGORA = "2026-12-02T13:45:00.000Z";
const dados = gerarDadosDemo(HOJE);
const servidores = [];

async function subir() {
  const db = abrirBanco(":memory:");
  aplicarSeed(db, dados);
  const server = createApp({ db, hoje: () => HOJE, agora: () => AGORA }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const s = { db, server, base: `http://127.0.0.1:${server.address().port}` };
  servidores.push(s);
  return s;
}

after(async () => {
  for (const s of servidores) {
    await new Promise((resolve) => s.server.close(resolve));
    s.db.close();
  }
  await apoio.fecharTodos();
});

let L; // servidor só de leitura
before(async () => {
  L = await subir();
});

async function get(s, caminho) {
  const res = await fetch(`${s.base}${caminho}`);
  return { status: res.status, corpo: await res.json() };
}
async function enviar(s, metodo, caminho, corpo, tipo = "application/json") {
  const headers = tipo ? { "content-type": tipo } : {};
  const res = await fetch(`${s.base}${caminho}`, {
    method: metodo,
    headers,
    body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });
  return { status: res.status, corpo: await res.json(), location: res.headers.get("location") };
}
const lista = async (qs = "", s = L) => (await get(s, `/api/animais${qs}`)).corpo;
const cods = (r) => r.itens.map((i) => i.codigo);

// ---------- Conta independente nos dados do gerador ----------
const animal = (codigo) => dados.animais.find((a) => a.codigo === codigo);
const pesagensDe = (codigo) =>
  dados.pesagens.filter((p) => p.animal_id === animal(codigo).id).sort((a, b) => a.data.localeCompare(b.data));

// GMD da última pesagem válida contra a válida anterior, contado à mão nos dados do gerador.
const gmdEsperado = (codigo) => {
  const v = pesagensDe(codigo).filter((p) => p.anulada_em === null);
  const [ant, atual] = v.slice(-2);
  return v.length >= 2 ? gmd(ant.peso_kg, ant.data, atual.peso_kg, atual.data) : null;
};

// ---------- Lista ----------

test("lista padrão: só ativos (67), por código, com o formato combinado", async () => {
  const r = await lista();
  assert.equal(r.total, 67);
  assert.equal(r.itens.length, 67);
  assert.ok(r.itens.every((i) => i.status === "ativo"));
  assert.deepEqual(cods(r), [...cods(r)].sort());
  assert.equal(r.itens[0].codigo, "BOI-001");
  assert.ok(!cods(r).includes("BOI-040"));
  const boi12 = r.itens.find((i) => i.codigo === "BOI-012");
  const ultima = pesagensDe("BOI-012").at(-1);
  assert.deepEqual(boi12, {
    codigo: "BOI-012",
    brinco: "BR-0012",
    nome: null,
    especie: "bovino",
    raca: animal("BOI-012").raca,
    sexo: "M",
    categoria: animal("BOI-012").categoria,
    loteId: 1,
    loteNome: "Recria bovinos",
    localId: 1,
    localNome: "Pasto 1 (recria)",
    status: "ativo",
    dataEntrada: animal("BOI-012").data_entrada,
    pesoAtualKg: ultima.peso_kg,
    dataUltimaPesagem: ultima.data,
    gmdKgDia: gmdEsperado("BOI-012"),
  });
});

test("lista: filtros de status, espécie, sexo, lote, sem lote, categoria e local", async () => {
  assert.equal((await lista("?status=todos")).total, 68);
  assert.deepEqual(cods(await lista("?status=vendido")), ["BOI-040"]);
  assert.equal((await lista("?status=morto")).total, 0);
  assert.equal((await lista("?especie=equino")).total, 8);
  assert.equal((await lista("?sexo=M")).total, 39 + 3 + 4);
  assert.equal((await lista("?sexo=F&especie=ovino")).total, 17);
  assert.equal((await lista("?lote=3")).total, 20);
  assert.equal((await lista("?lote=2")).total, 14);
  assert.equal((await lista("?lote=2&status=todos")).total, 15);
  assert.deepEqual(cods(await lista("?lote=sem")), dados.animais.filter((a) => a.especie === "equino").map((a) => a.codigo));
  assert.equal((await lista("?categoria=egua")).total, 4);
  assert.equal((await lista("?local=4")).total, 14);
  assert.equal((await lista("?especie=ovino&lote=1")).total, 0);
});

test("lista: busca por código, brinco e nome, sem diferenciar maiúsculas e acentos", async () => {
  assert.deepEqual(cods(await lista("?q=boi-01")), Array.from({ length: 10 }, (_, i) => `BOI-01${i}`));
  assert.deepEqual(cods(await lista("?q=br-0012")), ["BOI-012"]);
  assert.deepEqual(cods(await lista("?q=trovao")), ["EQU-001"]);
  assert.deepEqual(cods(await lista(`?q=${encodeURIComponent("TROVÃO")}`)), ["EQU-001"]);
  assert.deepEqual(cods(await lista("?q=%20estrela%20")), ["EQU-002"], "espaços nas pontas são ignorados");
});

test("lista: % e _ na busca são texto, e aspas não quebram o SQL", async () => {
  assert.equal((await lista(`?q=${encodeURIComponent("%")}`)).total, 0);
  assert.equal((await lista("?q=_")).total, 0);
  assert.equal((await lista(`?q=${encodeURIComponent("BOI_01")}`)).total, 0, "_ não é coringa");
  const r = await get(L, `/api/animais?q=${encodeURIComponent("' OR 1=1 --")}`);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.total, 0);
});

test("lista: ordenação por código, entrada e peso, crescente e decrescente", async () => {
  assert.equal((await lista("?dir=desc")).itens[0].codigo, "OVI-020");
  const entrada = (await lista("?ordem=entrada")).itens.map((i) => i.dataEntrada);
  assert.deepEqual(entrada, [...entrada].sort());
  const entradaDesc = (await lista("?ordem=entrada&dir=desc")).itens.map((i) => i.dataEntrada);
  assert.deepEqual(entradaDesc, [...entrada].sort().reverse());
  const pesos = (await lista("?ordem=peso&dir=desc")).itens.map((i) => i.pesoAtualKg);
  assert.deepEqual(pesos, [...pesos].sort((a, b) => b - a));
  const maisPesado = Math.max(...dados.animais.filter((a) => a.status === "ativo").map((a) => pesagensDe(a.codigo).at(-1).peso_kg));
  assert.equal(pesos[0], maisPesado);
  const asc = (await lista("?ordem=peso&dir=asc")).itens.map((i) => i.pesoAtualKg);
  assert.deepEqual(asc, [...pesos].reverse());
});

test("lista: GMD (kg/dia) de cada animal pela última pesagem válida contra a anterior", async () => {
  const r = await lista("?status=todos");
  assert.equal(r.total, 68);
  for (const i of r.itens) assert.equal(i.gmdKgDia, gmdEsperado(i.codigo), i.codigo);
  const boi12 = r.itens.find((i) => i.codigo === "BOI-012");
  assert.equal(typeof boi12.gmdKgDia, "number");
  assert.ok(boi12.gmdKgDia > 0);
});

test("lista: GMD ignora pesagem anulada, dá null com 1 pesagem e com intervalo zero ou negativo", async () => {
  const s = await subir();
  const gmdDe = async (codigo) => (await lista(`?status=todos&q=${codigo}`, s)).itens.find((i) => i.codigo === codigo).gmdKgDia;

  // Anulada a última: o GMD passa a ser a válida anterior contra a de antes dela.
  const v = pesagensDe("BOI-012");
  const ultimaId = s.db.prepare("SELECT id FROM pesagens WHERE animal_id = ? ORDER BY data DESC, id DESC LIMIT 1").get(animal("BOI-012").id).id;
  const an = await enviar(s, "POST", `/api/pesagens/${ultimaId}/anular`, { motivo: "Balança descalibrada" });
  assert.equal(an.status, 200, JSON.stringify(an.corpo));
  const [a, b] = v.slice(-3, -1);
  assert.equal(await gmdDe("BOI-012"), v.length >= 3 ? gmd(a.peso_kg, a.data, b.peso_kg, b.data) : null);

  // Só a pesagem de entrada: null.
  const novo = await enviar(s, "POST", "/api/animais", OVINO_NOVO);
  assert.equal(novo.status, 201, JSON.stringify(novo.corpo));
  assert.equal(await gmdDe(novo.corpo.codigo), null);

  // Intervalo zero ou negativo: o banco não aceita 2 válidas no mesmo dia (índice único), e a regra
  // reaproveitada pela lista devolve null nesses casos.
  assert.throws(() =>
    s.db
      .prepare("INSERT INTO pesagens (animal_id, data, peso_kg) SELECT id, data_entrada, 19 FROM animais WHERE codigo = ?")
      .run(novo.corpo.codigo),
  );
  assert.equal(gmd(18.4, "2026-11-20", 19, "2026-11-20"), null);
  assert.equal(gmd(18.4, "2026-11-21", 19, "2026-11-20"), null);
});

test("lista: o perfil Campo recebe o GMD igual ao administrador (não é dinheiro)", async () => {
  const s = await apoio.subir({ auth: true });
  const admin = await apoio.entrarComo(s, "admin", "fazenda-admin");
  const campo = await apoio.entrarComo(s, "campo", "fazenda-campo");
  const rA = await apoio.get(s, "/api/animais?status=todos", admin);
  const rC = await apoio.get(s, "/api/animais?status=todos", campo);
  assert.equal(rA.status, 200);
  assert.equal(rC.status, 200);
  assert.deepEqual(rC.corpo.itens.map((i) => [i.codigo, i.gmdKgDia]), rA.corpo.itens.map((i) => [i.codigo, i.gmdKgDia]));
  assert.ok(rC.corpo.itens.some((i) => typeof i.gmdKgDia === "number"));
});

test("lista: parâmetro inválido dá 400 com a mensagem no campo", async () => {
  for (const [qs, campo] of [
    ["especie=gato", "especie"],
    ["sexo=X", "sexo"],
    ["status=sumido", "status"],
    ["lote=abc", "lote"],
    ["lote=99", "lote"],
    ["local=99", "local"],
    ["categoria=dragao", "categoria"],
    ["ordem=nome", "ordem"],
    ["dir=cima", "dir"],
    [`q=${"x".repeat(61)}`, "q"],
  ]) {
    const r = await get(L, `/api/animais?${qs}`);
    assert.equal(r.status, 400, qs);
    assert.equal(typeof r.corpo.erro, "string", qs);
    assert.equal(typeof r.corpo.campos[campo], "string", qs);
  }
  const repetido = await get(L, "/api/animais?especie=ovino&especie=bovino");
  assert.equal(repetido.status, 400);
});

// ---------- Opções ----------

test("opções do formulário: listas, lotes, locais de animal e próximo código", async () => {
  const { status, corpo } = await get(L, "/api/animais/opcoes");
  assert.equal(status, 200);
  assert.deepEqual(corpo.especies.map((e) => e.valor), ["bovino", "ovino", "equino"]);
  assert.deepEqual(corpo.sexos, [{ valor: "M", rotulo: "Macho" }, { valor: "F", rotulo: "Fêmea" }]);
  assert.deepEqual(corpo.categoriasPorEspecie, CATEGORIAS);
  assert.deepEqual(corpo.origens.map((o) => o.valor), ["nascimento", "transferencia", "outro"]);
  assert.deepEqual(corpo.status.map((s) => [s.valor, s.editavel]), [["ativo", true], ["vendido", false], ["morto", true], ["baixado", true]]);
  assert.deepEqual(corpo.lotes, [
    { id: 1, nome: "Recria bovinos", especie: "bovino" },
    { id: 2, nome: "Confinamento bovinos", especie: "bovino" },
    { id: 3, nome: "Ovinos", especie: "ovino" },
  ]);
  assert.ok(corpo.locais.every((l) => l.tipo !== "deposito"));
  assert.equal(corpo.locais.length, 5);
  assert.deepEqual(corpo.proximoCodigo, { bovino: "BOI-041", ovino: "OVI-021", equino: "EQU-009" });
  assert.deepEqual(corpo.limites, { brinco: 30, nome: 60, raca: 40, observacoes: 500, motivoSaida: 200, pesoMaxKg: 1500, busca: 60 });
});

// ---------- Ficha ----------

test("ficha do BOI-012: pesagens e GMD conferidos com conta independente", async () => {
  const { status, corpo } = await get(L, "/api/animais/BOI-012");
  assert.equal(status, 200);
  const ps = pesagensDe("BOI-012");
  const comum = (p) => ({
    id: p.id, tipoRotulo: p.tipo === "entrada" ? "Entrada" : "Acompanhamento", equipamento: null, responsavel: null, observacao: null,
    origemDado: "manual", usuario: "demo", registradoEm: `${p.data}T12:00:00.000Z`, discrepanciaConfirmada: false, anulada: false, anulacao: null,
  });
  const esperado = ps.map((p, i) => {
    if (i === 0) return { ...comum(p), data: p.data, pesoKg: p.peso_kg, tipo: "entrada", diasDesdeAnterior: null, ganhoKg: null, gmdDesdeAnterior: null };
    const dias = (Date.parse(p.data) - Date.parse(ps[i - 1].data)) / 86_400_000;
    return {
      ...comum(p),
      data: p.data,
      pesoKg: p.peso_kg,
      tipo: "acompanhamento",
      diasDesdeAnterior: dias,
      ganhoKg: Math.round((p.peso_kg - ps[i - 1].peso_kg) * 10) / 10,
      gmdDesdeAnterior: Math.round(((p.peso_kg - ps[i - 1].peso_kg) / dias) * 1000) / 1000,
    };
  });
  assert.deepEqual(corpo.pesagens, esperado);
  assert.equal(corpo.pesoAtualKg, ps.at(-1).peso_kg);
  assert.equal(corpo.gmdUltimo, esperado.at(-1).gmdDesdeAnterior);
  assert.ok(corpo.gmdUltimo > 0.4 && corpo.gmdUltimo < 0.8);
  assert.equal(corpo.custoAquisicaoCentavos, null);
  const a = corpo.animal;
  assert.equal(a.codigo, "BOI-012");
  assert.equal(a.brinco, "BR-0012");
  assert.equal(a.origem, "inicial");
  assert.equal(a.loteNome, "Recria bovinos");
  assert.equal(a.localNome, "Pasto 1 (recria)");
  assert.equal(a.pai, null);
  assert.deepEqual(a.filhos, []);
  assert.equal(typeof a.idadeMeses, "number");
  assert.deepEqual(corpo.auditoria, []);
  // Linha do tempo: do mais novo para o mais antigo, termina na entrada.
  assert.equal(corpo.linhaDoTempo[0].tipo, "pesagem");
  assert.equal(corpo.linhaDoTempo[0].data, ps.at(-1).data);
  assert.equal(corpo.linhaDoTempo.at(-1).tipo, "entrada");
  assert.equal(corpo.linhaDoTempo.length, ps.length + 1);
  assert.match(corpo.linhaDoTempo[0].texto, /kg/);
  assert.deepEqual(corpo.movimentacoes.map((m) => m.tipo), ["entrada"]);
});

test("ficha: idade em meses completos", async () => {
  const a = (await get(L, "/api/animais/EQU-001")).corpo.animal;
  const [y1, m1, d1] = animal("EQU-001").nascimento.split("-").map(Number);
  const [y2, m2, d2] = HOJE.split("-").map(Number);
  assert.equal(a.idadeMeses, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
  assert.equal(a.nome, "Trovão");
});

test("ficha: genealogia de ida e volta (pai -> filhos e filho -> pai/mãe)", async () => {
  const f = (await get(L, "/api/animais/EQU-008")).corpo.animal;
  assert.deepEqual(f.pai, { codigo: "EQU-001", nome: "Trovão" });
  assert.equal(f.mae.codigo, "EQU-002");
  const p = (await get(L, "/api/animais/EQU-001")).corpo.animal;
  assert.deepEqual(p.filhos.map((x) => x.codigo), ["EQU-008"]);
  assert.deepEqual(Object.keys(p.filhos[0]).sort(), ["codigo", "nascimento", "nome", "sexo"]);
  const ovino = dados.animais.find((a) => a.especie === "ovino" && a.pai_id);
  const pai = dados.animais.find((a) => a.id === ovino.pai_id);
  const fichaPai = (await get(L, `/api/animais/${pai.codigo}`)).corpo.animal;
  assert.ok(fichaPai.filhos.some((x) => x.codigo === ovino.codigo));
});

test("ficha: BOI-040 vendido continua com ficha, saída e custo de aquisição; BOI-035 comprado", async () => {
  const v = (await get(L, "/api/animais/BOI-040")).corpo;
  assert.equal(v.animal.status, "vendido");
  assert.equal(v.custoAquisicaoCentavos, 320_000);
  const saida = v.movimentacoes.find((m) => m.tipo === "saida");
  assert.equal(saida.data, animal("BOI-040").data_saida);
  assert.match(saida.texto, /Venda/);
  const receita = dados.lancamentos.find((l) => l.origem === "venda_animal");
  assert.equal(saida.valorCentavos, receita.valor_centavos);
  assert.equal(v.linhaDoTempo[0].tipo, "venda");
  assert.equal((await get(L, "/api/animais/BOI-035")).corpo.custoAquisicaoCentavos, 320_000);
});

test("ficha: código inexistente ou malformado dá 404", async () => {
  for (const c of ["BOI-999", "xyz", "BOI-012'--"]) {
    const r = await get(L, `/api/animais/${encodeURIComponent(c)}`);
    assert.equal(r.status, 404, c);
    assert.equal(r.corpo.erro, "Animal não encontrado");
  }
});

// ---------- Cadastro ----------

const OVINO_NOVO = {
  especie: "ovino",
  sexo: "F",
  categoria: "cordeira",
  raca: "Dorper",
  brinco: "br-0100",
  nome: "Mimosa",
  nascimento: "2026-10-01",
  nascimentoEstimado: false,
  origem: "transferencia",
  dataEntrada: "2026-11-20",
  pesoEntradaKg: 18.4,
  loteId: 3,
  localId: 3,
  paiCodigo: "OVI-018",
  maeCodigo: "OVI-016",
  observacoes: "Veio da fazenda vizinha",
};

test("criar: gera o próximo código, cria a pesagem de entrada e grava a auditoria 'criado'", async () => {
  const s = await subir();
  const r = await enviar(s, "POST", "/api/animais", OVINO_NOVO);
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo, { codigo: "OVI-021" });
  assert.equal(r.location, "/api/animais/OVI-021");
  const f = (await get(s, "/api/animais/OVI-021")).corpo;
  assert.equal(f.animal.brinco, "BR-0100");
  assert.equal(f.animal.status, "ativo");
  assert.deepEqual(
    f.pesagens.map(({ id, ...p }) => p),
    [{
      data: "2026-11-20", pesoKg: 18.4, tipo: "entrada", tipoRotulo: "Entrada", diasDesdeAnterior: null, ganhoKg: null, gmdDesdeAnterior: null,
      equipamento: null, responsavel: null, observacao: null, origemDado: "manual", usuario: "demo", registradoEm: AGORA,
      discrepanciaConfirmada: false, anulada: false, anulacao: null,
    }],
  );
  assert.equal(f.animal.entrada, null, "cadastro direto não é uma entrada");
  assert.equal(f.pesoAtualKg, 18.4);
  assert.equal(f.gmdUltimo, null);
  assert.equal(f.animal.pai.codigo, "OVI-018");
  assert.equal(f.auditoria.length, 1);
  const aud = f.auditoria[0];
  assert.equal(aud.acao, "criado");
  assert.equal(aud.usuario, "demo");
  assert.equal(aud.dataHora, AGORA);
  assert.ok(aud.mudancas.some((m) => m.campo === "especie" && m.antes === null && m.depois === "ovino"));
  assert.ok(aud.mudancas.some((m) => m.campo === "pesoEntradaKg" && m.depois === 18.4));
  assert.ok(aud.mudancas.every((m) => m.antes === null && m.depois !== null), "só os campos preenchidos");
  assert.ok(f.linhaDoTempo.some((e) => e.tipo === "alteracao"));
  // O pai ganha o filho; o próximo ovino é OVI-022.
  assert.ok((await get(s, "/api/animais/OVI-018")).corpo.animal.filhos.some((x) => x.codigo === "OVI-021"));
  assert.equal((await get(s, "/api/animais/opcoes")).corpo.proximoCodigo.ovino, "OVI-022");
  const r2 = await enviar(s, "POST", "/api/animais", { ...OVINO_NOVO, brinco: null, paiCodigo: null, maeCodigo: null, pesoEntradaKg: null });
  assert.deepEqual(r2.corpo, { codigo: "OVI-022" });
  const f2 = (await get(s, "/api/animais/OVI-022")).corpo;
  assert.deepEqual(f2.pesagens, []);
  assert.equal(f2.pesoAtualKg, null);
  // Sem peso vai para o fim na ordenação por peso.
  assert.equal((await lista("?ordem=peso&dir=desc", s)).itens.at(-1).codigo, "OVI-022");
  assert.equal((await lista("?ordem=peso&dir=asc", s)).itens.at(-1).codigo, "OVI-022");
});

test("criar: dado inválido dá 400 com erro por campo e nada é gravado", async () => {
  const s = await subir();
  const antes = s.db.prepare("SELECT (SELECT COUNT(*) FROM animais) a, (SELECT COUNT(*) FROM pesagens) p, (SELECT COUNT(*) FROM auditoria) au").get();
  const casos = [
    [{}, ["especie", "sexo", "categoria", "origem", "dataEntrada", "localId"]],
    [{ ...OVINO_NOVO, dataEntrada: "2026-12-03" }, ["dataEntrada"]],
    [{ ...OVINO_NOVO, paiCodigo: "OVI-016" }, ["paiCodigo"]],
    [{ ...OVINO_NOVO, loteId: 1 }, ["loteId"]],
    [{ ...OVINO_NOVO, pesoEntradaKg: 0 }, ["pesoEntradaKg"]],
    [{ ...OVINO_NOVO, brinco: "BR-0001" }, ["brinco"]],
    [{ ...OVINO_NOVO, origem: "compra" }, ["origem"]],
    [{ ...OVINO_NOVO, codigo: "OVI-500" }, ["codigo"]],
  ];
  for (const [corpo, campos] of casos) {
    const r = await enviar(s, "POST", "/api/animais", corpo);
    assert.equal(r.status, 400, JSON.stringify(corpo));
    assert.equal(r.corpo.erro, "Confira os campos destacados.");
    assert.deepEqual(Object.keys(r.corpo.campos).sort(), [...campos].sort(), JSON.stringify(r.corpo.campos));
  }
  const compra = await enviar(s, "POST", "/api/animais", { ...OVINO_NOVO, origem: "compra" });
  assert.match(compra.corpo.campos.origem, /use a Nova entrada/);
  const depois = s.db.prepare("SELECT (SELECT COUNT(*) FROM animais) a, (SELECT COUNT(*) FROM pesagens) p, (SELECT COUNT(*) FROM auditoria) au").get();
  assert.deepEqual({ ...depois }, { ...antes });
});

test("segurança: POST/PUT sem JSON dão 415; JSON quebrado, lista ou vazio dão 400", async () => {
  const s = await subir();
  const form = "especie=ovino&sexo=F";
  for (const [metodo, caminho] of [["POST", "/api/animais"], ["PUT", "/api/animais/OVI-007"]]) {
    for (const tipo of ["application/x-www-form-urlencoded", "text/plain", "multipart/form-data; boundary=x", null]) {
      const r = await enviar(s, metodo, caminho, form, tipo);
      assert.equal(r.status, 415, `${metodo} ${tipo}`);
      assert.match(r.corpo.erro, /JSON/);
    }
  }
  const quebrado = await enviar(s, "POST", "/api/animais", "{especie: ovino");
  assert.equal(quebrado.status, 400);
  assert.match(quebrado.corpo.erro, /JSON inválido/);
  const listaJson = await enviar(s, "POST", "/api/animais", "[1,2]");
  assert.equal(listaJson.status, 400);
  assert.match(listaJson.corpo.erro, /objeto/);
  const vazio = await enviar(s, "POST", "/api/animais", "");
  assert.equal(vazio.status, 400);
  const grande = await enviar(s, "POST", "/api/animais", { ...OVINO_NOVO, observacoes: "x".repeat(40_000) });
  assert.equal(grande.status, 413);
  assert.equal(s.db.prepare("SELECT COUNT(*) n FROM animais").get().n, 68);
});

// ---------- Edição ----------

test("editar: grava a auditoria com antes e depois só dos campos que mudaram", async () => {
  const s = await subir();
  const antes = (await get(s, "/api/animais/OVI-007")).corpo.animal;
  const r = await enviar(s, "PUT", "/api/animais/OVI-007", { nome: "Mimosa", observacoes: "Prenhe", raca: antes.raca });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo, { codigo: "OVI-007" });
  const f = (await get(s, "/api/animais/OVI-007")).corpo;
  assert.equal(f.animal.nome, "Mimosa");
  assert.equal(f.auditoria.length, 1);
  assert.equal(f.auditoria[0].acao, "editado");
  assert.equal(f.auditoria[0].usuario, "demo");
  assert.deepEqual(f.auditoria[0].mudancas, [
    { campo: "nome", rotulo: "Nome", antes: null, depois: "Mimosa" },
    { campo: "observacoes", rotulo: "Observações", antes: antes.observacoes, depois: "Prenhe" },
  ]);
  // Mandar o formulário inteiro sem mudar nada não grava auditoria nova.
  const tudo = await enviar(s, "PUT", "/api/animais/OVI-007", {
    codigo: "OVI-007", especie: "ovino", origem: "inicial", dataEntrada: antes.dataEntrada, loteId: 3, localId: 3,
    nome: "Mimosa", observacoes: "Prenhe", sexo: "F", categoria: antes.categoria, paiCodigo: antes.pai?.codigo ?? null,
  });
  assert.equal(tudo.status, 200, JSON.stringify(tudo.corpo));
  assert.equal((await get(s, "/api/animais/OVI-007")).corpo.auditoria.length, 1);
  // Segunda edição: auditoria do mais novo para o mais antigo.
  await enviar(s, "PUT", "/api/animais/OVI-007", { nome: "Mimosa II" });
  const aud = (await get(s, "/api/animais/OVI-007")).corpo.auditoria;
  assert.deepEqual(aud[0].mudancas, [{ campo: "nome", rotulo: "Nome", antes: "Mimosa", depois: "Mimosa II" }]);
});

test("editar: campos imutáveis dão 400; código inexistente dá 404", async () => {
  const s = await subir();
  const r = await enviar(s, "PUT", "/api/animais/OVI-007", { especie: "bovino", loteId: null, localId: 1, nome: "X" });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.corpo.campos).sort(), ["especie", "localId", "loteId"]);
  assert.equal((await get(s, "/api/animais/OVI-007")).corpo.animal.nome, null, "nada gravado");
  const n = await enviar(s, "PUT", "/api/animais/OVI-999", { nome: "X" });
  assert.equal(n.status, 404);
  assert.equal(n.corpo.erro, "Animal não encontrado");
});

// ---------- Dashboard reflete ----------

test("Dashboard reflete: criar dá 68 ativos e +1 na espécie e no lote; marcar morto volta a 67 e a ficha fica", async () => {
  const s = await subir();
  const painel = async (qs = "") => (await get(s, `/api/dashboard${qs}`)).corpo.cards;
  const c0 = await painel();
  assert.equal(c0.animaisAtivos.total, 67);
  assert.equal(c0.especies.ovinos, 20);
  assert.equal((await painel("?lote=3")).animaisAtivos.total, 20);

  const novo = await enviar(s, "POST", "/api/animais", OVINO_NOVO);
  assert.equal(novo.status, 201);
  const c1 = await painel();
  assert.equal(c1.animaisAtivos.total, 68);
  assert.deepEqual(c1.especies, { bovinos: 39, ovinos: 21, equinos: 8 });
  assert.equal((await painel("?lote=3")).animaisAtivos.total, 21);
  assert.equal((await painel("?especie=ovino")).animaisAtivos.total, 21);
  assert.equal((await lista("", s)).total, 68);

  const morto = await enviar(s, "PUT", `/api/animais/${novo.corpo.codigo}`, { status: "morto", dataSaida: "2026-12-01", motivoSaida: "Picada de cobra" });
  assert.equal(morto.status, 200, JSON.stringify(morto.corpo));
  const c2 = await painel();
  assert.equal(c2.animaisAtivos.total, 67);
  assert.equal(c2.especies.ovinos, 20);
  assert.equal((await painel("?lote=3")).animaisAtivos.total, 20);
  const ficha = await get(s, `/api/animais/${novo.corpo.codigo}`);
  assert.equal(ficha.status, 200);
  assert.equal(ficha.corpo.animal.status, "morto");
  assert.equal(ficha.corpo.animal.motivoSaida, "Picada de cobra");
  assert.equal(ficha.corpo.linhaDoTempo.find((e) => e.tipo === "morte").data, "2026-12-01");
  assert.deepEqual(
    ficha.corpo.auditoria[0].mudancas.map((m) => [m.campo, m.antes, m.depois]),
    [["status", "ativo", "morto"], ["dataSaida", null, "2026-12-01"], ["motivoSaida", null, "Picada de cobra"]],
  );
  assert.deepEqual(cods(await lista("?status=morto", s)), [novo.corpo.codigo]);
  assert.ok(!cods(await lista("", s)).includes(novo.corpo.codigo));
  // Morto não volta.
  const volta = await enviar(s, "PUT", `/api/animais/${novo.corpo.codigo}`, { status: "ativo" });
  assert.equal(volta.status, 400);
});
