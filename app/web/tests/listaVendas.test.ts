import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITE_BUSCA_VENDAS, abasVendas, animaisDaVenda, casaBuscaVenda, filtrarVendas, hrefVendas, lerFiltrosVendas, resumoVendas } from "../lib/listaVendas.ts";
import type { Venda } from "../lib/tipos.ts";

function venda(p: Partial<Venda>): Venda {
  return {
    id: 1, data: "2026-11-20", comprador: "Frigorífico São João", documento: "NF 123", responsavel: null, observacoes: null,
    modoPreco: "kg", modoPrecoRotulo: "Por kg", precoUnitarioCentavos: 1500, valorTotalCentavos: 600000, despesasCentavos: 10000,
    despesasDescricao: null, liquidoCentavos: 590000, recebimento: "recebido", quantidade: 1, pesoTotalKg: 400,
    animais: [{ codigo: "BOI-001", nome: "Trovão", especie: "bovino", loteNome: null, pesoKg: 400, valorCentavos: 600000, despesasCentavos: 10000 }],
    receitaLancamentoId: 1, despesaLancamentoId: 2, usuario: "admin", registradoEm: "2026-11-20T10:00:00Z", ...p,
  };
}

const LISTA = [
  venda({ id: 1 }),
  venda({ id: 2, comprador: "Agropecuária Boa Vista", documento: null, recebimento: "pendente", quantidade: 2, valorTotalCentavos: 300000, despesasCentavos: 0,
    animais: [{ codigo: "OV-010", nome: null, especie: "ovino", loteNome: null, pesoKg: null, valorCentavos: 150000, despesasCentavos: 0 }, { codigo: "OV-011", nome: null, especie: "ovino", loteNome: null, pesoKg: null, valorCentavos: 150000, despesasCentavos: 0 }] }),
  venda({ id: 3, comprador: "José Pereira", recebimento: "pendente", valorTotalCentavos: 100000, despesasCentavos: 5000, animais: [{ codigo: "EQ-003", nome: "Estrela", especie: "equino", loteNome: null, pesoKg: null, valorCentavos: 100000, despesasCentavos: 5000 }] }),
];

test("lerFiltrosVendas aceita só a lista fechada e corta a busca", () => {
  assert.deepEqual(lerFiltrosVendas({ rec: "pendente", q: "  boi " }), { rec: "pendente", q: "boi" });
  assert.deepEqual(lerFiltrosVendas({ rec: "qualquer" }), { rec: null, q: "" });
  assert.deepEqual(lerFiltrosVendas({ rec: ["recebido", "pendente"] }), { rec: "recebido", q: "" });
  assert.equal(lerFiltrosVendas({ q: "x".repeat(200) }).q.length, LIMITE_BUSCA_VENDAS);
});

test("hrefVendas monta a URL sem página", () => {
  assert.equal(hrefVendas({ rec: null, q: "" }), "/vendas");
  assert.equal(hrefVendas({ rec: "pendente", q: "são joão" }), "/vendas?rec=pendente&q=s%C3%A3o+jo%C3%A3o");
});

test("busca por comprador, documento, código e nome do animal, sem acento", () => {
  assert.equal(casaBuscaVenda(LISTA[0], "sao joao"), true);
  assert.equal(casaBuscaVenda(LISTA[0], "nf 1"), true);
  assert.equal(casaBuscaVenda(LISTA[0], "trovao"), true);
  assert.equal(casaBuscaVenda(LISTA[1], "ov-011"), true);
  assert.equal(casaBuscaVenda(LISTA[1], "nf"), false);
  assert.equal(casaBuscaVenda(LISTA[2], ""), true);
});

test("filtrarVendas junta recebimento e busca", () => {
  assert.deepEqual(filtrarVendas(LISTA, { rec: "pendente", q: "" }).map((v) => v.id), [2, 3]);
  assert.deepEqual(filtrarVendas(LISTA, { rec: "pendente", q: "estrela" }).map((v) => v.id), [3]);
  assert.deepEqual(filtrarVendas(LISTA, { rec: "recebido", q: "estrela" }).map((v) => v.id), []);
});

test("abasVendas conta com a busca e ignora a aba ativa", () => {
  assert.deepEqual(abasVendas(LISTA, { rec: "recebido", q: "" }).map((a) => [a.valor, a.n]), [["", 3], ["recebido", 1], ["pendente", 2]]);
  assert.deepEqual(abasVendas(LISTA, { rec: null, q: "boa vista" }).map((a) => a.n), [1, 0, 1]);
});

test("resumoVendas soma como a API", () => {
  assert.deepEqual(resumoVendas(LISTA), { vendas: 3, animais: 4, receitaCentavos: 1000000, despesasCentavos: 15000, aReceberCentavos: 400000, vendasAReceber: 2 });
  assert.deepEqual(resumoVendas([]), { vendas: 0, animais: 0, receitaCentavos: 0, despesasCentavos: 0, aReceberCentavos: 0, vendasAReceber: 0 });
});

test("animaisDaVenda", () => {
  assert.equal(animaisDaVenda(LISTA[0]), "BOI-001");
  assert.equal(animaisDaVenda(LISTA[1]), "2 animais");
});
