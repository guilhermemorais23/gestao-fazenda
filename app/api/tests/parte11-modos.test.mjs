// Parte 11 (B4): despachante de modos. Dois bancos em memória (cliente vazio + demo com seed)
// que nunca se misturam; a sessão fica só no banco do cliente e vale nos dois modos.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco } from "../src/db/abrir.mjs";
import { aplicarSeed, prepararCliente } from "../src/seed/aplicar.mjs";
import { criarServidorDoisModos } from "../src/modos.mjs";
import { cookieModo, lerModo } from "../src/auth.mjs";
import { HOJE, AGORA, dados } from "./apoio.mjs";

const abertos = [];
after(async () => {
  for (const s of abertos.splice(0)) {
    await new Promise((r) => s.server.close(r));
    s.dbCliente.close();
    s.dbDemo.close();
  }
});

async function subir(opcoes = {}) {
  const dbCliente = abrirBanco(":memory:");
  prepararCliente(dbCliente, HOJE);
  const dbDemo = abrirBanco(":memory:");
  aplicarSeed(dbDemo, dados);
  const server = criarServidorDoisModos({ dbCliente, dbDemo, hoje: () => HOJE, agora: () => AGORA, ...opcoes }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const s = { dbCliente, dbDemo, server, base: `http://127.0.0.1:${server.address().port}` };
  abertos.push(s);
  return s;
}

// Pedido com cookies { sessao, modo } e cabeçalhos extras. Sempre lê o corpo (libera a conexão).
async function pedir(s, metodo, caminho, { sessao, modo, corpo, headers = {}, tipo = "application/json" } = {}) {
  const cookies = [sessao, modo === undefined ? null : `fazenda_modo=${modo}`].filter(Boolean).join("; ");
  const h = { ...headers };
  if (cookies) h.cookie = cookies;
  if (corpo !== undefined && tipo) h["content-type"] = tipo;
  const res = await fetch(`${s.base}${caminho}`, { method: metodo, headers: h, body: corpo === undefined ? undefined : typeof corpo === "string" ? corpo : JSON.stringify(corpo) });
  const texto = await res.text();
  let json = null;
  try {
    json = JSON.parse(texto);
  } catch {
    json = texto;
  }
  return { status: res.status, corpo: json, cookies: res.headers.getSetCookie(), headers: res.headers };
}

async function entrar(s, login = "admin", senha = `fazenda-${login === "admin" ? "admin" : "campo"}`, modo) {
  const r = await pedir(s, "POST", "/api/login", { corpo: { login, senha }, modo });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  return { sessao: r.cookies[0].split(";")[0], cookies: r.cookies };
}

const n = (db, tabela) => db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get().n;
const ativos = async (s, sessao, modo) => (await pedir(s, "GET", "/api/dashboard", { sessao, modo })).corpo.cards.animaisAtivos.total;

test("auth: lerModo só aceita 'demo'; cookieModo nunca reflete valor de fora", () => {
  assert.equal(lerModo(undefined), "cliente");
  assert.equal(lerModo("fazenda_modo=demo"), "demo");
  assert.equal(lerModo("a=1; fazenda_modo=demo; b=2"), "demo");
  for (const c of ["fazenda_modo=DEMO", "fazenda_modo=qualquer", "fazenda_modo=", "fazenda_modo=demo2", "outro_modo=demo"]) assert.equal(lerModo(c), "cliente", c);
  assert.equal(cookieModo("demo"), "fazenda_modo=demo; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200");
  assert.equal(cookieModo("cliente", { seguro: true }), "fazenda_modo=cliente; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200; Secure");
  assert.equal(cookieModo("<script>"), "fazenda_modo=cliente; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200");
  assert.equal(cookieModo("", { apagar: true }), "fazenda_modo=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
});

test("criarServidorDoisModos recusa o mesmo banco nos dois modos", () => {
  const db = abrirBanco(":memory:");
  assert.throws(() => criarServidorDoisModos({ dbCliente: db, dbDemo: db }), /diferentes/);
  db.close();
});

test("1: sem cookie de modo = fazenda do cliente (0 animais); com fazenda_modo=demo = números da demo", async () => {
  const s = await subir();
  const { sessao } = await entrar(s);
  assert.equal(await ativos(s, sessao), 0);
  const demo = await ativos(s, sessao, "demo");
  assert.equal(demo, s.dbDemo.prepare("SELECT COUNT(*) AS n FROM animais WHERE status = 'ativo'").get().n);
  assert.ok(demo > 0);
});

test("6: cookie fazenda_modo com outro valor = cliente", async () => {
  const s = await subir();
  const { sessao } = await entrar(s);
  for (const m of ["qualquer", "DEMO", "demo2", "cliente", ""]) assert.equal(await ativos(s, sessao, m), 0, m);
});

const ANIMAL = { especie: "ovino", sexo: "F", categoria: "cordeira", raca: "Dorper", brinco: null, nome: "Isolada", nascimento: "2026-10-01", nascimentoEstimado: false, origem: "transferencia", dataEntrada: "2026-11-20", pesoEntradaKg: null, paiCodigo: null, maeCodigo: null };

test("2 e 3: animal cadastrado na demo não aparece no cliente e vice-versa; auditoria só no banco do modo, com o login real", async () => {
  const s = await subir();
  const { sessao } = await entrar(s);
  const antes = { cliente: n(s.dbCliente, "animais"), demo: n(s.dbDemo, "animais"), audC: n(s.dbCliente, "auditoria"), audD: n(s.dbDemo, "auditoria") };

  const naDemo = await pedir(s, "POST", "/api/animais", { sessao, modo: "demo", corpo: { ...ANIMAL, loteId: 3, localId: 3 }, headers: { "x-fazenda-modo": "demo" } });
  assert.equal(naDemo.status, 201, JSON.stringify(naDemo.corpo));
  assert.equal(n(s.dbDemo, "animais"), antes.demo + 1);
  assert.equal(n(s.dbCliente, "animais"), antes.cliente);
  assert.equal(n(s.dbCliente, "auditoria"), antes.audC, "nada de auditoria no cliente");
  assert.ok(n(s.dbDemo, "auditoria") > antes.audD);
  assert.equal(s.dbDemo.prepare("SELECT usuario FROM auditoria ORDER BY id DESC LIMIT 1").get().usuario, "admin");

  const local = await pedir(s, "POST", "/api/locais", { sessao, corpo: { nome: "Pasto do cliente", tipo: "pasto" }, headers: { "x-fazenda-modo": "cliente" } });
  assert.equal(local.status, 201, JSON.stringify(local.corpo));
  const noCliente = await pedir(s, "POST", "/api/animais", { sessao, corpo: { ...ANIMAL, nome: "Do cliente", loteId: null, localId: local.corpo.id } });
  assert.equal(noCliente.status, 201, JSON.stringify(noCliente.corpo));
  assert.equal(n(s.dbCliente, "animais"), 1);
  assert.equal(n(s.dbDemo, "animais"), antes.demo + 1, "demo não ganhou o animal do cliente");
  assert.equal(s.dbCliente.prepare("SELECT usuario FROM auditoria ORDER BY id DESC LIMIT 1").get().usuario, "admin");
  assert.equal(s.dbDemo.prepare("SELECT COUNT(*) AS n FROM animais WHERE nome = 'Do cliente'").get().n, 0);
  assert.equal(s.dbCliente.prepare("SELECT COUNT(*) AS n FROM animais WHERE nome = 'Isolada'").get().n, 0);

  // A lista de cada modo só mostra o seu.
  const lista = (await pedir(s, "GET", "/api/animais", { sessao })).corpo;
  assert.equal(JSON.stringify(lista).includes("Isolada"), false);
  // Sessões e usuários nunca vão para a demo.
  assert.equal(n(s.dbDemo, "sessoes"), 0);
  assert.equal(n(s.dbCliente, "sessoes"), 1);
});

test("4: a mesma sessão vale nos dois modos; Campo recebe 403 no Financeiro nos dois", async () => {
  const s = await subir();
  const { sessao } = await entrar(s, "campo");
  for (const modo of [undefined, "demo"]) {
    assert.equal((await pedir(s, "GET", "/api/animais", { sessao, modo })).status, 200, String(modo));
    assert.equal((await pedir(s, "GET", "/api/financeiro", { sessao, modo })).status, 403, String(modo));
    assert.equal((await pedir(s, "GET", "/api/relatorios/financeiro.csv", { sessao, modo })).status, 403, String(modo));
    assert.equal((await pedir(s, "POST", "/api/locais", { sessao, modo, corpo: { nome: "X", tipo: "pasto" } })).status, 403, String(modo));
    const ini = (await pedir(s, "GET", "/api/inicio", { sessao, modo })).corpo;
    assert.equal(ini.contagens.lancamentos, null);
  }
  // Sem sessão: 401 nos dois modos.
  assert.equal((await pedir(s, "GET", "/api/animais", { modo: "demo" })).status, 401);
  assert.equal((await pedir(s, "GET", "/api/animais")).status, 401);
});

test("5: POST /api/modo: 401 sem sessão, 400 modo inválido, 415 sem JSON, 403 Origin de fora", async () => {
  const s = await subir();
  const { sessao } = await entrar(s);
  assert.equal((await pedir(s, "POST", "/api/modo", { corpo: { modo: "demo" } })).status, 401);
  for (const corpo of [{ modo: "outro" }, { modo: ["demo"] }, {}, [], { modo: "DEMO" }]) {
    const r = await pedir(s, "POST", "/api/modo", { sessao, corpo });
    assert.equal(r.status, 400, JSON.stringify(corpo));
    assert.deepEqual(r.cookies, []);
  }
  assert.equal((await pedir(s, "POST", "/api/modo", { sessao, corpo: "{lixo" })).status, 400);
  assert.equal((await pedir(s, "POST", "/api/modo", { sessao, corpo: "modo=demo", tipo: "application/x-www-form-urlencoded" })).status, 415);
  assert.equal((await pedir(s, "POST", "/api/modo", { sessao, corpo: { modo: "demo" }, headers: { origin: "https://evil.com" } })).status, 403);
  assert.equal((await pedir(s, "GET", "/api/modo", { sessao })).status, 404, "só POST");
});

test("5: POST /api/modo liga e desliga a demo com cookie HttpOnly (Secure quando pedido)", async () => {
  const s = await subir();
  const { sessao } = await entrar(s);
  const liga = await pedir(s, "POST", "/api/modo", { sessao, corpo: { modo: "demo" }, headers: { origin: `${s.base}` } });
  assert.equal(liga.status, 200);
  assert.deepEqual(liga.corpo, { modo: "demo" });
  assert.deepEqual(liga.cookies, ["fazenda_modo=demo; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200"]);
  assert.equal(liga.headers.get("cache-control"), "no-store");
  const desliga = await pedir(s, "POST", "/api/modo", { sessao, modo: "demo", corpo: { modo: "cliente" } });
  assert.deepEqual(desliga.cookies, ["fazenda_modo=cliente; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200"]);
  // Troca de modo vinda de uma aba "velha" (cabeçalho do outro modo) não é travada: é a própria troca.
  assert.equal((await pedir(s, "POST", "/api/modo", { sessao, modo: "demo", corpo: { modo: "cliente" }, headers: { "x-fazenda-modo": "cliente" } })).status, 200);

  const seguro = await subir({ cookieSeguro: true });
  const l = await entrar(seguro);
  const r = await pedir(seguro, "POST", "/api/modo", { sessao: l.sessao, corpo: { modo: "demo" } });
  assert.match(r.cookies[0], /; Secure$/);
});

test("7: trava D7: cabeçalho de modo diferente do cookie = 409 e nada gravado", async () => {
  const s = await subir();
  const { sessao } = await entrar(s);
  const antes = { c: n(s.dbCliente, "locais"), d: n(s.dbDemo, "locais") };
  const casos = [
    { modo: "demo", h: "cliente" },
    { modo: undefined, h: "demo" },
    { modo: "demo", h: "qualquer" },
  ];
  for (const { modo, h } of casos) {
    const r = await pedir(s, "POST", "/api/locais", { sessao, modo, corpo: { nome: `Trava ${h}`, tipo: "pasto" }, headers: { "x-fazenda-modo": h } });
    assert.equal(r.status, 409, `${modo}/${h}`);
    assert.equal(r.corpo.erro, "Você trocou de modo em outra aba. Recarregue a página.");
  }
  const put = await pedir(s, "PUT", "/api/locais/1", { sessao, modo: "demo", corpo: { nome: "Trava PUT" }, headers: { "x-fazenda-modo": "cliente" } });
  assert.equal(put.status, 409);
  const patch = await pedir(s, "PATCH", "/api/alertas/1", { sessao, modo: "demo", corpo: { status: "resolvido" }, headers: { "x-fazenda-modo": "cliente" } });
  assert.equal(patch.status, 409);
  assert.equal(n(s.dbCliente, "locais"), antes.c);
  assert.equal(n(s.dbDemo, "locais"), antes.d);
  assert.equal(n(s.dbCliente, "auditoria") + n(s.dbDemo, "auditoria"), 0, "nada gravado em nenhum banco");
  // Leitura não é travada; cabeçalho igual ao cookie grava normal.
  assert.equal((await pedir(s, "GET", "/api/locais", { sessao, modo: "demo", headers: { "x-fazenda-modo": "cliente" } })).status, 200);
  const ok = await pedir(s, "POST", "/api/locais", { sessao, modo: "demo", corpo: { nome: "Pasto ok", tipo: "pasto" }, headers: { "x-fazenda-modo": "demo" } });
  assert.equal(ok.status, 201);
  assert.equal(n(s.dbDemo, "locais"), antes.d + 1);
});

test("8: busca global, alertas e CSV de relatório respondem com o banco do modo", async () => {
  const s = await subir();
  const { sessao } = await entrar(s);
  const codigo = s.dbDemo.prepare("SELECT codigo FROM animais ORDER BY id LIMIT 1").get().codigo;
  const buscaDemo = await pedir(s, "GET", `/api/busca?q=${codigo}`, { sessao, modo: "demo" });
  const buscaCliente = await pedir(s, "GET", `/api/busca?q=${codigo}`, { sessao });
  assert.ok(JSON.stringify(buscaDemo.corpo).includes(codigo));
  assert.equal(JSON.stringify(buscaCliente.corpo).includes(codigo), false);

  const alD = (await pedir(s, "GET", "/api/alertas", { sessao, modo: "demo" })).corpo;
  const alC = (await pedir(s, "GET", "/api/alertas", { sessao })).corpo;
  assert.ok(JSON.stringify(alD).length > JSON.stringify(alC).length);
  assert.equal(n(s.dbCliente, "alertas"), 0, "o cliente não ganhou alertas da demo");

  const csvD = await pedir(s, "GET", "/api/relatorios/inventario.csv", { sessao, modo: "demo" });
  const csvC = await pedir(s, "GET", "/api/relatorios/inventario.csv", { sessao });
  assert.equal(csvD.status, 200);
  assert.ok(csvD.corpo.includes(codigo));
  assert.equal(csvC.corpo.includes(codigo), false);
});

test("9: /api/sessao traz o modo; login e logout apagam fazenda_modo; logout derruba a sessão nos dois modos", async () => {
  const s = await subir();
  const { sessao, cookies } = await entrar(s, "admin", "fazenda-admin", "demo");
  assert.equal(cookies[1], "fazenda_modo=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0", "login apaga o modo");
  assert.equal((await pedir(s, "GET", "/api/sessao", { sessao })).corpo.modo, "cliente");
  const sd = (await pedir(s, "GET", "/api/sessao", { sessao, modo: "demo" })).corpo;
  assert.equal(sd.modo, "demo");
  assert.equal(sd.usuario.funcionarioId, 1, "na demo, o admin é a funcionária fictícia da demo");
  assert.equal((await pedir(s, "GET", "/api/sessao", { sessao })).corpo.usuario.funcionarioId, null);
  // Login vai sempre ao banco do cliente, mesmo com cookie de demo.
  assert.equal(n(s.dbDemo, "sessoes"), 0);
  const sair = await pedir(s, "POST", "/api/logout", { sessao, modo: "demo", corpo: {} });
  assert.equal(sair.status, 200);
  assert.ok(sair.cookies.some((c) => c.startsWith("fazenda_sessao=;")));
  assert.ok(sair.cookies.includes("fazenda_modo=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"));
  assert.equal((await pedir(s, "GET", "/api/animais", { sessao, modo: "demo" })).status, 401);
  assert.equal((await pedir(s, "GET", "/api/animais", { sessao })).status, 401);
});
