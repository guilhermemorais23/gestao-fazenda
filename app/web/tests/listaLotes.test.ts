import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abasDoLote,
  abasLotes,
  acoesDaFichaLote,
  acoesDoLote,
  codigosTexto,
  custoPorCabeca,
  diasDesde,
  filtrarLotes,
  hrefLoteAba,
  hrefLotes,
  lerAbaLote,
  lerFiltrosLotes,
  resumoLotes,
  textoMovimentacao,
  tomObjetivo,
} from "../lib/listaLotes.ts";
import type { LoteDaListaCompleta, MovimentacaoDoLote } from "../lib/tipos.ts";

const OBJ = ["cria", "recria", "engorda", "confinamento", "reproducao", "outro"];

function lote(p: Partial<LoteDaListaCompleta>): LoteDaListaCompleta {
  return {
    id: 1, nome: "Recria bovinos", especie: "bovino", objetivo: "recria", objetivoRotulo: "Recria", dataFormacao: "2026-01-10",
    localId: 1, localNome: "Pasto 1", responsavel: "João", observacoes: null, status: "ativo", animais: 10, pesoMedioKg: 300,
    animaisPesados: 10, gmdMedioKgDia: 0.8, animaisComGmd: 10, custoTotalCentavos: 100000, ...p,
  };
}

const LISTA = [
  lote({ id: 1 }),
  lote({ id: 2, nome: "Confinamento", objetivo: "confinamento", localNome: "Confinamento", animais: 5, pesoMedioKg: 450, animaisPesados: 4, gmdMedioKgDia: 1.4, animaisComGmd: 4 }),
  lote({ id: 3, nome: "Ovinos", especie: "ovino", objetivo: "cria", localNome: "Piquete", responsavel: "Pedro", animais: 20, pesoMedioKg: 40, animaisPesados: 20, gmdMedioKgDia: null, animaisComGmd: 0 }),
  lote({ id: 4, nome: "Antigo", status: "encerrado", animais: 0, pesoMedioKg: null, animaisPesados: 0, gmdMedioKgDia: null, animaisComGmd: 0 }),
];

test("lerFiltrosLotes: só valores conhecidos; busca aparada e limitada", () => {
  assert.deepEqual(lerFiltrosLotes({ esp: "ovino", status: "encerrado", obj: "cria", q: "  pasto " }, OBJ), { esp: "ovino", status: "encerrado", obj: "cria", q: "pasto" });
  assert.deepEqual(lerFiltrosLotes({ esp: "gato", status: "x", obj: "<b>", q: undefined }, OBJ), { esp: null, status: null, obj: null, q: "" });
  assert.equal(lerFiltrosLotes({ q: "a".repeat(200) }, OBJ).q.length, 60);
  assert.equal(lerFiltrosLotes({ esp: ["bovino", "ovino"] }, OBJ).esp, "bovino");
});

test("hrefLotes: só os filtros ligados, codificados", () => {
  assert.equal(hrefLotes({ esp: null, status: null, obj: null, q: "" }), "/lotes");
  assert.equal(hrefLotes({ esp: "bovino", status: "ativo", obj: null, q: "São & Cia" }), "/lotes?esp=bovino&status=ativo&q=S%C3%A3o+%26+Cia");
});

test("filtrarLotes e abas: busca sem acento em nome, local e responsável; abas contam com os outros filtros", () => {
  const f = { esp: null, status: null, obj: null, q: "" };
  assert.deepEqual(filtrarLotes(LISTA, { ...f, q: "PEDRO" }).map((l) => l.id), [3]);
  assert.deepEqual(filtrarLotes(LISTA, { ...f, q: "confinamento" }).map((l) => l.id), [2]);
  assert.deepEqual(filtrarLotes(LISTA, { ...f, status: "ativo", esp: "bovino" }).map((l) => l.id), [1, 2]);
  assert.deepEqual(filtrarLotes(LISTA, { ...f, obj: "recria" }).map((l) => l.id), [1, 4]);
  assert.deepEqual(
    abasLotes(LISTA, { ...f, status: "ativo", esp: "ovino" }).map((a) => [a.valor, a.n]),
    [["", 3], ["bovino", 2], ["ovino", 1]],
    "sem Equinos (nenhum lote) e a contagem ignora a espécie escolhida",
  );
});

test("resumoLotes: só ativos; peso e GMD ponderados pelos animais", () => {
  const r = resumoLotes(LISTA);
  assert.equal(r.ativos, 3);
  assert.equal(r.animais, 35);
  assert.equal(r.pesados, 34);
  assert.equal(r.pesoMedioKg, Math.round(((300 * 10 + 450 * 4 + 40 * 20) / 34) * 10) / 10);
  assert.equal(r.comGmd, 14);
  assert.equal(r.gmdMedioKgDia, Math.round(((0.8 * 10 + 1.4 * 4) / 14) * 1000) / 1000);
  assert.deepEqual(resumoLotes([]), { ativos: 0, animais: 0, pesoMedioKg: null, pesados: 0, gmdMedioKgDia: null, comGmd: 0 });
});

test("tomObjetivo: tom fixo; desconhecido em ardósia", () => {
  assert.equal(tomObjetivo("engorda"), "laranja");
  assert.equal(tomObjetivo("constructor"), "ardosia");
});

test("abas da ficha: Custos só para o administrador; ?aba inválida ou proibida = Resumo", () => {
  assert.ok(abasDoLote("administrador").some((a) => a.chave === "custos"));
  assert.ok(!abasDoLote("campo").some((a) => a.chave === "custos"));
  assert.equal(lerAbaLote("custos", "campo"), "resumo");
  assert.equal(lerAbaLote("custos", "administrador"), "custos");
  assert.equal(lerAbaLote("xyz", "administrador"), "resumo");
  assert.equal(lerAbaLote(["animais"], "campo"), "animais");
  assert.equal(hrefLoteAba(3, "resumo"), "/lotes/3");
  assert.equal(hrefLoteAba(3, "animais"), "/lotes/3?aba=animais");
});

test("acoesDoLote: lote vazio ou encerrado não pesa nem transfere; Editar só o administrador", () => {
  assert.deepEqual(acoesDoLote({ id: 2, status: "ativo", animais: 5 }, "administrador").map((a) => a.chave), ["ficha", "pesar", "transferir", "manejo", "consumo", "editar"]);
  assert.deepEqual(acoesDoLote({ id: 2, status: "ativo", animais: 5 }, "campo").map((a) => a.chave), ["ficha", "pesar", "transferir", "manejo", "consumo"]);
  assert.deepEqual(acoesDoLote({ id: 2, status: "ativo", animais: 0 }, "campo").map((a) => a.chave), ["ficha", "consumo"]);
  assert.deepEqual(acoesDoLote({ id: 4, status: "encerrado", animais: 0 }, "administrador").map((a) => a.chave), ["ficha", "editar"]);
  const pesar = acoesDoLote({ id: 2, status: "ativo", animais: 5 }, "campo").find((a) => a.chave === "pesar");
  assert.equal(pesar?.href, "/lotes/2/pesar");
  assert.equal(acoesDoLote({ id: 2, status: "ativo", animais: 5 }, "campo")[2].href, "/lotes/2?aba=animais");
});

test("acoesDaFichaLote: transferir leva todos os animais (com o lote para voltar); sem ficha e editar", () => {
  const a = acoesDaFichaLote({ id: 2, status: "ativo", animais: 2 }, ["BOI-001", "BOI-002"], "administrador");
  assert.deepEqual(a.map((x) => x.chave), ["pesar", "transferir", "manejo", "consumo", "fornecimentos"]);
  assert.equal(a[1].href, "/animais/transferir?animais=BOI-001,BOI-002&lote=2");
  assert.equal(a.at(-1)?.href, "/manejo/alimentacao?lote=2");
  assert.deepEqual(acoesDaFichaLote({ id: 4, status: "encerrado", animais: 0 }, [], "campo").map((x) => x.chave), ["fornecimentos"]);
});

test("custoPorCabeca e diasDesde", () => {
  assert.equal(custoPorCabeca(100001, 3), 33334);
  assert.equal(custoPorCabeca(null, 3), null);
  assert.equal(custoPorCabeca(5000, 0), null);
  assert.equal(diasDesde("2026-12-01", "2026-12-01"), "hoje");
  assert.equal(diasDesde("2026-11-30", "2026-12-01"), "ontem");
  assert.equal(diasDesde("2026-11-21", "2026-12-01"), "há 10 dias");
});

test("textoMovimentacao e codigosTexto", () => {
  const base: MovimentacaoDoLote = { tipo: "chegada", data: "2026-11-01", animais: 2, codigos: ["BOI-001", "BOI-002"], maisCodigos: 0, origem: { loteId: 1, loteNome: "Recria", localId: 1, localNome: "Pasto 1" }, destino: { loteId: 2, loteNome: "Conf", localId: 4, localNome: "Confinamento" }, motivo: null, usuario: "demo" };
  assert.deepEqual(textoMovimentacao(base), { titulo: "Chegaram ao lote", detalhe: "2 animais vindos de Recria (Pasto 1)" });
  assert.equal(textoMovimentacao({ ...base, tipo: "partida" }).detalhe, "2 animais para Conf (Confinamento)");
  assert.equal(textoMovimentacao({ ...base, tipo: "local" }).detalhe, "2 animais: Pasto 1 → Confinamento");
  assert.equal(textoMovimentacao({ ...base, tipo: "chegada", origem: { loteId: null, loteNome: null, localId: null, localNome: null } }).detalhe, "2 animais vindos de sem lote (sem local)");
  assert.equal(textoMovimentacao({ ...base, tipo: "entrada", entradaTipo: "compra", animais: 1 }).titulo, "Entrada na fazenda: Compra");
  assert.deepEqual(textoMovimentacao({ ...base, tipo: "saida", statusSaida: "vendido", animais: 1 }), { titulo: "Saída do rebanho: Venda", detalhe: "1 animal" });
  assert.equal(codigosTexto({ codigos: ["A", "B"], maisCodigos: 3 }), "A, B e mais 3");
});
