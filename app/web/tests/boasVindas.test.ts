import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  ROTAS_SO_ADMIN,
  SEM_PERMISSAO,
  TEXTOS,
  botaoComecar,
  mostrarBoasVindas,
  mostrarVazioSimples,
  passosDaTela,
  telaVazia,
  temFiltroNaUrl,
  vazioSimples,
} from "../lib/boasVindas.ts";
import type { TelaBoasVindas, TelaSimples } from "../lib/boasVindas.ts";
import type { ContagensInicio, Inicio } from "../lib/tipos.ts";

const TELAS = Object.keys(TEXTOS) as TelaBoasVindas[];
const VAZIA: ContagensInicio = { animais: 0, lotes: 0, pesagens: 0, produtos: 0, lancamentos: 0, locais: 0, manejos: 0, tarefas: 0, funcionarios: 0, vendas: 0 };
const CHEIA: ContagensInicio = { animais: 68, lotes: 6, pesagens: 300, produtos: 9, lancamentos: 120, locais: 8, manejos: 40, tarefas: 12, funcionarios: 4, vendas: 3 };
const inicio = (modo: Inicio["modo"], contagens: ContagensInicio): Inicio => ({ modo, fazenda: { nome: "Minha fazenda", ficticio: modo === "demo" }, contagens });

/** Arquivo da página de uma rota ("/animais/novo" -> app/animais/novo/page.tsx). */
const paginaDe = (href: string) => fileURLToPath(new URL(`../app${href === "/" ? "" : href}/page.tsx`, import.meta.url));

function todosOsHrefs(): string[] {
  return TELAS.flatMap((t) => [TEXTOS[t].botao.href, ...TEXTOS[t].passos.flatMap((p) => (p.href ? [p.href] : []))]);
}

test("as 6 telas têm nome, o que faz, 3 passos e o botão de começar", () => {
  assert.deepEqual(TELAS.sort(), ["animais", "estoque", "financeiro", "lotes", "pesagens", "visao"]);
  for (const t of TELAS) {
    const x = TEXTOS[t];
    assert.ok(x.nome && x.oQueFaz, t);
    assert.equal(x.passos.length, 3, t);
    for (const p of x.passos) assert.ok(p.texto.length > 5, `${t}: passo sem texto`);
    assert.ok(x.botao.rotulo && x.botao.href.startsWith("/"), t);
  }
  assert.equal(TEXTOS.visao.botao.rotulo, "Cadastrar primeiro animal");
  assert.equal(TEXTOS.lotes.botao.href, "/lotes/novo");
  assert.equal(TEXTOS.pesagens.botao.href, "/pesagens/registrar");
  assert.equal(TEXTOS.estoque.botao.href, "/estoque/produtos/novo");
  assert.equal(TEXTOS.financeiro.botao.href, "/financeiro/novo");
});

test("todo href das boas-vindas é uma página que existe (nenhum botão sem ação)", () => {
  for (const href of todosOsHrefs()) assert.ok(existsSync(paginaDe(href)), `${href} não tem page.tsx`);
});

test("toda página que exige administrador e aparece aqui está em ROTAS_SO_ADMIN", () => {
  for (const href of todosOsHrefs()) {
    const fonte = readFileSync(paginaDe(href), "utf8");
    if (fonte.includes("exigirAdministrador()")) assert.ok(ROTAS_SO_ADMIN.includes(href), `${href} exige administrador`);
  }
});

test("Campo sem permissão não recebe botão de começar; em Pesagens recebe", () => {
  for (const t of ["visao", "animais", "lotes", "estoque", "financeiro"] as const) assert.equal(botaoComecar(t, "campo", VAZIA), null, t);
  const comAnimais = { ...VAZIA, animais: 3 };
  assert.deepEqual(botaoComecar("pesagens", "campo", comAnimais), { rotulo: "Registrar primeira pesagem", href: "/pesagens/registrar" });
  for (const t of TELAS) assert.ok(botaoComecar(t, "administrador", comAnimais), t);
  assert.match(SEM_PERMISSAO, /administrador/);
});

test("Campo: o link do passo some onde ele não pode cadastrar, o texto fica", () => {
  const passos = passosDaTela("animais", "campo");
  assert.equal(passos.length, 3);
  assert.ok(passos.every((p) => p.href === null && p.texto));
  const pes = passosDaTela("pesagens", "campo");
  assert.equal(pes[1].href, "/pesagens/registrar");
  assert.deepEqual(passosDaTela("lotes", "administrador"), TEXTOS.lotes.passos);
});

test("Pesagens sem animais aponta para /animais/novo (e some para o Campo)", () => {
  assert.deepEqual(botaoComecar("pesagens", "administrador", VAZIA), { rotulo: "Cadastrar primeiro animal", href: "/animais/novo" });
  assert.equal(botaoComecar("pesagens", "campo", VAZIA), null);
});

test("tela vazia (D12) e com filtro nunca é boas-vindas", () => {
  for (const t of TELAS) {
    assert.equal(telaVazia(t, VAZIA, false), true, t);
    assert.equal(telaVazia(t, VAZIA, true), false, `${t} com filtro`);
    assert.equal(telaVazia(t, CHEIA, false), false, t);
  }
  // Visão geral: basta um animal, lote, produto ou lançamento para sair das boas-vindas.
  assert.equal(telaVazia("visao", { ...VAZIA, lotes: 1 }, false), false);
  assert.equal(telaVazia("visao", { ...VAZIA, locais: 2 }, false), true);
  // Campo: lançamentos null não impedem a Visão geral vazia; o Financeiro não vira boas-vindas.
  const campo = { ...VAZIA, lancamentos: null, funcionarios: null, vendas: null };
  assert.equal(telaVazia("visao", campo, false), true);
  assert.equal(telaVazia("financeiro", campo, false), false);
  assert.equal(telaVazia("animais", { ...VAZIA, animais: 1 }, false), false);
});

test("modo demonstração nunca mostra boas-vindas nem vazio simples; sem API, também não", () => {
  for (const t of TELAS) {
    assert.equal(mostrarBoasVindas(t, inicio("demo", VAZIA), false), false);
    assert.equal(mostrarBoasVindas(t, inicio("cliente", VAZIA), false), true);
    assert.equal(mostrarBoasVindas(t, null, false), false);
  }
  assert.equal(mostrarVazioSimples("locais", inicio("demo", VAZIA)), false);
  assert.equal(mostrarVazioSimples("locais", inicio("cliente", VAZIA)), true);
  assert.equal(mostrarVazioSimples("locais", null), false);
});

test("vazio simples: cada tela olha a sua contagem", () => {
  const telas: TelaSimples[] = ["manejo", "sanidade", "reproducao", "alimentacao", "atividades", "alertas", "locais", "equipe", "compras", "vendas", "relatorios"];
  for (const t of telas) {
    assert.equal(vazioSimples(t, VAZIA), true, t);
    assert.equal(vazioSimples(t, CHEIA), false, t);
  }
  assert.equal(vazioSimples("locais", { ...VAZIA, locais: 1 }), false);
  assert.equal(vazioSimples("equipe", { ...VAZIA, funcionarios: 1 }), false);
  assert.equal(vazioSimples("vendas", { ...VAZIA, vendas: 1 }), false);
  assert.equal(vazioSimples("atividades", { ...VAZIA, tarefas: 1 }), false);
  assert.equal(vazioSimples("relatorios", { ...VAZIA, lancamentos: null }), true);
});

test("filtro na URL: paginação, aviso de salvo e valor vazio não contam", () => {
  assert.equal(temFiltroNaUrl({}), false);
  assert.equal(temFiltroNaUrl({ pagina: "2", salvo: "criado", por: "50" }), false);
  assert.equal(temFiltroNaUrl({ especie: "" }), false);
  assert.equal(temFiltroNaUrl({ especie: "bovino" }), true);
  assert.equal(temFiltroNaUrl({ q: "BOI" }), true);
  assert.equal(temFiltroNaUrl({ periodo: ["90"] }), true);
  assert.equal(temFiltroNaUrl({ status: undefined }), false);
});
