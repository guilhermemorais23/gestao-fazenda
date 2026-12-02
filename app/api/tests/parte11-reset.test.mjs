// Parte 11 (B5): a demo volta ao original ao subir e quando muda o dia; o cliente nunca é tocado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco } from "../src/db/abrir.mjs";
import { aplicarSeed, prepararCliente } from "../src/seed/aplicar.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";
import { agendarResetDemo, precisaResetar, resetarDemo } from "../src/demo-reset.mjs";

const HOJE = "2026-12-02";
const TABELAS = ["fazenda", "animais", "lotes", "locais", "pesagens", "produtos", "movimentacoes_estoque", "lancamentos", "vendas", "alertas", "tarefas", "funcionarios", "usuarios", "auditoria", "sessoes"];
const contagens = (db) => Object.fromEntries(TABELAS.map((t) => [t, db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n]));

function demo() {
  const db = abrirBanco(":memory:");
  aplicarSeed(db, gerarDadosDemo(HOJE));
  return db;
}

test("precisaResetar: mesma data = false; dia novo ou sem data = true", () => {
  assert.equal(precisaResetar("2026-12-02", "2026-12-02"), false);
  assert.equal(precisaResetar("2026-12-01", "2026-12-02"), true);
  assert.equal(precisaResetar(null, "2026-12-02"), true);
  assert.equal(precisaResetar(undefined, "2026-12-02"), true);
});

test("resetarDemo: mexer na demo e resetar volta ao seed, com auditoria vazia", () => {
  const db = demo();
  const original = contagens(db);
  db.prepare("INSERT INTO locais (nome, tipo, status) VALUES ('Mexido', 'pasto', 'ativo')").run();
  db.prepare("INSERT INTO auditoria (data_hora, usuario, acao, entidade, registro_id, mudancas) VALUES (?, 'admin', 'criado', 'local', 1, '[]')").run(`${HOJE}T10:00:00.000Z`);
  db.prepare("UPDATE animais SET nome = 'Trocado' WHERE id = 1").run();
  resetarDemo(db, HOJE);
  assert.deepEqual(contagens(db), original);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM auditoria").get().n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM animais WHERE nome = 'Trocado'").get().n, 0);
  // Dia novo: a data de referência acompanha.
  resetarDemo(db, "2026-12-03");
  assert.equal(db.prepare("SELECT data_referencia FROM fazenda").get().data_referencia, "2026-12-03");
  db.close();
});

test("resetarDemo recusa o banco do cliente (ficticio = 0) e não toca em nada", () => {
  const cliente = abrirBanco(":memory:");
  prepararCliente(cliente, HOJE);
  cliente.prepare("INSERT INTO locais (nome, tipo, status) VALUES ('Pasto real', 'pasto', 'ativo')").run();
  const antes = contagens(cliente);
  assert.throws(() => resetarDemo(cliente, HOJE), /cliente/);
  assert.deepEqual(contagens(cliente), antes);
  assert.equal(cliente.prepare("SELECT nome FROM locais").get().nome, "Pasto real");
  cliente.close();
});

test("agendarResetDemo: só reseta quando muda o dia, só a demo; o timer não segura o processo", async () => {
  const db = demo();
  const cliente = abrirBanco(":memory:");
  prepararCliente(cliente, HOJE);
  cliente.prepare("INSERT INTO locais (nome, tipo, status) VALUES ('Pasto real', 'pasto', 'ativo')").run();
  const antesCliente = contagens(cliente);
  let dia = HOJE;
  db.prepare("INSERT INTO locais (nome, tipo, status) VALUES ('Mexido', 'pasto', 'ativo')").run();
  const timer = agendarResetDemo({ dbDemo: db, hoje: () => dia, intervaloMs: 10 });
  try {
    assert.equal(timer.hasRef(), false, "unref");
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM locais WHERE nome = 'Mexido'").get().n, 1, "mesmo dia: não mexe");
    dia = "2026-12-03";
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM locais WHERE nome = 'Mexido'").get().n, 0, "virou o dia: voltou ao original");
    assert.equal(db.prepare("SELECT data_referencia FROM fazenda").get().data_referencia, "2026-12-03");
    assert.deepEqual(contagens(cliente), antesCliente, "cliente intacto");
  } finally {
    clearInterval(timer);
    db.close();
    cliente.close();
  }
});
