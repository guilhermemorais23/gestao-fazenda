import { test } from "node:test";
import assert from "node:assert/strict";
import type { ItemMenu } from "../lib/menu.ts";
import { MENU, rotasEmConstrucao, encontrarPorSlug, rotuloVersao } from "../lib/menu.ts";

function todos(itens: ItemMenu[]): ItemMenu[] {
  return itens.flatMap((item) => [item, ...todos(item.filhos ?? [])]);
}

test("menu tem os 14 itens da spec seção 3, na ordem", () => {
  assert.deepEqual(
    MENU.map((item) => item.rotulo),
    [
      "Dashboard",
      "Animais",
      "Lotes",
      "Pesagens",
      "Manejo",
      "Estoque",
      "Financeiro",
      "Compras",
      "Vendas",
      "Equipe",
      "Locais",
      "Relatórios",
      "Alertas",
      "Configurações / Integrações",
    ],
  );
});

test("Manejo tem os 4 subitens, na ordem, e é o único grupo", () => {
  const manejo = MENU.find((item) => item.rotulo === "Manejo");
  assert.ok(manejo);
  assert.deepEqual(
    manejo.filhos?.map((f) => [f.rotulo, f.href, f.parte]),
    [
      ["Alimentação", "/manejo/alimentacao", 6],
      ["Sanidade", "/manejo/sanidade", 8],
      ["Reprodução", "/manejo/reproducao", 8],
      ["Atividades", "/manejo/atividades", 8],
    ],
  );
  assert.equal(MENU.filter((item) => item.filhos).length, 1);
});

test("todos os href são únicos e começam com /", () => {
  const hrefs = todos(MENU).map((item) => item.href);
  assert.equal(new Set(hrefs).size, hrefs.length);
  for (const href of hrefs) assert.match(href, /^\/[a-z/]*$/);
});

test("Dashboard é / na Parte 1; os outros ficam entre a Parte 2 e a 9", () => {
  const [dashboard, ...resto] = todos(MENU);
  assert.equal(dashboard.href, "/");
  assert.equal(dashboard.parte, 1);
  for (const item of resto) {
    assert.ok(item.parte >= 2 && item.parte <= 9, `${item.rotulo}: parte ${item.parte}`);
  }
});

test("partes de cada módulo seguem o design", () => {
  const partes = Object.fromEntries(todos(MENU).map((item) => [item.href, item.parte]));
  assert.deepEqual(partes, {
    "/": 1,
    "/animais": 3,
    "/lotes": 4,
    "/pesagens": 5,
    "/manejo": 6,
    "/manejo/alimentacao": 6,
    "/manejo/sanidade": 8,
    "/manejo/reproducao": 8,
    "/manejo/atividades": 8,
    "/estoque": 6,
    "/financeiro": 7,
    "/compras": 7,
    "/vendas": 7,
    "/equipe": 8,
    "/locais": 4,
    "/relatorios": 8,
    "/alertas": 8,
    "/configuracoes": 9,
  });
});

test("rotasEmConstrucao devolve só a página que falta (Configurações, Parte 9)", () => {
  const rotas = rotasEmConstrucao();
  assert.equal(rotas.length, 1);
  const caminhos = rotas.map((r) => "/" + r.slug.join("/"));
  assert.ok(!caminhos.includes("/"));
  assert.ok(!caminhos.includes("/animais"), "Animais tem tela própria desde a Parte 3");
  assert.ok(!caminhos.includes("/lotes"), "Lotes tem tela própria desde a Parte 4");
  assert.ok(!caminhos.includes("/locais"), "Locais tem tela própria desde a Parte 4");
  assert.ok(!caminhos.includes("/pesagens"), "Pesagens tem tela própria desde a Parte 5");
  assert.ok(!caminhos.includes("/estoque"), "Estoque tem tela própria desde a Parte 6");
  assert.ok(!caminhos.includes("/manejo/alimentacao"), "Alimentação tem tela própria desde a Parte 6");
  for (const p of ["/financeiro", "/compras", "/vendas"]) assert.ok(!caminhos.includes(p), `${p} tem tela própria desde a Parte 7`);
  assert.ok(!caminhos.includes("/manejo"));
  assert.ok(!caminhos.includes("/manejo/sanidade"), "Sanidade tem tela própria desde a Parte 8");
  assert.ok(caminhos.includes("/configuracoes"));
  for (const rota of rotas) {
    assert.ok(rota.slug.length >= 1);
    assert.ok(rota.resumo.length > 10, `${rota.rotulo} sem resumo`);
  }
});

test("encontrarPorSlug acha a página certa", () => {
  assert.equal(encontrarPorSlug(["manejo", "sanidade"]), null, "Sanidade tem tela própria desde a Parte 8");
  const config = encontrarPorSlug(["configuracoes"]);
  assert.equal(config?.parte, 9);
  assert.ok(config?.resumo);
  assert.equal(encontrarPorSlug(["financeiro"]), null, "Financeiro tem tela própria desde a Parte 7");
  assert.equal(encontrarPorSlug(["configuracoes"])?.rotulo, "Configurações / Integrações");
});

test("encontrarPorSlug devolve null para endereço inventado, grupo e Dashboard", () => {
  assert.equal(encontrarPorSlug(["inexistente"]), null);
  assert.equal(encontrarPorSlug(["manejo"]), null);
  assert.equal(encontrarPorSlug([]), null);
  assert.equal(encontrarPorSlug(["financeiro", "extra"]), null);
  assert.equal(encontrarPorSlug(["estoque"]), null, "Estoque não é mais Em construção");
  assert.equal(encontrarPorSlug(["manejo", "alimentacao"]), null, "Alimentação não é mais Em construção");
  assert.equal(encontrarPorSlug(["animais"]), null, "Animais não é mais Em construção");
  assert.equal(encontrarPorSlug(["lotes"]), null, "Lotes não é mais Em construção");
  assert.equal(encontrarPorSlug(["locais"]), null, "Locais não é mais Em construção");
  assert.equal(encontrarPorSlug(["pesagens"]), null, "Pesagens não é mais Em construção");
});

test("rotuloVersao mostra a versão e a parte (número do meio)", () => {
  assert.equal(rotuloVersao("0.1.0"), "v0.1.0 · Parte 1");
  assert.equal(rotuloVersao("0.2.3"), "v0.2.3 · Parte 2");
  assert.equal(rotuloVersao("0.3.0"), "v0.3.0 · Parte 3");
  assert.equal(rotuloVersao("0.4.0"), "v0.4.0 · Parte 4");
  assert.equal(rotuloVersao("0.5.0"), "v0.5.0 · Parte 5");
  assert.equal(rotuloVersao("0.6.0"), "v0.6.0 · Parte 6");
});
