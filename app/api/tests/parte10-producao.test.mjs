// Parte 10: modo servidor (Railway). Configuração, Host/Origin, cookie Secure, senhas do ambiente
// e proteção do banco. As senhas dos testes são geradas na hora (nada fixo no código).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { lerConfig } from "../src/producao.mjs";

const senhaNova = () => randomBytes(12).toString("base64url");

test("T1: env vazio = modo local, sem host extra e sem senhas", () => {
  assert.deepEqual(lerConfig({}), { producao: false, hostsExtras: [], senhas: null });
  assert.equal(lerConfig({ FAZENDA_PRODUCAO: "SIM" }).producao, false, "só 'sim' exato liga");
  assert.equal(lerConfig({ FAZENDA_PRODUCAO: "1" }).producao, false);
});

test("T1: FAZENDA_HOSTS em minúsculas, sem espaços e sem porta; curinga e lixo descartados", () => {
  const { hostsExtras } = lerConfig({ FAZENDA_HOSTS: " X.Up.Railway.App , teste.local:443,*, evil.com:80/x,,*.up.railway.app,https://a.b, a b.c ,.up.railway.app,a..b" });
  assert.deepEqual(hostsExtras, ["x.up.railway.app", "teste.local"]);
  assert.deepEqual(lerConfig({ FAZENDA_HOSTS: "*" }).hostsExtras, []);
  assert.deepEqual(lerConfig({ FAZENDA_HOSTS: `${"a".repeat(101)}.com` }).hostsExtras, []);
});

test("T1: em produção as senhas são obrigatórias, fortes, diferentes e nunca ecoadas", () => {
  const admin = senhaNova();
  const campo = senhaNova();
  const ok = lerConfig({ FAZENDA_PRODUCAO: "sim", SENHA_ADMIN: admin, SENHA_CAMPO: campo, FAZENDA_HOSTS: "x.up.railway.app" });
  assert.deepEqual(ok, { producao: true, hostsExtras: ["x.up.railway.app"], senhas: { admin, campo } });

  const recusa = (env, re) => {
    let erro;
    assert.throws(() => lerConfig({ FAZENDA_PRODUCAO: "sim", ...env }), (e) => ((erro = e), true));
    assert.match(erro.message, re);
    for (const v of Object.values(env)) if (v) assert.ok(!erro.message.includes(v), "a mensagem não mostra a senha");
  };
  recusa({ SENHA_CAMPO: campo }, /SENHA_ADMIN ausente/);
  recusa({ SENHA_ADMIN: admin }, /SENHA_CAMPO ausente/);
  recusa({ SENHA_ADMIN: "curta-11chr", SENHA_CAMPO: campo }, /SENHA_ADMIN.*12/);
  recusa({ SENHA_ADMIN: admin, SENHA_CAMPO: "x".repeat(201) }, /SENHA_CAMPO.*200/);
  recusa({ SENHA_ADMIN: "fazenda-admin", SENHA_CAMPO: campo }, /SENHA_ADMIN.*demo/);
  recusa({ SENHA_ADMIN: admin, SENHA_CAMPO: "fazenda-campo" }, /SENHA_CAMPO.*demo/);
  recusa({ SENHA_ADMIN: admin, SENHA_CAMPO: admin }, /diferentes/);
  // Fora de produção, senhas no ambiente são ignoradas (o local segue com as de demo).
  assert.equal(lerConfig({ SENHA_ADMIN: admin, SENHA_CAMPO: campo }).senhas, null);
});
