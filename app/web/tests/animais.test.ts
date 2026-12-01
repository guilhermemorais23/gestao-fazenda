import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ABAS_FICHA,
  FILTROS_ANIMAIS_PADRAO,
  ROTULO_EVENTO,
  avisoSalvo,
  codigoValido,
  contagemAnimais,
  corpoDaEdicao,
  corpoDoCadastro,
  dataHora,
  gmdTexto,
  hrefAba,
  lerLoteDeOrigem,
  lerAba,
  lerFiltrosAnimais,
  numeroBR,
  ordenarErros,
  queryDosFiltros,
  rotuloCategoria,
  rotuloDe,
  textoIdade,
  trocarFiltroAnimais,
  valorDeAuditoria,
  valoresIniciais,
} from "../lib/animais.ts";
import type { ContextoFiltros, ValoresForm } from "../lib/animais.ts";
import { graficoDoAnimal } from "../lib/peso.ts";
import type { Area } from "../lib/graficos.ts";

const CTX: ContextoFiltros = { lotes: [1, 2, 3], locais: [1, 2, 3, 4, 5], categorias: ["boi", "vaca", "ovelha", "egua"] };

// ---------- Filtros da lista <-> URL ----------

test("sem nada na URL: padrão (só ativos, por código crescente)", () => {
  assert.deepEqual(lerFiltrosAnimais({}, CTX), FILTROS_ANIMAIS_PADRAO);
  assert.deepEqual(FILTROS_ANIMAIS_PADRAO, {
    q: "",
    especie: null,
    sexo: null,
    lote: null,
    categoria: null,
    status: "ativo",
    local: null,
    ordem: "codigo",
    dir: "asc",
  });
});

test("lê todos os filtros válidos", () => {
  const f = lerFiltrosAnimais(
    { q: "  Trovão ", especie: "equino", sexo: "M", lote: "sem", categoria: "egua", status: "todos", local: "2", ordem: "peso", dir: "desc" },
    CTX,
  );
  assert.deepEqual(f, {
    q: "Trovão",
    especie: "equino",
    sexo: "M",
    lote: "sem",
    categoria: "egua",
    status: "todos",
    local: 2,
    ordem: "peso",
    dir: "desc",
  });
  assert.equal(lerFiltrosAnimais({ lote: "3" }, CTX).lote, 3);
});

test("valor inválido volta ao padrão, sem erro", () => {
  const f = lerFiltrosAnimais(
    { especie: "gato", sexo: "X", lote: "99", categoria: "dragao", status: "sumido", local: "0", ordem: "nome", dir: "cima" },
    CTX,
  );
  assert.deepEqual(f, FILTROS_ANIMAIS_PADRAO);
  assert.equal(lerFiltrosAnimais({ local: "9" }, CTX).local, null, "local que não existe");
  assert.equal(lerFiltrosAnimais({ lote: "2.5" }, CTX).lote, null);
  assert.equal(lerFiltrosAnimais({ q: ["a", "b"] }, CTX).q, "", "valor repetido na URL");
  assert.equal(lerFiltrosAnimais({ q: "x".repeat(80) }, CTX).q.length, 60, "busca cortada no limite da API");
});

test("API fora do ar (sem contexto): aceita ids e categorias bem formados", () => {
  const f = lerFiltrosAnimais({ lote: "7", local: "8", categoria: "boi" }, null);
  assert.equal(f.lote, 7);
  assert.equal(f.local, 8);
  assert.equal(f.categoria, "boi");
  assert.equal(lerFiltrosAnimais({ categoria: "<script>" }, null).categoria, null);
});

test("queryDosFiltros só leva o que difere do padrão, e volta igual", () => {
  assert.equal(queryDosFiltros(FILTROS_ANIMAIS_PADRAO), "");
  const f = { ...FILTROS_ANIMAIS_PADRAO, q: "BOI 01%", especie: "bovino" as const, lote: "sem" as const, status: "todos" as const, ordem: "peso" as const, dir: "desc" as const };
  const q = queryDosFiltros(f);
  assert.equal(q, "?q=BOI+01%25&especie=bovino&lote=sem&status=todos&ordem=peso&dir=desc");
  const params = Object.fromEntries(new URLSearchParams(q.slice(1)));
  assert.deepEqual(lerFiltrosAnimais(params, CTX), f);
});

test("trocar a espécie limpa lote e categoria; outros campos ficam", () => {
  const atual = { ...FILTROS_ANIMAIS_PADRAO, especie: "bovino" as const, lote: 2, categoria: "boi", sexo: "M" as const };
  const novo = trocarFiltroAnimais(atual, "especie", "ovino");
  assert.equal(novo.especie, "ovino");
  assert.equal(novo.lote, null);
  assert.equal(novo.categoria, null);
  assert.equal(novo.sexo, "M");
  assert.equal(trocarFiltroAnimais(atual, "lote", "sem").lote, "sem");
  assert.equal(trocarFiltroAnimais(atual, "lote", "").lote, null);
  assert.equal(trocarFiltroAnimais(atual, "local", "4").local, 4);
  assert.equal(trocarFiltroAnimais(atual, "status", "xx").status, "ativo");
  assert.equal(trocarFiltroAnimais(atual, "q", "  boi ").q, "boi");
  assert.equal(trocarFiltroAnimais(atual, "ordem", "entrada").ordem, "entrada");
});

// ---------- Formulário -> JSON ----------

test("numeroBR: vírgula decimal e milhar com ponto", () => {
  assert.equal(numeroBR("412,5"), 412.5);
  assert.equal(numeroBR(" 18,4 "), 18.4);
  assert.equal(numeroBR("1.234,5"), 1234.5);
  assert.equal(numeroBR("1.500"), 1500);
  assert.equal(numeroBR("412.5"), 412.5);
  assert.equal(numeroBR("300"), 300);
  assert.equal(numeroBR(""), null);
  assert.equal(numeroBR("   "), null);
  // Texto que não é número vai como está: quem recusa é a API, com a mensagem dela.
  assert.equal(numeroBR("abc"), "abc");
  assert.equal(numeroBR("12,3,4"), "12,3,4");
});

const VAZIO: ValoresForm = valoresIniciais(null);

test("valoresIniciais sem animal: tudo vazio, status ativo", () => {
  assert.equal(VAZIO.especie, "");
  assert.equal(VAZIO.status, "ativo");
  assert.equal(VAZIO.nascimentoEstimado, false);
});

test("corpoDoCadastro: vazio vira null, números e ids convertidos, sem código nem status", () => {
  const corpo = corpoDoCadastro({
    ...VAZIO,
    especie: "ovino",
    sexo: "F",
    categoria: "cordeira",
    origem: "nascimento",
    dataEntrada: "2026-11-20",
    nascimento: "2026-11-20",
    nascimentoEstimado: true,
    localId: "3",
    loteId: "",
    pesoEntradaKg: "4,8",
    nome: "  ",
    brinco: " br-0100 ",
    maeCodigo: "OVI-003",
    observacoes: "Nasceu à noite",
  });
  assert.deepEqual(corpo, {
    especie: "ovino",
    sexo: "F",
    categoria: "cordeira",
    origem: "nascimento",
    dataEntrada: "2026-11-20",
    nascimento: "2026-11-20",
    nascimentoEstimado: true,
    localId: 3,
    loteId: null,
    pesoEntradaKg: 4.8,
    nome: null,
    brinco: "br-0100",
    raca: null,
    paiCodigo: null,
    maeCodigo: "OVI-003",
    observacoes: "Nasceu à noite",
  });
  assert.ok(!("codigo" in corpo));
  assert.ok(!("status" in corpo));
});

test("corpoDoCadastro: tudo vazio manda null (a API diz o que falta)", () => {
  const corpo = corpoDoCadastro(VAZIO);
  assert.equal(corpo.especie, null);
  assert.equal(corpo.localId, null);
  assert.equal(corpo.pesoEntradaKg, null);
  assert.equal(corpo.nascimentoEstimado, false);
});

test("corpoDaEdicao: só os editáveis; ativo limpa a saída", () => {
  const v = { ...VAZIO, especie: "bovino", loteId: "1", localId: "1", nome: "Mimoso", sexo: "M", categoria: "boi", status: "ativo", dataSaida: "2026-11-01", motivoSaida: "x" };
  const corpo = corpoDaEdicao(v, { statusEditavel: true });
  assert.deepEqual(Object.keys(corpo).sort(), [
    "brinco", "categoria", "dataSaida", "maeCodigo", "motivoSaida", "nascimento", "nascimentoEstimado", "nome", "observacoes", "paiCodigo", "raca", "sexo", "status",
  ]);
  assert.equal(corpo.dataSaida, null);
  assert.equal(corpo.motivoSaida, null);
  const morto = corpoDaEdicao({ ...v, status: "morto", dataSaida: "2026-11-25", motivoSaida: " Picada de cobra " }, { statusEditavel: true });
  assert.equal(morto.dataSaida, "2026-11-25");
  assert.equal(morto.motivoSaida, "Picada de cobra");
});

test("corpoDaEdicao de animal vendido não manda status nem saída", () => {
  const corpo = corpoDaEdicao({ ...VAZIO, status: "vendido" }, { statusEditavel: false });
  assert.ok(!("status" in corpo));
  assert.ok(!("dataSaida" in corpo));
  assert.ok(!("motivoSaida" in corpo));
});

test("valoresIniciais a partir da ficha (edição)", () => {
  const v = valoresIniciais({
    codigo: "EQU-008",
    brinco: "BR-0068",
    nome: "Aurora",
    especie: "equino",
    raca: null,
    sexo: "F",
    categoria: "egua",
    nascimento: "2022-08-05",
    nascimentoEstimado: true,
    origem: "inicial",
    dataEntrada: "2023-12-19",
    loteId: null,
    localId: 2,
    status: "ativo",
    dataSaida: null,
    motivoSaida: null,
    observacoes: null,
    pai: { codigo: "EQU-001", nome: "Trovão" },
    mae: null,
  });
  assert.equal(v.nome, "Aurora");
  assert.equal(v.raca, "");
  assert.equal(v.localId, "2");
  assert.equal(v.loteId, "");
  assert.equal(v.paiCodigo, "EQU-001");
  assert.equal(v.maeCodigo, "");
  assert.equal(v.nascimentoEstimado, true);
});

test("ordenarErros: na ordem do formulário, desconhecidos no fim", () => {
  const erros = ordenarErros({ localId: "Escolha o local", zzz: "Campo não reconhecido.", especie: "Escolha a espécie" }, ["especie", "sexo", "localId"]);
  assert.deepEqual(erros.map((e) => e.campo), ["especie", "localId", "zzz"]);
  assert.equal(erros[0].mensagem, "Escolha a espécie");
});

// ---------- Ficha ----------

test("idade em meses e anos", () => {
  assert.equal(textoIdade(null), "—");
  assert.equal(textoIdade(0), "Menos de 1 mês");
  assert.equal(textoIdade(1), "1 mês");
  assert.equal(textoIdade(8), "8 meses");
  assert.equal(textoIdade(12), "1 ano");
  assert.equal(textoIdade(13), "1 ano e 1 mês");
  assert.equal(textoIdade(19), "1 ano e 7 meses");
  assert.equal(textoIdade(51), "4 anos e 3 meses");
  assert.equal(textoIdade(48), "4 anos");
});

test("abas válidas; inválida volta ao Resumo", () => {
  assert.deepEqual(
    ABAS_FICHA.map((a) => a.chave),
    ["resumo", "pesagens", "manejo", "alimentacao", "genealogia", "movimentacoes", "custos"],
  );
  assert.equal(lerAba("pesagens"), "pesagens");
  assert.equal(lerAba(undefined), "resumo");
  assert.equal(lerAba("xyz"), "resumo");
  assert.equal(lerAba(["pesagens", "custos"]), "resumo");
  assert.equal(hrefAba("BOI-012", "resumo"), "/animais/BOI-012");
  assert.equal(hrefAba("BOI-012", "pesagens"), "/animais/BOI-012?aba=pesagens");
});

test("código do animal: só o formato da API", () => {
  assert.ok(codigoValido("BOI-012"));
  assert.ok(codigoValido("EQU-1000"));
  assert.ok(!codigoValido("boi-012"));
  assert.ok(!codigoValido("BOI-12"));
  assert.ok(!codigoValido("../x"));
});

test("textos de apoio", () => {
  assert.equal(gmdTexto(0.629), "0,629 kg/dia");
  assert.equal(gmdTexto(-0.05), "−0,050 kg/dia");
  assert.equal(gmdTexto(null), "—");
  assert.equal(contagemAnimais(67), "67 animais");
  assert.equal(contagemAnimais(1), "1 animal");
  assert.equal(contagemAnimais(0), "Nenhum animal");
  assert.equal(avisoSalvo("criado"), "Animal cadastrado.");
  assert.equal(avisoSalvo("editado"), "Alterações salvas.");
  assert.equal(avisoSalvo("pesagem"), "Pesagem registrada.");
  assert.equal(avisoSalvo("x"), null);
  assert.equal(avisoSalvo(undefined), null);
  assert.equal(rotuloCategoria("egua"), "Égua");
  assert.equal(rotuloCategoria("garanhao"), "Garanhão");
  assert.equal(rotuloCategoria(null), "—");
});

test("dataHora: ISO UTC na hora local informada", () => {
  // Brasília: UTC-3 (getTimezoneOffset = 180).
  assert.equal(dataHora("2026-11-29T17:05:00.000Z", 180), "29/11/2026 às 14:05");
  assert.equal(dataHora("2026-11-30T01:30:00.000Z", 180), "29/11/2026 às 22:30");
  assert.equal(dataHora("lixo", 180), "—");
});

test("valorDeAuditoria: texto legível para cada tipo de campo", () => {
  const nomes = { lotes: { 3: "Ovinos" }, locais: { 3: "Piquete dos ovinos" } };
  assert.equal(valorDeAuditoria("nome", null, nomes), "—");
  assert.equal(valorDeAuditoria("nome", "Aurora", nomes), "Aurora");
  assert.equal(valorDeAuditoria("nascimento", "2026-11-20", nomes), "20/11/2026");
  assert.equal(valorDeAuditoria("nascimentoEstimado", true, nomes), "Sim");
  assert.equal(valorDeAuditoria("sexo", "F", nomes), "Fêmea");
  assert.equal(valorDeAuditoria("categoria", "cordeira", nomes), "Cordeira");
  assert.equal(valorDeAuditoria("status", "baixado", nomes), "Baixado (perdido/inativo)");
  assert.equal(valorDeAuditoria("loteId", 3, nomes), "Ovinos");
  assert.equal(valorDeAuditoria("localId", 9, nomes), "Local 9");
  assert.equal(valorDeAuditoria("pesoEntradaKg", 4.8, nomes), "4,8 kg");
  assert.equal(valorDeAuditoria("origem", "nascimento", nomes), "Nascimento");
  assert.equal(valorDeAuditoria("especie", "ovino", nomes), "Ovino");
});

test("rótulos por chave vinda da API: só chaves próprias do mapa (nada do Object.prototype)", () => {
  const mapa = { entrada: "Entrada" };
  assert.equal(rotuloDe(mapa, "entrada", "x"), "Entrada");
  assert.equal(rotuloDe(mapa, "rotina", "rotina"), "rotina");
  assert.equal(rotuloDe(mapa, "constructor", "constructor"), "constructor");
  assert.equal(rotuloDe(mapa, "__proto__", "__proto__"), "__proto__");
  assert.equal(rotuloDe(mapa, "toString", "toString"), "toString");
  assert.equal(rotuloCategoria("constructor"), "Constructor");
  assert.equal(rotuloCategoria("hasOwnProperty"), "HasOwnProperty");
  const nomes = { lotes: { 3: "Ovinos" }, locais: {} };
  assert.equal(valorDeAuditoria("origem", "constructor", nomes), "constructor");
  assert.equal(valorDeAuditoria("sexo", "toString", nomes), "toString");
  assert.equal(valorDeAuditoria("status", "valueOf", nomes), "valueOf");
  assert.equal(valorDeAuditoria("especie", "__proto__", nomes), "__proto__");
});

// ---------- Gráfico de peso do animal ----------

const AREA: Area = { largura: 320, altura: 180, esquerda: 40, direita: 20, topo: 26, base: 28 };

test("graficoDoAnimal: x pela data, último ponto à direita, escala sem começar em 0", () => {
  const g = graficoDoAnimal(
    [
      { data: "2026-08-01", pesoKg: 224.8 },
      { data: "2026-08-29", pesoKg: 242.3 },
      { data: "2026-09-26", pesoKg: 262.9 },
      { data: "2026-10-24", pesoKg: 283.3 },
      { data: "2026-11-21", pesoKg: 300.9 },
    ],
    AREA,
    40,
  );
  assert.ok(g);
  assert.equal(g.pontos.length, 5);
  assert.equal(g.pontos[0].x, 40);
  assert.equal(g.pontos[4].x, 300);
  assert.equal(g.pontos[2].x, 170, "28 dias iguais: espaçados igualmente");
  assert.ok(g.escala.minimo > 0 && g.escala.minimo <= 224.8);
  assert.ok(g.escala.maximo >= 300.9);
  assert.ok(g.pontos[4].y < g.pontos[0].y, "mais pesado fica mais alto");
  // 5 datas a 65 unidades uma da outra: todas cabem com distância mínima 40.
  assert.deepEqual(g.rotulosX.map((r) => r.data), ["2026-08-01", "2026-08-29", "2026-09-26", "2026-10-24", "2026-11-21"]);
});

test("graficoDoAnimal: rótulos do eixo não se encostam; o último sempre aparece", () => {
  const datas = ["2026-08-01", "2026-08-05", "2026-08-10", "2026-11-18", "2026-11-21"];
  const g = graficoDoAnimal(datas.map((data, i) => ({ data, pesoKg: 300 + i })), AREA, 40);
  assert.ok(g);
  const rot = g.rotulosX.map((r) => r.data);
  assert.equal(rot.at(-1), "2026-11-21");
  for (let i = 1; i < g.rotulosX.length; i++) assert.ok(g.rotulosX[i].x - g.rotulosX[i - 1].x >= 40);
});

test("graficoDoAnimal: um ponto fica no meio; nenhum devolve null", () => {
  const g = graficoDoAnimal([{ data: "2026-11-20", pesoKg: 4.8 }], AREA, 40);
  assert.ok(g);
  assert.equal(g.pontos[0].x, 170);
  assert.equal(graficoDoAnimal([], AREA, 40), null);
});

test("ficha: rótulo do evento de transferência na linha do tempo", () => {
  assert.equal(rotuloDe(ROTULO_EVENTO, "transferencia", "?"), "Transferência");
});

test("ficha aberta a partir de um lote guarda o lote nas abas e no Voltar", () => {
  assert.equal(hrefAba("BOI-012", "resumo", 3), "/animais/BOI-012?lote=3");
  assert.equal(hrefAba("BOI-012", "pesagens", 3), "/animais/BOI-012?aba=pesagens&lote=3");
  assert.equal(lerLoteDeOrigem("3"), 3);
  for (const ruim of [undefined, "", "0", "abc", "3x", ["3"], "//evil"]) assert.equal(lerLoteDeOrigem(ruim), null);
});

test("abas por espécie: contagem de todos e de cada espécie", async () => {
  const { contagemPorEspecie } = await import("../lib/animais.ts");
  const e = (especie: "bovino" | "ovino" | "equino") => ({ especie });
  assert.deepEqual(contagemPorEspecie([e("bovino"), e("bovino"), e("ovino"), e("equino")]), { todos: 4, bovino: 2, ovino: 1, equino: 1 });
  assert.deepEqual(contagemPorEspecie([]), { todos: 0, bovino: 0, ovino: 0, equino: 0 });
});

test("coluna GMD: + verde, − âmbar, zero sem sinal e — sem dado", async () => {
  const { textoGmd } = await import("../lib/animais.ts");
  assert.deepEqual(textoGmd(0.85), { texto: "+0,850 kg/dia", sinal: "positivo" });
  assert.deepEqual(textoGmd(-0.12), { texto: "−0,120 kg/dia", sinal: "negativo" });
  assert.deepEqual(textoGmd(0), { texto: "0,000 kg/dia", sinal: null });
  assert.deepEqual(textoGmd(-0.0001), { texto: "0,000 kg/dia", sinal: null });
  assert.deepEqual(textoGmd(null), { texto: "—", sinal: null });
});
