import { test } from "node:test";
import assert from "node:assert/strict";
import { AVISO_LOGIN_SERVIDOR, contasDaTela, emProducao, notaContas, textoReset } from "../lib/ambiente.ts";

test("emProducao só com FAZENDA_PRODUCAO=sim", () => {
  assert.equal(emProducao({}), false);
  assert.equal(emProducao({ FAZENDA_PRODUCAO: "" }), false);
  assert.equal(emProducao({ FAZENDA_PRODUCAO: "SIM" }), false);
  assert.equal(emProducao({ FAZENDA_PRODUCAO: "true" }), false);
  assert.equal(emProducao({ FAZENDA_PRODUCAO: "1" }), false);
  assert.equal(emProducao({ FAZENDA_PRODUCAO: "sim" }), true);
});

test("fora de produção, as telas seguem com as senhas de demo e o comando de reset", () => {
  assert.deepEqual(contasDaTela(false), [
    { perfil: "Administrador", login: "admin", senha: "fazenda-admin" },
    { perfil: "Campo/Operador", login: "campo", senha: "fazenda-campo" },
  ]);
  const r = textoReset(false);
  assert.equal(r.pasta, "app");
  assert.equal(r.comando, "npm.cmd run demo:reset");
  assert.match(notaContas(false), /^Usuário \/ senha\./);
});

test("com FAZENDA_PRODUCAO=sim, nenhum texto traz senha de demo nem o comando", () => {
  const producao = emProducao({ FAZENDA_PRODUCAO: "sim" });
  const contas = contasDaTela(producao);
  assert.deepEqual(
    contas.map((c) => c.login),
    ["admin", "campo"],
  );
  assert.ok(contas.every((c) => c.senha === null));
  const r = textoReset(producao);
  assert.equal(r.texto, "Feito pela equipe de suporte.");
  assert.equal(r.comando, null);
  const tudo = JSON.stringify([contas, r, notaContas(producao), AVISO_LOGIN_SERVIDOR]);
  assert.ok(!tudo.includes("fazenda-admin"));
  assert.ok(!tudo.includes("fazenda-campo"));
  assert.ok(!tudo.includes("demo:reset"));
  assert.equal(AVISO_LOGIN_SERVIDOR, "Use o usuário e a senha que você recebeu.");
});
