// Parte 7: filtros, corpos dos formulários, prévia da venda e barras do financeiro.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  camposDaApiFinanceiro,
  centavosParaCampo,
  corpoDaVenda,
  corpoDoFornecedor,
  corpoDoLancamento,
  hrefNovaVenda,
  larguras,
  lerCodigosVenda,
  lerFiltrosFinanceiro,
  previaVenda,
  queryApiFinanceiro,
  queryFinanceiro,
  rotuloStatus,
  textoPreviaVenda,
  valorComSinal,
  valoresIniciaisFornecedor,
  valoresIniciaisLancamento,
} from "../lib/financeiro.ts";
import type { ValoresVenda } from "../lib/financeiro.ts";

const VENDA: ValoresVenda = {
  animais: ["BOI-001", "BOI-002"],
  pesos: { "BOI-001": "500", "BOI-002": "520,5" },
  data: "2026-12-01",
  comprador: "Frigorífico (fictício)",
  modoPreco: "kg",
  preco: "11,80",
  despesas: "",
  despesasDescricao: "",
  recebimento: "pendente",
  formaPagamento: "",
  documento: "",
  responsavel: "",
  observacoes: "",
};

test("filtros do financeiro: período padrão, valores fora da lista caem no padrão", () => {
  const f = lerFiltrosFinanceiro({ periodo: "90", tipo: "receita", status: "em_aberto" });
  assert.equal(f.periodo, 90);
  assert.equal(f.tipo, "receita");
  assert.equal(lerFiltrosFinanceiro({ periodo: "7", tipo: "x" }).periodo, 30);
  assert.equal(lerFiltrosFinanceiro({ tipo: "x" }).tipo, null);
  assert.equal(lerFiltrosFinanceiro({}, 90).periodo, 90);
  assert.match(queryApiFinanceiro(f), /periodo=90/);
  assert.match(queryFinanceiro(f), /tipo=receita/);
});

test("rótulos e valores: pago vira Recebido na receita, sinal no valor, centavos no campo", () => {
  assert.equal(rotuloStatus({ status: "pago", tipo: "receita" }), "Recebido");
  assert.equal(rotuloStatus({ status: "pago", tipo: "despesa" }), "Pago");
  assert.equal(rotuloStatus({ status: "cancelado", tipo: "despesa" }), "Cancelado");
  assert.match(valorComSinal("despesa", 1050), /^−R\$/);
  assert.match(valorComSinal("receita", 1050), /^\+R\$/);
  assert.equal(centavosParaCampo(125005), "1250,05");
  assert.equal(centavosParaCampo(null), "");
});

test("lançamento: valor brasileiro vira centavos; automático só manda status, pagamento e observação", () => {
  const v = { ...valoresIniciaisLancamento(null, "2026-12-02"), categoria: "Combustível", descricao: "Diesel", valor: "1.250,50" };
  assert.equal(v.tipo, "despesa");
  assert.equal(v.dataCompetencia, "2026-12-02");
  const { corpo, erros } = corpoDoLancamento(v);
  assert.deepEqual({ ...erros }, {});
  assert.equal(corpo.valorCentavos, 125050);
  assert.equal(corpo.loteId, null);
  const lote = corpoDoLancamento({ ...v, vinculo: "lote", loteId: "3" }).corpo;
  assert.equal(lote.loteId, 3);
  assert.ok("valor" in corpoDoLancamento({ ...v, valor: "abc" }).erros);
  const auto = corpoDoLancamento({ ...v, status: "pendente", dataPagamento: "2026-12-01" }, true).corpo;
  assert.deepEqual(Object.keys(auto).sort(), ["dataPagamento", "formaPagamento", "observacao", "status"]);
  assert.equal(auto.dataPagamento, null, "data de pagamento só vai quando está pago");
  assert.deepEqual({ ...camposDaApiFinanceiro({ valorCentavos: "x", data: "y" }) }, { valor: "x", data: "y" });
});

test("venda: prévia por kg, por cabeça e total com rateio exato", () => {
  const kg = previaVenda(VENDA);
  assert.ok(kg && !("erro" in kg));
  assert.deepEqual(kg.partes, [590_000, 614_190]);
  assert.equal(kg.totalCentavos, 1_204_190);
  assert.equal(kg.pesoTotalKg, 1020.5);
  const total = previaVenda({ ...VENDA, modoPreco: "total", preco: "100,01" });
  assert.ok(total && !("erro" in total));
  assert.deepEqual(total.partes, [5001, 5000]);
  const cabeca = previaVenda({ ...VENDA, modoPreco: "cabeca", preco: "5000", despesas: "300" });
  assert.ok(cabeca && !("erro" in cabeca));
  assert.equal(cabeca.totalCentavos, 1_000_000);
  assert.equal(cabeca.liquidoCentavos, 970_000);
  assert.match(textoPreviaVenda(cabeca, 2), /2 animais: receita de R\$\s?10\.000,00 − despesas/);
  assert.equal(previaVenda({ ...VENDA, pesos: {} }), null, "por kg precisa do peso");
  assert.ok("erro" in (previaVenda({ ...VENDA, pesos: { "BOI-001": "x" } }) ?? {}));
  assert.equal(previaVenda({ ...VENDA, animais: [] }), null);
});

test("venda: corpo com pesos em número e códigos da URL limpos", () => {
  const { corpo } = corpoDaVenda(VENDA);
  assert.deepEqual(corpo.pesos, { "BOI-001": 500, "BOI-002": 520.5 });
  assert.equal(corpo.precoCentavos, 1180);
  assert.equal(corpo.despesasCentavos, 0);
  assert.deepEqual(lerCodigosVenda("boi-001, BOI-001,xx,OVI-0002"), ["BOI-001", "OVI-0002"]);
  assert.equal(hrefNovaVenda(["BOI-001"]), "/vendas/nova?animais=BOI-001");
  assert.equal(hrefNovaVenda(), "/vendas/nova");
});

test("fornecedor: status só vai na edição; barras proporcionais à maior", () => {
  const v = { ...valoresIniciaisFornecedor(null), nome: "Posto (fictício)", categoria: "combustivel" };
  assert.equal("status" in corpoDoFornecedor(v, "criar"), false);
  assert.equal(corpoDoFornecedor(v, "editar").status, "ativo");
  assert.equal(corpoDoFornecedor(v, "criar").email, null);
  assert.deepEqual(larguras([50, 100, 0]), [50, 100, 0]);
  assert.deepEqual(larguras([0, 0]), [0, 0]);
});
