// Parte 10: modo servidor (Railway). Configuração, Host/Origin, cookie Secure, senhas do ambiente
// e proteção do banco. As senhas dos testes são geradas na hora (nada fixo no código).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import http from "node:http";
import { lerConfig } from "../src/producao.mjs";
import { hostLocal, hostPermitido, origemLocal, origemPermitida, cookieSessao, entrar, usuarioDaSessao, sincronizarSenhas } from "../src/auth.mjs";
import { abrirBanco, VERSAO_ESQUEMA } from "../src/db/abrir.mjs";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import os from "node:os";
import path from "node:path";
import { prepararDemo } from "../src/seed/aplicar.mjs";
import { subir, fecharTodos } from "./apoio.mjs";

after(fecharTodos);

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

// O fetch não deixa trocar o Host: vai pelo http do Node. Devolve { status, cookie }.
function pedir(s, { metodo = "GET", caminho = "/api/health", host, origin, corpo } = {}) {
  const porta = new URL(s.base).port;
  const headers = { host: host ?? `127.0.0.1:${porta}` };
  if (origin) headers.origin = origin;
  if (corpo !== undefined) headers["content-type"] = "application/json";
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port: porta, path: caminho, method: metodo, headers }, (r) => {
      r.resume();
      r.on("end", () => resolve({ status: r.statusCode, cookie: r.headers["set-cookie"]?.[0] ?? null }));
    });
    req.on("error", reject);
    req.end(corpo === undefined ? undefined : JSON.stringify(corpo));
  });
}

test("T2: hostPermitido/origemPermitida sem extras = regra local de hoje", () => {
  for (const h of ["127.0.0.1", "localhost:3000", "[::1]:4000", "x.up.railway.app", "evil.com", "", undefined]) {
    assert.equal(hostPermitido(h, []), hostLocal(h), String(h));
    assert.equal(hostPermitido(h), hostLocal(h), String(h));
  }
  for (const o of ["http://127.0.0.1:3000", "https://localhost", "https://x.up.railway.app", "null", "lixo"]) {
    assert.equal(origemPermitida(o, []), origemLocal(o), o);
  }
});

test("T2: host extra só exato; Origin de host extra só em https", () => {
  const extras = ["x.up.railway.app"];
  assert.equal(hostPermitido("x.up.railway.app", extras), true);
  assert.equal(hostPermitido("X.UP.RAILWAY.APP", extras), true);
  assert.equal(hostPermitido("y.up.railway.app", extras), false);
  assert.equal(hostPermitido("a.x.up.railway.app", extras), false);
  assert.equal(hostPermitido("up.railway.app", extras), false);
  assert.equal(hostPermitido("localhost", extras), true, "os locais continuam");
  assert.equal(origemPermitida("https://x.up.railway.app", extras), true);
  assert.equal(origemPermitida("http://x.up.railway.app", extras), false);
  assert.equal(origemPermitida("https://evil.com", extras), false);
  assert.equal(origemPermitida("http://127.0.0.1:3000", extras), true);
});

test("T2: na API, o domínio extra passa e outro dá 421; Origin https do domínio grava, http ou alheio dá 403", async () => {
  const s = await subir({ hostsExtras: ["x.up.railway.app"] });
  assert.equal((await pedir(s, { host: "x.up.railway.app" })).status, 200);
  assert.equal((await pedir(s, { host: "y.up.railway.app" })).status, 421);
  assert.equal((await pedir(s, { host: "evil.com" })).status, 421);
  // O rewrite do Next (http-proxy com changeOrigin) troca o Host para o da API (127.0.0.1:porta)
  // e repassa o Origin do navegador: a regra vale com os dois Hosts.
  const corpo = { nome: "Teste (fictício)" };
  for (const host of ["x.up.railway.app", undefined]) {
    assert.notEqual((await pedir(s, { metodo: "POST", caminho: "/api/equipe", host, origin: "https://x.up.railway.app", corpo })).status, 403, String(host));
    assert.equal((await pedir(s, { metodo: "POST", caminho: "/api/equipe", host, origin: "http://x.up.railway.app", corpo })).status, 403, String(host));
    assert.equal((await pedir(s, { metodo: "POST", caminho: "/api/equipe", host, origin: "https://evil.com", corpo })).status, 403, String(host));
  }
});

test("T2: sem extras, a API recusa o domínio do Railway como hoje", async () => {
  const s = await subir();
  assert.equal((await pedir(s, { host: "x.up.railway.app" })).status, 421);
  assert.equal((await pedir(s, { metodo: "POST", caminho: "/api/equipe", origin: "https://x.up.railway.app", corpo: {} })).status, 403);
});

test("T3: cookie Secure só quando pedido, no login e no logout", async () => {
  assert.equal(cookieSessao("abc"), "fazenda_sessao=abc; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200");
  assert.equal(cookieSessao("", { apagar: true }), "fazenda_sessao=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
  assert.equal(cookieSessao("abc", { seguro: true }), "fazenda_sessao=abc; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200; Secure");
  assert.equal(cookieSessao("", { apagar: true, seguro: true }), "fazenda_sessao=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure");

  const local = await subir({ auth: true });
  const l = await pedir(local, { metodo: "POST", caminho: "/api/login", corpo: { login: "admin", senha: "fazenda-admin" } });
  assert.equal(l.status, 200);
  assert.doesNotMatch(l.cookie, /Secure/);

  const s = await subir({ auth: true, cookieSeguro: true });
  const r = await pedir(s, { metodo: "POST", caminho: "/api/login", corpo: { login: "admin", senha: "fazenda-admin" } });
  assert.equal(r.status, 200);
  assert.match(r.cookie, /; HttpOnly; SameSite=Lax; Max-Age=43200; Secure$/);
  const o = await pedir(s, { metodo: "POST", caminho: "/api/logout", corpo: {} });
  assert.match(o.cookie, /Max-Age=0; Secure$/);
});

const AGORA = "2026-12-02T13:45:00.000Z";
const contarAud = (db) => db.prepare("SELECT COUNT(*) n FROM auditoria WHERE entidade = 'usuario'").get().n;

test("T4: seed com senhas do ambiente não aceita as de demo", () => {
  const senhas = { admin: senhaNova(), campo: senhaNova() };
  const db = abrirBanco(":memory:");
  assert.equal(prepararDemo(db, "2026-12-02", senhas), true);
  assert.equal(entrar(db, "admin", "fazenda-admin", AGORA).ok, false);
  assert.equal(entrar(db, "campo", "fazenda-campo", AGORA).ok, false);
  assert.equal(entrar(db, "admin", senhas.admin, AGORA).ok, true);
  assert.equal(entrar(db, "campo", senhas.campo, AGORA).ok, true);
  assert.equal(entrar(db, "admin", senhas.campo, AGORA).ok, false);
  db.close();
});

test("T4: sincronizarSenhas troca a senha de demo, derruba a sessão antiga, audita sem a senha e não repete", () => {
  const db = abrirBanco(":memory:");
  prepararDemo(db, "2026-12-02");
  const antiga = entrar(db, "admin", "fazenda-admin", AGORA);
  const antigaCampo = entrar(db, "campo", "fazenda-campo", AGORA);
  assert.equal(antiga.ok, true);
  assert.equal(contarAud(db), 0);

  const senhas = { admin: senhaNova(), campo: senhaNova() };
  assert.deepEqual(sincronizarSenhas(db, senhas, AGORA), ["admin", "campo"]);
  assert.equal(entrar(db, "admin", "fazenda-admin", AGORA).ok, false);
  assert.equal(entrar(db, "admin", senhas.admin, AGORA).ok, true);
  assert.equal(entrar(db, "campo", senhas.campo, AGORA).ok, true);
  assert.equal(usuarioDaSessao(db, antiga.token, AGORA), null, "sessão antiga do admin caiu");
  assert.equal(usuarioDaSessao(db, antigaCampo.token, AGORA), null, "sessão antiga do campo caiu");
  const aud = db.prepare("SELECT usuario, acao, mudancas FROM auditoria WHERE entidade = 'usuario'").all();
  assert.equal(aud.length, 2);
  for (const a of aud) {
    assert.equal(a.acao, "editado");
    assert.match(a.mudancas, /senha trocada pelo ambiente/);
    assert.ok(!a.mudancas.includes(senhas.admin) && !a.mudancas.includes(senhas.campo), "sem a senha");
  }

  // Segunda subida com a mesma senha: nada muda, a sessão nova continua.
  const nova = entrar(db, "admin", senhas.admin, AGORA);
  const hashAntes = db.prepare("SELECT senha_hash FROM usuarios WHERE login = 'admin'").get().senha_hash;
  assert.deepEqual(sincronizarSenhas(db, senhas, AGORA), []);
  assert.equal(db.prepare("SELECT senha_hash FROM usuarios WHERE login = 'admin'").get().senha_hash, hashAntes);
  assert.equal(contarAud(db), 2);
  assert.notEqual(usuarioDaSessao(db, nova.token, AGORA), null);

  // Trocar só a senha do campo mexe só no campo.
  const outra = { ...senhas, campo: senhaNova() };
  assert.deepEqual(sincronizarSenhas(db, outra, AGORA), ["campo"]);
  assert.notEqual(usuarioDaSessao(db, nova.token, AGORA), null, "admin segue logado");
  db.close();
});

// Banco "antigo": esquema de versão anterior com um dado do cliente.
function bancoAntigo() {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "fazenda-p10-"));
  const arquivo = path.join(pasta, "fazenda-demo.db");
  const db = new DatabaseSync(arquivo);
  db.exec(`CREATE TABLE fazenda (id INTEGER PRIMARY KEY, nome TEXT); INSERT INTO fazenda VALUES (1, 'Dado do cliente');
           PRAGMA user_version = ${VERSAO_ESQUEMA - 1};`);
  db.close();
  return { pasta, arquivo };
}
const nomeDaFazenda = (arquivo) => {
  const db = new DatabaseSync(arquivo);
  try {
    return db.prepare("SELECT nome FROM fazenda").get()?.nome ?? null;
  } finally {
    db.close();
  }
};
const AGORA_LOCAL = new Date(2026, 11, 2, 21, 7);

test("T5: em produção, esquema antigo não é apagado: faz backup e recusa subir", () => {
  const { pasta, arquivo } = bancoAntigo();
  try {
    assert.throws(() => abrirBanco(arquivo, { producao: true, agora: AGORA_LOCAL }), (e) => {
      assert.match(e.message, /FAZENDA_RECRIAR_BANCO=sim/);
      assert.match(e.message, /fazenda-demo-backup-20261202-2107\.db/);
      return true;
    });
    assert.equal(nomeDaFazenda(arquivo), "Dado do cliente", "tabelas intactas");
    assert.equal(nomeDaFazenda(path.join(pasta, "fazenda-demo-backup-20261202-2107.db")), "Dado do cliente", "backup com os dados");
    // Reinício no mesmo minuto (política On failure): não quebra e não duplica.
    assert.throws(() => abrirBanco(arquivo, { producao: true, agora: AGORA_LOCAL }), /FAZENDA_RECRIAR_BANCO=sim/);
    assert.deepEqual(readdirSync(pasta).sort(), ["fazenda-demo-backup-20261202-2107.db", "fazenda-demo.db"]);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test("T5: em produção com FAZENDA_RECRIAR_BANCO, faz backup e recria", () => {
  const { pasta, arquivo } = bancoAntigo();
  try {
    const db = abrirBanco(arquivo, { producao: true, recriar: true, agora: AGORA_LOCAL });
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, VERSAO_ESQUEMA);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM fazenda").get().n, 0, "recriado vazio (o seed roda depois)");
    db.close();
    assert.equal(nomeDaFazenda(path.join(pasta, "fazenda-demo-backup-20261202-2107.db")), "Dado do cliente");
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test("T5: banco novo em produção sobe normal; em modo local o esquema antigo é recriado como hoje, sem backup", () => {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "fazenda-p10-"));
  try {
    const novo = abrirBanco(path.join(pasta, "novo.db"), { producao: true, agora: AGORA_LOCAL });
    assert.equal(prepararDemo(novo, "2026-12-02", { admin: senhaNova(), campo: senhaNova() }), true);
    novo.close();
    assert.deepEqual(readdirSync(pasta), ["novo.db"]);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
  const { pasta: p2, arquivo } = bancoAntigo();
  try {
    const db = abrirBanco(arquivo);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM fazenda").get().n, 0);
    db.close();
    assert.deepEqual(readdirSync(p2), ["fazenda-demo.db"]);
  } finally {
    rmSync(p2, { recursive: true, force: true });
  }
});
