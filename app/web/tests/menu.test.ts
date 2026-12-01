import { test } from "node:test";
import assert from "node:assert/strict";
import type { ItemMenu } from "../lib/menu.ts";
import { MENU, SO_ADMINISTRADOR, encontrarPorSlug, folhasDoMenu, grupoAtivo, iniciais, linkAtivo, menuDoPerfil, nomeSemNota, rotasEmConstrucao, rotuloVersao } from "../lib/menu.ts";

function todos(itens: ItemMenu[]): ItemMenu[] {
  return itens.flatMap((item) => [item, ...todos(item.filhos ?? [])]);
}

// Visual novo (30/11): o menu passou a ter os 9 itens da imagem aprovada; os outros entraram nos
// grupos Manejo e Financeiro. Antes eram 14 itens de primeiro nível (teste antigo trocado por estes).
test("primeiro nível = os 9 itens da imagem, na ordem, cada um com ícone", () => {
  assert.deepEqual(
    MENU.map((item) => item.rotulo),
    ["Visão geral", "Animais", "Lotes", "Pesagens", "Estoque", "Manejo", "Financeiro", "Relatórios", "Configurações"],
  );
  for (const item of MENU) assert.ok(item.icone, `${item.rotulo} sem ícone`);
});

test("todas as páginas do menu antigo continuam no menu novo (nenhuma some)", () => {
  const antigas = [
    "/",
    "/animais",
    "/lotes",
    "/pesagens",
    "/manejo/alimentacao",
    "/manejo/sanidade",
    "/manejo/reproducao",
    "/manejo/atividades",
    "/estoque",
    "/financeiro",
    "/compras",
    "/vendas",
    "/equipe",
    "/locais",
    "/relatorios",
    "/alertas",
    "/configuracoes",
  ];
  const novas = folhasDoMenu().map((i) => i.href);
  for (const href of antigas) assert.ok(novas.includes(href), `${href} sumiu do menu`);
  // Página nova depois do visual novo: a Agenda (home do manejo, /manejo).
  assert.deepEqual(novas.filter((h) => !antigas.includes(h)), ["/manejo"]);
});

test("grupos Manejo e Financeiro com os subitens, na ordem", () => {
  const filhos = (rotulo: string) => MENU.find((i) => i.rotulo === rotulo)?.filhos?.map((f) => f.href);
  assert.deepEqual(filhos("Manejo"), ["/manejo", "/manejo/alimentacao", "/manejo/sanidade", "/manejo/reproducao", "/manejo/atividades", "/alertas", "/locais", "/equipe"]);
  assert.deepEqual(filhos("Financeiro"), ["/financeiro", "/compras", "/vendas"]);
  assert.equal(MENU.filter((item) => item.filhos).length, 2);
});

test("os href das páginas são únicos e começam com /", () => {
  const hrefs = folhasDoMenu().map((item) => item.href);
  assert.equal(new Set(hrefs).size, hrefs.length);
  for (const href of todos(MENU).map((i) => i.href)) assert.match(href, /^\/[a-z/]*$/);
});

test("Campo não vê nenhum item de dinheiro nem Equipe; grupo vazio (Financeiro) some", () => {
  const campo = menuDoPerfil("campo");
  const hrefs = folhasDoMenu(campo).map((i) => i.href);
  for (const href of SO_ADMINISTRADOR) assert.ok(!hrefs.includes(href), `Campo vê ${href}`);
  assert.ok(!campo.some((i) => i.rotulo === "Financeiro"));
  // O resto continua: tudo o que não é só do administrador.
  const esperado = folhasDoMenu().map((i) => i.href).filter((h) => !SO_ADMINISTRADOR.includes(h));
  assert.deepEqual(hrefs, esperado);
  assert.deepEqual(menuDoPerfil("administrador"), MENU);
  assert.deepEqual(menuDoPerfil(null), MENU);
});

test("link ativo: a página e as de dentro dela; Visão geral só no /", () => {
  assert.equal(linkAtivo("/", "/"), true);
  assert.equal(linkAtivo("/", "/animais"), false);
  assert.equal(linkAtivo("/animais", "/animais/BOI-001"), true);
  assert.equal(linkAtivo("/lotes", "/locais"), false);
  assert.equal(linkAtivo("/financeiro", "/financeiro-x"), false);
  const manejo = MENU.find((i) => i.rotulo === "Manejo")!;
  assert.equal(grupoAtivo(manejo, "/manejo/sanidade/novo"), true);
  assert.equal(grupoAtivo(manejo, "/alertas"), true);
  assert.equal(grupoAtivo(manejo, "/estoque"), false);
  // Agenda (/manejo): acende no /manejo e no grupo, mas não junto com Sanidade, Atividades...
  assert.equal(grupoAtivo(manejo, "/manejo"), true);
  assert.equal(linkAtivo("/manejo", "/manejo"), true);
  assert.equal(linkAtivo("/manejo", "/manejo/sanidade"), false);
  assert.equal(linkAtivo("/manejo", "/manejo/atividades/nova"), false);
  assert.equal(linkAtivo("/manejo/sanidade", "/manejo/sanidade/3"), true);
  assert.equal(linkAtivo("/financeiro", "/financeiro/novo"), true);
});

test("avatar: iniciais e nome sem a nota entre parênteses", () => {
  assert.equal(iniciais("Marina Alves (fictícia)"), "MA");
  assert.equal(iniciais("João Batista da Silva"), "JS");
  assert.equal(iniciais("joão"), "J");
  assert.equal(iniciais("(fictícia)"), "?");
  assert.equal(nomeSemNota("Marina Alves (fictícia)"), "Marina Alves");
});

test("rotasEmConstrucao: todas as páginas do menu têm tela própria", () => {
  assert.deepEqual(rotasEmConstrucao(), []);
});

test("encontrarPorSlug devolve null para endereço inventado, grupo e páginas prontas", () => {
  for (const slug of [["inexistente"], ["manejo"], [], ["financeiro", "extra"], ["estoque"], ["configuracoes"], ["manejo", "sanidade"]]) {
    assert.equal(encontrarPorSlug(slug), null, slug.join("/"));
  }
});

test("rotuloVersao mostra a versão e a parte (número do meio)", () => {
  assert.equal(rotuloVersao("0.1.0"), "v0.1.0 · Parte 1");
  assert.equal(rotuloVersao("0.10.0"), "v0.10.0 · Parte 10");
});
