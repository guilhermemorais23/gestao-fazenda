import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FILTROS_ESTOQUE_PADRAO,
  abasEstoque,
  acoesDoProduto,
  csvEstoque,
  dicaCobertura,
  filtrarEstoque,
  hrefEstoque,
  iconeProduto,
  lerFiltrosEstoque,
  nomeArquivoCsvEstoque,
  resumoEstoque,
  situacaoProduto,
  textoCobertura,
  tomCobertura,
} from "../lib/listaEstoque.ts";
import type { ProdutoDaListaEstoque } from "../lib/tipos.ts";

const p = (id: number, extra: Partial<ProdutoDaListaEstoque> = {}): ProdutoDaListaEstoque => ({
  id,
  nome: `Produto ${id}`,
  categoria: "racao",
  categoriaRotulo: "Ração",
  unidade: "kg",
  estoqueMinimo: 100,
  saldo: 500,
  valorEstimadoCentavos: 100000,
  custoMedioCentavos: 200,
  abaixoMinimo: false,
  status: "ativo",
  observacoes: null,
  movimentacoes: 3,
  ultimaMovimentacao: "2026-11-20",
  consumoMedioDia: 10,
  coberturaDias: 50,
  ...extra,
});

test("situação: crítico (metade do mínimo ou até 7 dias), atenção (abaixo do mínimo ou até 15 dias), normal e inativo", () => {
  assert.equal(situacaoProduto(p(1)), "normal");
  assert.equal(situacaoProduto(p(1, { status: "inativo", abaixoMinimo: false })), "inativo");
  assert.equal(situacaoProduto(p(1, { saldo: 80, abaixoMinimo: true, coberturaDias: 30 })), "atencao");
  assert.equal(situacaoProduto(p(1, { saldo: 50, abaixoMinimo: true, coberturaDias: 30 })), "critico");
  assert.equal(situacaoProduto(p(1, { coberturaDias: 15 })), "atencao");
  assert.equal(situacaoProduto(p(1, { coberturaDias: 7 })), "critico");
  assert.equal(situacaoProduto(p(1, { coberturaDias: null })), "normal");
  // Sem consumo e sem mínimo: nada a temer, mesmo com saldo zero.
  assert.equal(situacaoProduto(p(1, { saldo: 0, estoqueMinimo: 0, coberturaDias: null })), "normal");
});

test("cobertura: cor, texto e dica", () => {
  assert.equal(tomCobertura(null), null);
  assert.equal(tomCobertura(0), "vermelho");
  assert.equal(tomCobertura(7), "vermelho");
  assert.equal(tomCobertura(8), "laranja");
  assert.equal(tomCobertura(15), "laranja");
  assert.equal(tomCobertura(16), "verde");
  assert.equal(textoCobertura(null), "—");
  assert.equal(textoCobertura(1), "1 dia");
  assert.equal(textoCobertura(1200), "1.200 dias");
  assert.match(dicaCobertura(p(1, { consumoMedioDia: 88.3 })), /88,3 kg por dia nos últimos 30 dias/);
  assert.match(dicaCobertura(p(1, { consumoMedioDia: null })), /Sem consumo/);
  assert.match(dicaCobertura(p(1, { status: "inativo" })), /inativo/);
});

test("ícone pela categoria", () => {
  assert.equal(iconeProduto("racao"), "saco");
  assert.equal(iconeProduto("medicamento_vacina"), "frasco");
  assert.equal(iconeProduto("outro"), "caixa");
  assert.equal(iconeProduto("Ferramentas"), "caixa");
});

test("filtros da URL: categoria só se existir, busca curta, situação e por página", () => {
  const cats = ["racao", "Ferramentas"];
  assert.deepEqual(lerFiltrosEstoque({}, cats), FILTROS_ESTOQUE_PADRAO);
  assert.deepEqual(lerFiltrosEstoque({ cat: "Ferramentas", q: "  sal   grosso ", sit: "critico", por: "5" }, cats), {
    cat: "Ferramentas",
    q: "sal grosso",
    sit: "critico",
    por: 5,
  });
  assert.deepEqual(lerFiltrosEstoque({ cat: "inventada", sit: "x", por: "7" }, cats), FILTROS_ESTOQUE_PADRAO);
  assert.equal(lerFiltrosEstoque({ q: "a".repeat(200) }, cats).q.length, 60);
  assert.equal(lerFiltrosEstoque({ cat: ["racao", "x"] }, cats).cat, "racao");
});

test("href da lista: só o que não é padrão, codificado", () => {
  assert.equal(hrefEstoque(FILTROS_ESTOQUE_PADRAO), "/estoque");
  assert.equal(hrefEstoque({ cat: "Peças & ferramentas", q: "sal", sit: "abaixo", por: 20 }), "/estoque?cat=Pe%C3%A7as+%26+ferramentas&q=sal&sit=abaixo&por=20");
});

test("filtrar: categoria, busca sem acento e situação", () => {
  const itens = [
    p(1, { nome: "Ração de confinamento" }),
    p(2, { nome: "Sal mineral", categoria: "sal_mineral", categoriaRotulo: "Sal mineral", saldo: 40, abaixoMinimo: true }),
    p(3, { nome: "Vacina aftosa", categoria: "medicamento_vacina", categoriaRotulo: "Medicamento/vacina", saldo: 80, abaixoMinimo: true }),
  ];
  const f = FILTROS_ESTOQUE_PADRAO;
  assert.deepEqual(filtrarEstoque(itens, { ...f, q: "RACAO" }).map((x) => x.id), [1]);
  assert.deepEqual(filtrarEstoque(itens, { ...f, q: "medicamento" }).map((x) => x.id), [3]);
  assert.deepEqual(filtrarEstoque(itens, { ...f, cat: "sal_mineral" }).map((x) => x.id), [2]);
  assert.deepEqual(filtrarEstoque(itens, { ...f, sit: "abaixo" }).map((x) => x.id), [2, 3]);
  assert.deepEqual(filtrarEstoque(itens, { ...f, sit: "critico" }).map((x) => x.id), [2]);
});

test("abas: Todos, as fixas na ordem do cadastro e as extras em ordem alfabética, com contagem", () => {
  const itens = [
    p(1, { categoria: "Ferramentas", categoriaRotulo: "Ferramentas" }),
    p(2, { categoria: "suplemento", categoriaRotulo: "Suplemento" }),
    p(3),
    p(4, { categoria: "Arames", categoriaRotulo: "Arames", nome: "Arame liso" }),
    p(5),
  ];
  assert.deepEqual(abasEstoque(itens, FILTROS_ESTOQUE_PADRAO), [
    { valor: "", rotulo: "Todos os itens", n: 5 },
    { valor: "racao", rotulo: "Ração", n: 2 },
    { valor: "suplemento", rotulo: "Suplemento", n: 1 },
    { valor: "Arames", rotulo: "Arames", n: 1 },
    { valor: "Ferramentas", rotulo: "Ferramentas", n: 1 },
  ]);
  // A busca muda as contagens, não as abas (a aba escolhida não zera as outras).
  const comBusca = abasEstoque(itens, { ...FILTROS_ESTOQUE_PADRAO, cat: "racao", q: "arame" });
  assert.deepEqual(comBusca.map((a) => a.n), [1, 0, 0, 1, 0]);
});

test("resumo: ativos, críticos e abaixo do mínimo; valor como veio", () => {
  const itens = [p(1), p(2, { saldo: 40, abaixoMinimo: true }), p(3, { saldo: 80, abaixoMinimo: true }), p(4, { status: "inativo" })];
  assert.deepEqual(resumoEstoque(itens, 123), { emEstoque: 3, criticos: 1, abaixoMinimo: 2, valorCentavos: 123 });
  assert.equal(resumoEstoque(itens, null).valorCentavos, null);
});

test("ações: Campo vê ficha e consumo; admin também entrada e editar; inativo sem consumo nem entrada", () => {
  assert.deepEqual(acoesDoProduto(p(3), "campo").map((a) => a.chave), ["ficha", "consumo"]);
  assert.deepEqual(acoesDoProduto(p(3), "administrador"), [
    { chave: "ficha", rotulo: "Ver ficha e histórico", href: "/estoque/produtos/3" },
    { chave: "consumo", rotulo: "Registrar saída (consumo)", href: "/estoque/consumo?produto=3" },
    { chave: "entrada", rotulo: "Registrar entrada (compra)", href: "/estoque/entrada?produto=3" },
    { chave: "editar", rotulo: "Editar produto", href: "/estoque/produtos/3/editar" },
  ]);
  assert.deepEqual(acoesDoProduto(p(3, { status: "inativo" }), "administrador").map((a) => a.chave), ["ficha", "editar"]);
  assert.deepEqual(acoesDoProduto(p(3, { status: "inativo" }), "campo").map((a) => a.chave), ["ficha"]);
});

test("CSV: BOM, ';', vírgula decimal, R$ só com valores, fórmula neutralizada", () => {
  const itens = [p(1, { nome: "=Ração; especial", saldo: 12.5, custoMedioCentavos: 185, valorEstimadoCentavos: 231250 })];
  const admin = csvEstoque(itens, true).split("\r\n");
  assert.equal(admin[0], "﻿Produto;Categoria;Unidade;Estoque atual;Estoque mínimo;Consumo médio por dia;Cobertura (dias);Valor unitário (R$);Valor total (R$);Situação");
  assert.equal(admin[1], `"'=Ração; especial";Ração;kg;12,5;100;10;50;1,85;2312,5;Normal`);
  const campo = csvEstoque([p(1, { custoMedioCentavos: null, valorEstimadoCentavos: null as unknown as number })], false);
  assert.doesNotMatch(campo, /R\$/);
  assert.equal(campo.split("\r\n")[1], "Produto 1;Ração;kg;500;100;10;50;Normal");
  assert.equal(nomeArquivoCsvEstoque("2026-11-30"), "estoque-2026-11-30.csv");
});
