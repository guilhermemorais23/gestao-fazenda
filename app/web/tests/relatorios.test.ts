import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abasRelatorios,
  cardsDoResumo,
  colunaNumerica,
  etiquetaDaCelula,
  etiquetasDoRelatorio,
  extraDoRelatorio,
  filtrarPorAssunto,
  hrefRelatorios,
  larguraDaTabela,
  lerAssunto,
  textoLinhas,
} from "../lib/relatorios.ts";

const TODOS = ["inventario", "pesagens", "movimentacoes", "estoque", "consumo", "manejos", "financeiro", "custos"].map((chave) => ({ chave }));
const DO_CAMPO = TODOS.filter((r) => r.chave !== "financeiro" && r.chave !== "custos");

test("abas: Todos + um assunto por grupo, na ordem; o Campo não vê o Financeiro", () => {
  assert.deepEqual(
    abasRelatorios(TODOS).map((a) => `${a.rotulo}:${a.n}`),
    ["Todos:8", "Rebanho:3", "Estoque:2", "Manejo:1", "Financeiro:2"],
  );
  assert.deepEqual(
    abasRelatorios(DO_CAMPO).map((a) => a.valor),
    ["", "rebanho", "estoque", "manejo"],
  );
  assert.deepEqual(abasRelatorios([{ chave: "novo" }]).map((a) => a.valor), ["", "outros"]);
});

test("lerAssunto: só assunto que existe nas abas", () => {
  const abas = abasRelatorios(DO_CAMPO);
  assert.equal(lerAssunto("estoque", abas), "estoque");
  assert.equal(lerAssunto(["manejo", "x"], abas), "manejo");
  assert.equal(lerAssunto("financeiro", abas), null);
  assert.equal(lerAssunto("", abas), null);
  assert.equal(lerAssunto(undefined, abas), null);
  assert.equal(lerAssunto("<script>", abas), null);
});

test("filtrarPorAssunto e href", () => {
  assert.deepEqual(
    filtrarPorAssunto(TODOS, "financeiro").map((r) => r.chave),
    ["financeiro", "custos"],
  );
  assert.equal(filtrarPorAssunto(TODOS, null).length, 8);
  assert.equal(hrefRelatorios(null), "/relatorios");
  assert.equal(hrefRelatorios("manejo"), "/relatorios?assunto=manejo");
});

test("etiquetas: período e conteúdo; sem R$ para o Campo", () => {
  assert.deepEqual(etiquetasDoRelatorio({ chave: "inventario", periodo: false }, true), ["Posição de hoje", "Espécie e categoria", "Lote e local", "Status", "Último peso"]);
  assert.ok(etiquetasDoRelatorio({ chave: "consumo", periodo: true }, true).includes("Custo atribuído"));
  const campo = etiquetasDoRelatorio({ chave: "consumo", periodo: true }, false);
  assert.equal(campo[0], "Por período");
  assert.ok(!campo.includes("Custo atribuído"));
  assert.deepEqual(etiquetasDoRelatorio({ chave: "desconhecido", periodo: true }, true), ["Por período"]);
  assert.equal(extraDoRelatorio("constructor").assunto, "outros");
});

test("cards do resumo: contagens, R$ (com negativo) e notas", () => {
  const fin = cardsDoResumo(["Receitas R$ 12.600,00", "Despesas R$ 4.180,00", "Resultado -R$ 1.234,50"], 40);
  assert.deepEqual(
    fin.cards.map((c) => [c.titulo, c.valor, c.tom, c.negativo]),
    [
      ["Linhas no relatório", "40", "azul", false],
      ["Receitas", "R$ 12.600,00", "verde", false],
      ["Despesas", "R$ 4.180,00", "vermelho", false],
      ["Resultado", "-R$ 1.234,50", "vermelho", true],
    ],
  );
  // "68 animais" já diz o total: sem card "Linhas" repetido.
  const inv = cardsDoResumo(["68 animais", "61 ativos"], 68);
  assert.deepEqual(
    inv.cards.map((c) => `${c.titulo}=${c.valor}`),
    ["Animais=68", "Ativos=61"],
  );
  // A API formata com toLocaleString (espaço não separável depois do R$).
  const consumo = cardsDoResumo([`Custo atribuído: ${(3210.4).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`], 1);
  assert.deepEqual(
    consumo.cards.map((c) => `${c.titulo}=${c.valor.replace(/\s/gu, " ")}`),
    ["Linha no relatório=1", "Custo atribuído=R$ 3.210,40"],
  );
  const custos = cardsDoResumo(["Estimado: não inclui despesas indiretas (salários, energia, estrutura)."], 1200);
  assert.deepEqual(custos.notas, ["Estimado: não inclui despesas indiretas (salários, energia, estrutura)."]);
  assert.deepEqual(
    custos.cards.map((c) => c.valor),
    ["1.200"],
  );
});

test("etiqueta da célula", () => {
  assert.equal(etiquetaDaCelula("status", "Ativo"), "verde");
  assert.equal(etiquetaDaCelula("status", "Vendido"), "laranja");
  assert.equal(etiquetaDaCelula("status", "Morto"), "cinza");
  assert.equal(etiquetaDaCelula("status", "Cancelado"), "cinza");
  assert.equal(etiquetaDaCelula("tipo", "Despesa"), "vermelho");
  assert.equal(etiquetaDaCelula("tipo", "Entrada"), "verde");
  assert.equal(etiquetaDaCelula("tipo", "Vacinação"), "neutra");
  assert.equal(etiquetaDaCelula("anulada", "Sim"), "vermelho");
  assert.equal(etiquetaDaCelula("anulada", "Não"), null);
  assert.equal(etiquetaDaCelula("nivel", "Lote"), "azul");
  assert.equal(etiquetaDaCelula("codigo", "BOV-001"), null);
  assert.equal(etiquetaDaCelula("status", null), null);
});

test("colunas numéricas, largura e texto de linhas", () => {
  assert.equal(colunaNumerica({ tipo: "moeda" }), true);
  assert.equal(colunaNumerica({ tipo: "numero" }), true);
  assert.equal(colunaNumerica({ tipo: "data" }), false);
  assert.equal(larguraDaTabela(11), "larga");
  assert.equal(larguraDaTabela(7), "curta");
  assert.equal(textoLinhas(1), "1 linha");
  assert.equal(textoLinhas(1200), "1.200 linhas");
});
