import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_BUSCA_COMPRAS,
  abasCompras,
  casaBuscaCompra,
  filtrarCompras,
  hrefCompras,
  lerFiltrosCompras,
  ordenarFornecedores,
  resumoFornecedores,
} from "../lib/listaCompras.ts";
import type { Compra } from "../lib/tipos.ts";

function compra(p: Partial<Compra>): Compra {
  return {
    tipo: "estoque", id: "e-1", data: "2026-11-20", descricao: "Ração engorda 40 kg", fornecedor: "Agro Sul", fornecedorId: 1, documento: "NF 77",
    valorCentavos: 100000, lancamentoId: 5, status: "pago", statusRotulo: "Pago", href: "/estoque/produtos/1", ...p,
  };
}

const LISTA = [
  compra({}),
  compra({ tipo: "animais", id: "a-1", descricao: "10 bezerros nelore", fornecedor: "Fazenda São Bento", fornecedorId: null, documento: null }),
  compra({ id: "e-2", descricao: "Sal mineral", fornecedor: null, fornecedorId: null, documento: "NF 90" }),
];

test("lerFiltrosCompras: período da lista fechada (padrão 90), tipo e busca", () => {
  assert.deepEqual(lerFiltrosCompras({}), { periodo: 90, tipo: null, q: "" });
  assert.deepEqual(lerFiltrosCompras({ periodo: "todos", tipo: "animais", q: " boi " }), { periodo: "todos", tipo: "animais", q: "boi" });
  assert.deepEqual(lerFiltrosCompras({ periodo: "7", tipo: "receita" }), { periodo: 90, tipo: null, q: "" });
  assert.equal(lerFiltrosCompras({ periodo: "30" }).periodo, 30);
  assert.equal(lerFiltrosCompras({ q: "y".repeat(500) }).q.length, LIMITE_BUSCA_COMPRAS);
});

test("hrefCompras deixa o período padrão fora da URL", () => {
  assert.equal(hrefCompras({ periodo: 90, tipo: null, q: "" }), "/compras");
  assert.equal(hrefCompras({ periodo: 365, tipo: "estoque", q: "sal" }), "/compras?periodo=365&tipo=estoque&q=sal");
});

test("busca por descrição, fornecedor e documento, sem acento", () => {
  assert.equal(casaBuscaCompra(LISTA[0], "racao"), true);
  assert.equal(casaBuscaCompra(LISTA[1], "sao bento"), true);
  assert.equal(casaBuscaCompra(LISTA[2], "nf 90"), true);
  assert.equal(casaBuscaCompra(LISTA[2], "agro"), false);
});

test("filtrarCompras e abasCompras", () => {
  assert.deepEqual(filtrarCompras(LISTA, { tipo: "estoque", q: "" }).map((c) => c.id), ["e-1", "e-2"]);
  assert.deepEqual(filtrarCompras(LISTA, { tipo: "estoque", q: "sal" }).map((c) => c.id), ["e-2"]);
  assert.deepEqual(abasCompras(LISTA, { tipo: "animais", q: "" }).map((a) => [a.valor, a.n]), [["", 3], ["animais", 1], ["estoque", 2]]);
  assert.deepEqual(abasCompras(LISTA, { tipo: null, q: "nf" }).map((a) => a.n), [2, 0, 2]);
});

test("fornecedores: resumo e ordem (ativos, valor, nome)", () => {
  const f = [
    { nome: "Beta", status: "ativo" as const, compras: 0, comprasCentavos: 0 },
    { nome: "Alfa", status: "inativo" as const, compras: 3, comprasCentavos: 900 },
    { nome: "Gama", status: "ativo" as const, compras: 2, comprasCentavos: 500 },
    { nome: "Ágata", status: "ativo" as const, compras: 0, comprasCentavos: 0 },
  ];
  assert.deepEqual(resumoFornecedores(f), { total: 4, ativos: 3, comCompra: 2 });
  assert.deepEqual(ordenarFornecedores(f).map((x) => x.nome), ["Gama", "Ágata", "Beta", "Alfa"]);
  assert.equal(f[0].nome, "Beta");
});
