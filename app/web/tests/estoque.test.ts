import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CAMPOS_FORM_CONSUMO,
  CAMPOS_FORM_ENTRADA_ESTOQUE,
  avisoEstoqueSalvo,
  camposDaApiEstoque,
  corpoDaEntradaEstoque,
  corpoDoConsumo,
  corpoDoProduto,
  custoPorUnidade,
  hrefConsumo,
  hrefEntradaEstoque,
  hrefProduto,
  lerIdDaUrl,
  multDiv,
  previaConsumo,
  previaEntrada,
  qtd,
  quantidadeBR,
  rotuloCategoriaProduto,
  saldoInsuficiente,
  textoPreviaConsumo,
  textoPreviaEntrada,
  valorAuditoriaProduto,
  valoresIniciaisProduto,
} from "../lib/estoque.ts";
import type { ValoresConsumo, ValoresEntradaEstoque, ValoresProduto } from "../lib/estoque.ts";

/** Os erros vêm em objeto sem protótipo: para comparar, vira objeto comum. */
const plano = (r: { corpo: Record<string, unknown>; erros: Record<string, string> }) => ({ corpo: r.corpo, erros: { ...r.erros } });

test("quantidadeBR: vírgula decimal, milhar com ponto e uma casa", () => {
  assert.deepEqual(quantidadeBR("412,5", false), { valor: 412.5, decimos: 4125 });
  assert.deepEqual(quantidadeBR(" 1.234,5 ", false), { valor: 1234.5, decimos: 12345 });
  assert.deepEqual(quantidadeBR("1.500", false), { valor: 1500, decimos: 15000 });
  assert.deepEqual(quantidadeBR("412.5", false), { valor: 412.5, decimos: 4125 });
  assert.deepEqual(quantidadeBR("200", false), { valor: 200, decimos: 2000 });
  assert.equal(quantidadeBR("", false), null);
  assert.equal(quantidadeBR("   ", false), null);
});

test("quantidadeBR: recusa texto, mais de uma casa, zero, negativo e acima do limite", () => {
  assert.ok("erro" in (quantidadeBR("abc", false) as object));
  assert.match((quantidadeBR("412,55", false) as { erro: string }).erro, /1 casa/);
  assert.match((quantidadeBR("0", false) as { erro: string }).erro, /maior que 0/);
  assert.ok("erro" in (quantidadeBR("-3", false) as object));
  assert.match((quantidadeBR("1.000.001", false) as { erro: string }).erro, /no máximo/);
  assert.deepEqual(quantidadeBR("1.000.000", false), { valor: 1_000_000, decimos: 10_000_000 });
});

test("quantidadeBR: unidade é inteira; zero só quando permitido (estoque mínimo)", () => {
  assert.match((quantidadeBR("3,5", true) as { erro: string }).erro, /inteiro/);
  assert.deepEqual(quantidadeBR("3", true), { valor: 3, decimos: 30 });
  assert.deepEqual(quantidadeBR("3,0", true), { valor: 3, decimos: 30 });
  assert.deepEqual(quantidadeBR("0", false, { zeroPode: true }), { valor: 0, decimos: 0 });
});

test("qtd e custoPorUnidade: plural das unidades e preço por unidade", () => {
  assert.equal(qtd(150, "kg"), "150 kg");
  assert.equal(qtd(1234.5, "kg"), "1.234,5 kg");
  assert.equal(qtd(1, "unidade"), "1 unidade");
  assert.equal(qtd(3, "unidade"), "3 unidades");
  assert.equal(qtd(12.5, "litro"), "12,5 litros");
  assert.equal(qtd(1, "litro"), "1 litro");
  assert.equal(custoPorUnidade(185, "kg"), "R$ 1,85/kg");
  assert.equal(custoPorUnidade(1200, "litro"), "R$ 12,00/litro");
  assert.equal(custoPorUnidade(null, "kg"), "—");
});

test("multDiv: meio centavo para cima, sem ponto flutuante (igual à API)", () => {
  assert.equal(multDiv(185, 4125, 10), 76313); // 763,125 -> 763,13
  assert.equal(multDiv(100, 1, 3), 33);
  assert.equal(multDiv(200, 1, 3), 67);
  assert.equal(multDiv(100_000_000_000, 10_000_000, 10), 100_000_000_000_000_000);
});

test("previaEntrada: do unitário sai o total; do total sai o unitário", () => {
  assert.deepEqual(previaEntrada("unitario", 185, 4125), { totalCentavos: 76313, unitarioCentavos: 185 });
  assert.deepEqual(previaEntrada("total", 76313, 4125), { totalCentavos: 76313, unitarioCentavos: 185 });
  assert.deepEqual(previaEntrada("total", 100, 30), { totalCentavos: 100, unitarioCentavos: 33 });
  assert.match((previaEntrada("unitario", 100_000_000_000, 20) as { erro: string }).erro, /limite/);
});

test("textoPreviaEntrada: conta na tela", () => {
  assert.equal(textoPreviaEntrada("unitario", { totalCentavos: 76313, unitarioCentavos: 185 }, 412.5, "kg"), "412,5 kg × R$ 1,85/kg = R$ 763,13.");
  assert.equal(textoPreviaEntrada("total", { totalCentavos: 100, unitarioCentavos: 33 }, 3, "unidade"), "R$ 1,00 por 3 unidades: cerca de R$ 0,33/unidade.");
});

test("previaConsumo: custo estimado pelo custo médio e a parte de cada cabeça", () => {
  assert.deepEqual(previaConsumo(2000, 185, 40), { custoCentavos: 37000, porCabecaCentavos: 925 });
  assert.deepEqual(previaConsumo(2000, 185, 0), { custoCentavos: 37000, porCabecaCentavos: null });
  assert.equal(previaConsumo(2000, null, 40), null);
  assert.equal(
    textoPreviaConsumo({ custoCentavos: 37000, porCabecaCentavos: 925 }, 40),
    "Custo estimado: R$ 370,00 (pelo custo médio de hoje), cerca de R$ 9,25 por cabeça para 40 animais.",
  );
  assert.equal(textoPreviaConsumo({ custoCentavos: 37000, porCabecaCentavos: null }, 0), "Custo estimado: R$ 370,00 (pelo custo médio de hoje).");
});

test("saldoInsuficiente: mesma frase da API quando o consumo passa do saldo", () => {
  assert.equal(saldoInsuficiente(150, 2000, "kg"), "Saldo de 150 kg; consumo de 200 kg.");
  assert.equal(saldoInsuficiente(150, 1500, "kg"), null);
  assert.equal(saldoInsuficiente(150, 1000, "kg"), null);
});

const PRODUTO: ValoresProduto = { nome: " Ração engorda ", categoria: "racao", unidade: "kg", estoqueMinimo: "1.500", observacoes: "", status: "ativo" };

test("corpoDoProduto: criar sem status; mínimo em número; vazio vira 0", () => {
  assert.deepEqual(plano(corpoDoProduto(PRODUTO, "criar")), {
    corpo: { nome: "Ração engorda", categoria: "racao", unidade: "kg", estoqueMinimo: 1500, observacoes: null },
    erros: {},
  });
  assert.equal(corpoDoProduto({ ...PRODUTO, estoqueMinimo: "" }, "criar").corpo.estoqueMinimo, 0);
  const editar = corpoDoProduto({ ...PRODUTO, status: "inativo" }, "editar");
  assert.equal(editar.corpo.status, "inativo");
  assert.deepEqual(corpoDoProduto({ ...PRODUTO, unidade: "unidade", estoqueMinimo: "2,5" }, "criar").erros.estoqueMinimo, "O estoque mínimo é um número inteiro de unidades.");
  assert.equal(corpoDoProduto({ ...PRODUTO, categoria: "" }, "criar").corpo.categoria, null);
});

test("valoresIniciaisProduto: do produto da API para o formulário", () => {
  assert.deepEqual(valoresIniciaisProduto(null), { nome: "", categoria: "", unidade: "kg", estoqueMinimo: "", observacoes: "", status: "ativo" });
  assert.deepEqual(
    valoresIniciaisProduto({ nome: "Sal", categoria: "sal_mineral", unidade: "kg", estoqueMinimo: 412.5, observacoes: null, status: "inativo" }),
    { nome: "Sal", categoria: "sal_mineral", unidade: "kg", estoqueMinimo: "412,5", observacoes: "", status: "inativo" },
  );
});

const ENTRADA: ValoresEntradaEstoque = {
  produtoId: "3",
  quantidade: "412,5",
  modoCusto: "unitario",
  custo: "1,85",
  data: "2026-11-30",
  fornecedor: " Agro Center ",
  documento: "",
  responsavel: "",
  observacao: "",
};

test("corpoDaEntradaEstoque: JSON com custo unitário OU total em centavos", () => {
  assert.deepEqual(plano(corpoDaEntradaEstoque(ENTRADA, false)), {
    corpo: {
      produtoId: 3,
      quantidade: 412.5,
      data: "2026-11-30",
      fornecedor: "Agro Center",
      documento: null,
      responsavel: null,
      observacao: null,
      custoUnitarioCentavos: 185,
    },
    erros: {},
  });
  const total = corpoDaEntradaEstoque({ ...ENTRADA, modoCusto: "total", custo: "1.234,56" }, false);
  assert.equal(total.corpo.custoTotalCentavos, 123456);
  assert.ok(!("custoUnitarioCentavos" in total.corpo));
});

test("corpoDaEntradaEstoque: erros locais de quantidade e custo; sem produto vai null", () => {
  const r = corpoDaEntradaEstoque({ ...ENTRADA, produtoId: "", quantidade: "3,5", custo: "abc" }, true);
  assert.equal(r.corpo.produtoId, null);
  assert.match(r.erros.quantidade, /inteiro/);
  assert.match(r.erros.custo, /Valor inválido/);
  assert.equal(corpoDaEntradaEstoque({ ...ENTRADA, quantidade: "", custo: "" }, false).corpo.quantidade, null);
  assert.deepEqual(Object.keys(corpoDaEntradaEstoque({ ...ENTRADA, quantidade: "", custo: "" }, false).erros), []);
  assert.ok(CAMPOS_FORM_ENTRADA_ESTOQUE.includes("custo"));
});

test("camposDaApiEstoque: custo unitário e total são o mesmo campo da tela", () => {
  assert.deepEqual({ ...camposDaApiEstoque({ custoUnitarioCentavos: "a", quantidade: "b" }) }, { custo: "a", quantidade: "b" });
  assert.deepEqual({ ...camposDaApiEstoque({ custoTotalCentavos: "c" }) }, { custo: "c" });
  assert.equal(Object.getPrototypeOf(camposDaApiEstoque({ __proto__: "x" } as Record<string, string>)), null);
});

const CONSUMO: ValoresConsumo = { produtoId: "1", loteId: "2", quantidade: "200", data: "2026-11-30", responsavel: " João ", observacao: "" };

test("corpoDoConsumo: JSON do consumo por lote", () => {
  assert.deepEqual(plano(corpoDoConsumo(CONSUMO, false)), {
    corpo: { produtoId: 1, loteId: 2, quantidade: 200, data: "2026-11-30", responsavel: "João", observacao: null },
    erros: {},
  });
  assert.equal(corpoDoConsumo({ ...CONSUMO, loteId: "" }, false).corpo.loteId, null);
  assert.equal(corpoDoConsumo({ ...CONSUMO, loteId: "x" }, false).corpo.loteId, "x");
  assert.match(corpoDoConsumo({ ...CONSUMO, quantidade: "2,25" }, false).erros.quantidade, /1 casa/);
  assert.deepEqual([...CAMPOS_FORM_CONSUMO], ["produtoId", "loteId", "quantidade", "data", "responsavel", "observacao"]);
});

test("links e id da URL sempre codificados", () => {
  assert.equal(hrefProduto(3), "/estoque/produtos/3");
  assert.equal(hrefEntradaEstoque(), "/estoque/entrada");
  assert.equal(hrefEntradaEstoque(3), "/estoque/entrada?produto=3");
  assert.equal(hrefConsumo(), "/estoque/consumo");
  assert.equal(hrefConsumo(1, 2), "/estoque/consumo?produto=1&lote=2");
  assert.equal(hrefConsumo(null, 2), "/estoque/consumo?lote=2");
  assert.equal(lerIdDaUrl("12"), 12);
  assert.equal(lerIdDaUrl("0"), null);
  assert.equal(lerIdDaUrl("1x"), null);
  assert.equal(lerIdDaUrl(["1"]), null);
  assert.equal(lerIdDaUrl(undefined), null);
});

test("avisoEstoqueSalvo: só os valores conhecidos", () => {
  assert.equal(avisoEstoqueSalvo("criado"), "Produto cadastrado.");
  assert.equal(avisoEstoqueSalvo("editado"), "Alterações salvas.");
  assert.equal(avisoEstoqueSalvo("entrada"), "Entrada registrada. A despesa da compra foi lançada no financeiro.");
  assert.equal(avisoEstoqueSalvo("consumo"), "Consumo registrado. O custo foi para o lote; nenhuma despesa nova.");
  assert.equal(avisoEstoqueSalvo("<script>"), null);
  assert.equal(avisoEstoqueSalvo(undefined), null);
});

test("rótulos e auditoria do produto (Object.hasOwn: nada do protótipo)", () => {
  assert.equal(rotuloCategoriaProduto("sal_mineral"), "Sal mineral");
  assert.equal(rotuloCategoriaProduto("toString"), "toString");
  assert.equal(valorAuditoriaProduto("categoria", "medicamento_vacina"), "Medicamento/vacina");
  assert.equal(valorAuditoriaProduto("status", "inativo"), "Inativo");
  assert.equal(valorAuditoriaProduto("estoqueMinimo", 1500), "1.500");
  assert.equal(valorAuditoriaProduto("observacoes", null), "—");
  assert.equal(valorAuditoriaProduto("nome", "Sal"), "Sal");
});
