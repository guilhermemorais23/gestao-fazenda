import { test } from "node:test";
import assert from "node:assert/strict";
import { devePerguntarNome, validarNome } from "../lib/nomeUsuario.ts";

test("pergunta o nome só na fazenda do cliente e só enquanto não respondeu", () => {
  assert.equal(devePerguntarNome({ nomeDefinido: false }, "cliente"), true);
  assert.equal(devePerguntarNome({ nomeDefinido: true }, "cliente"), false, "uma vez só");
  assert.equal(devePerguntarNome({ nomeDefinido: false }, "demo"), false, "na demonstração não pergunta");
  assert.equal(devePerguntarNome({}, "cliente"), false, "API antiga sem o campo: não pergunta");
});

test("nome: aparado, 1 a 40 caracteres, sem < >", () => {
  assert.deepEqual(validarNome("  Maria   Clara "), { nome: "Maria Clara" });
  assert.ok("erro" in validarNome("   "));
  assert.ok("erro" in validarNome("x".repeat(41)));
  assert.ok("erro" in validarNome("<b>Zé</b>"));
  assert.deepEqual(validarNome("Zé"), { nome: "Zé" });
});
