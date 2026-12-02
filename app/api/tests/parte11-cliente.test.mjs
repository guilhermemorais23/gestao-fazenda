// Parte 11 (B1/B2): a fazenda do cliente nasce vazia (só a linha da fazenda e os 2 usuários)
// e nenhuma rota de leitura quebra com o banco vazio.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco, VERSAO_ESQUEMA } from "../src/db/abrir.mjs";
import { prepararCliente } from "../src/seed/aplicar.mjs";
import { createApp } from "../src/app.mjs";
import { RELATORIOS } from "../src/relatorios.mjs";
import { entrar } from "../src/auth.mjs";
import { HOJE, AGORA, get } from "./apoio.mjs";

const servidores = [];
after(async () => {
  for (const s of servidores.splice(0)) {
    await new Promise((r) => s.server.close(r));
    s.db.close();
  }
});

const contar = (db, tabela) => db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get().n;

function bancoCliente() {
  const db = abrirBanco(":memory:");
  assert.equal(prepararCliente(db, HOJE), true);
  return db;
}

test("B1: esquema v11 aceita fazenda real (ficticio = 0) com município, UF e área nulos", () => {
  assert.ok(VERSAO_ESQUEMA >= 11);
  const db = abrirBanco(":memory:");
  db.prepare("INSERT INTO fazenda (id, nome, ficticio, data_referencia) VALUES (1, 'X', 0, ?)").run(HOJE);
  assert.throws(() => db.prepare("UPDATE fazenda SET ficticio = 2").run(), /CHECK/);
  assert.throws(() => db.prepare("UPDATE fazenda SET uf = 'ABC'").run(), /CHECK/);
  assert.throws(() => db.prepare("UPDATE fazenda SET area_ha = 0").run(), /CHECK/);
  db.prepare("UPDATE fazenda SET uf = 'MS', area_ha = 10").run();
  db.close();
});

test("B1: prepararCliente cria só a fazenda e os 2 usuários; rodar de novo não duplica", () => {
  const db = bancoCliente();
  const f = db.prepare("SELECT * FROM fazenda").get();
  assert.equal(f.nome, "Minha fazenda");
  assert.equal(f.ficticio, 0);
  assert.equal(f.municipio, null);
  assert.equal(f.uf, null);
  assert.equal(f.area_ha, null);
  assert.equal(f.data_referencia, HOJE);
  const u = db.prepare("SELECT login, perfil, funcionario_id FROM usuarios ORDER BY id").all();
  assert.deepEqual(u.map((x) => [x.login, x.perfil, x.funcionario_id]), [["admin", "administrador", null], ["campo", "campo", null]]);
  for (const t of ["animais", "lotes", "locais", "lancamentos", "produtos", "pesagens", "movimentacoes_estoque", "funcionarios", "tarefas", "alertas", "auditoria", "vendas", "fornecedores"]) {
    assert.equal(contar(db, t), 0, t);
  }
  assert.equal(prepararCliente(db, "2026-12-03"), false);
  assert.equal(contar(db, "fazenda"), 1);
  assert.equal(contar(db, "usuarios"), 2);
  assert.equal(db.prepare("SELECT data_referencia FROM fazenda").get().data_referencia, HOJE, "não regrava");
  assert.equal(entrar(db, "admin", "fazenda-admin", AGORA).ok, true);
  db.close();
});

async function subirCliente(opcoes = {}) {
  const db = bancoCliente();
  const server = createApp({ db, hoje: () => HOJE, agora: () => AGORA, ...opcoes }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const s = { db, server, base: `http://127.0.0.1:${server.address().port}` };
  servidores.push(s);
  return s;
}

// Nada de NaN/Infinity (o JSON vira null) nem texto "NaN"/"undefined" em lugar nenhum.
function semLixo(valor, caminho = "") {
  if (typeof valor === "number") assert.ok(Number.isFinite(valor), caminho);
  else if (typeof valor === "string") assert.doesNotMatch(valor, /NaN|undefined|Infinity/, caminho);
  else if (Array.isArray(valor)) valor.forEach((v, i) => semLixo(v, `${caminho}[${i}]`));
  else if (valor && typeof valor === "object") for (const [k, v] of Object.entries(valor)) semLixo(v, `${caminho}.${k}`);
}

const ROTAS = [
  "/api/health",
  "/api/sessao",
  // "/api/inicio" entra no B3
  "/api/filtros",
  "/api/dashboard",
  "/api/dashboard?periodo=30",
  "/api/dashboard?periodo=90",
  "/api/dashboard?periodo=365",
  "/api/dashboard?especie=bovino",
  "/api/busca?q=bo",
  "/api/animais",
  "/api/animais?especie=ovino&status=ativo",
  "/api/animais/opcoes",
  "/api/lotes",
  "/api/lotes/opcoes",
  "/api/locais",
  "/api/entradas/opcoes",
  "/api/pesagens",
  "/api/pesagens/opcoes",
  "/api/estoque",
  "/api/estoque/opcoes",
  "/api/alimentacao",
  "/api/financeiro",
  "/api/financeiro/opcoes",
  "/api/financeiro/painel",
  "/api/vendas",
  "/api/vendas/opcoes",
  "/api/compras",
  "/api/fornecedores",
  "/api/manejo/sanidade",
  "/api/manejo/sanidade/opcoes",
  "/api/manejo/reproducao",
  "/api/manejo/reproducao/opcoes",
  "/api/atividades",
  "/api/atividades/opcoes",
  "/api/equipe",
  "/api/alertas",
  "/api/relatorios",
  "/api/configuracoes",
  ...RELATORIOS.flatMap((r) => [`/api/relatorios/${r.chave}`, `/api/relatorios/${r.chave}.csv`]),
];

test("B2: com o banco do cliente vazio, todas as rotas de leitura respondem 200 sem NaN", async () => {
  const s = await subirCliente();
  for (const rota of ROTAS) {
    const r = await get(s, rota);
    assert.equal(r.status, 200, `${rota}: ${JSON.stringify(r.corpo)}`);
    semLixo(r.corpo, rota);
  }
  const d = (await get(s, "/api/dashboard")).corpo;
  assert.equal(d.ficticio, false, "fazenda do cliente não é fictícia");
  assert.equal(d.fazenda.nome, "Minha fazenda");
  assert.equal(d.fazenda.municipio, null);
  const conf = (await get(s, "/api/configuracoes")).corpo;
  assert.equal(conf.fazenda.ficticio, false);
  assert.equal(conf.fazenda.uf, null);
  assert.deepEqual((await get(s, "/api/animais")).corpo.animais ?? [], []);
});

test("B2: perfil Campo sem funcionário: listas vazias e ponto próprio recusado sem erro 500", async () => {
  const s = await subirCliente({ auth: true });
  const login = await fetch(`${s.base}/api/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ login: "campo", senha: "fazenda-campo" }) });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await login.json()).usuario.funcionarioId, null);
  for (const rota of ["/api/dashboard", "/api/atividades", "/api/atividades?status=pendente", "/api/alertas", "/api/animais", "/api/pesagens", "/api/estoque"]) {
    const r = await get(s, rota, cookie);
    assert.equal(r.status, 200, rota);
    semLixo(r.corpo, rota);
  }
  const ponto = await fetch(`${s.base}/api/ponto/meu`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ data: HOJE, entrada: "07:00" }) });
  assert.equal(ponto.status, 403);
});
