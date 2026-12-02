import { test } from "node:test";
import assert from "node:assert/strict";
import { CABECALHO_MODO, COOKIE_MODO, TEXTO_FAIXA_DEMO, cabecalhoCookie, cabecalhosEscrita, destinoAposTroca, lerModo, modoDoBody } from "../lib/modo.ts";

test("só \"demo\" é demonstração; o resto é a fazenda do cliente (padrão fechado)", () => {
  assert.equal(lerModo("demo"), "demo");
  for (const v of ["cliente", "Demo", "", undefined, null, "qualquer", 1]) assert.equal(lerModo(v), "cliente");
});

test("modo do <body>: sem sessão (sem atributo) não manda cabeçalho", () => {
  assert.equal(modoDoBody(undefined), null);
  assert.equal(modoDoBody("x"), null);
  assert.equal(modoDoBody("demo"), "demo");
  assert.deepEqual(cabecalhosEscrita(null), { "Content-Type": "application/json", Accept: "application/json" });
  assert.deepEqual(cabecalhosEscrita("demo"), { "Content-Type": "application/json", Accept: "application/json", [CABECALHO_MODO]: "demo" });
  assert.equal(CABECALHO_MODO, "x-fazenda-modo");
});

test("cookie repassado à API: sessão + modo conhecido, nada além", () => {
  assert.equal(COOKIE_MODO, "fazenda_modo");
  assert.equal(cabecalhoCookie(undefined, "demo"), "fazenda_modo=demo");
  assert.equal(cabecalhoCookie("abc", undefined), "fazenda_sessao=abc");
  assert.equal(cabecalhoCookie("abc", "demo"), "fazenda_sessao=abc; fazenda_modo=demo");
  assert.equal(cabecalhoCookie("abc", "demo; x=1"), "fazenda_sessao=abc");
  assert.equal(cabecalhoCookie(undefined, undefined), null);
});

test("depois de trocar: demo fica na tela; voltar vai para a Visão geral", () => {
  assert.equal(destinoAposTroca("demo"), null);
  assert.equal(destinoAposTroca("cliente"), "/");
  assert.match(TEXTO_FAIXA_DEMO, /volta ao original toda noite/);
});
