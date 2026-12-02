// Apoio dos testes de rota (não é arquivo de teste: não termina em .test.mjs).
// Cada chamada de subir() dá um banco em memória novo com o seed da data fixa.
import assert from "node:assert/strict";
import { createApp } from "../src/app.mjs";
import { abrirBanco } from "../src/db/abrir.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";
import { aplicarSeed } from "../src/seed/aplicar.mjs";

export const HOJE = "2026-12-02";
export const AGORA = "2026-12-02T13:45:00.000Z";
export const dados = gerarDadosDemo(HOJE);

const servidores = [];

// auth: false (padrão) = rotas sem login, usuário "demo" (testes das Partes 1 a 7). auth: true = Parte 8.
// opcoes: o resto vai para o createApp (Parte 10: hostsExtras, cookieSeguro).
export async function subir({ auth = false, ...opcoes } = {}) {
  const db = abrirBanco(":memory:");
  aplicarSeed(db, dados);
  const server = createApp({ db, hoje: () => HOJE, agora: () => AGORA, auth, ...opcoes }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const s = { db, server, base: `http://127.0.0.1:${server.address().port}` };
  servidores.push(s);
  return s;
}

export async function fecharTodos() {
  for (const s of servidores.splice(0)) {
    await new Promise((resolve) => s.server.close(resolve));
    s.db.close();
  }
}

// cookie: sessão do login (Parte 8), quando o teste sobe com auth.
export async function get(s, caminho, cookie = null) {
  const res = await fetch(`${s.base}${caminho}`, { headers: cookie ? { cookie } : {} });
  const texto = await res.text();
  let corpo = null;
  try {
    corpo = JSON.parse(texto);
  } catch {
    corpo = texto;
  }
  return { status: res.status, corpo, headers: res.headers };
}

export async function enviar(s, metodo, caminho, corpo, tipo = "application/json", cookie = null) {
  const headers = tipo ? { "content-type": tipo } : {};
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${s.base}${caminho}`, {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });
  return { status: res.status, corpo: await res.json(), location: res.headers.get("location"), cookie: res.headers.get("set-cookie") };
}

export const cards = async (s, qs = "") => (await get(s, `/api/dashboard${qs}`)).corpo.cards;

// Invariante da Parte 4: o lote e o local atuais de cada animal são o destino da última
// movimentação dele; quem nunca foi movido fica com os do cadastro (nada a conferir).
export function conferirInvariante(db) {
  const errados = db
    .prepare(
      `SELECT a.codigo, a.lote_id, a.local_id, m.lote_destino_id, m.local_destino_id
         FROM animais a
         JOIN movimentacoes_animal m ON m.id = (
              SELECT m2.id FROM movimentacoes_animal m2 WHERE m2.animal_id = a.id ORDER BY m2.data DESC, m2.id DESC LIMIT 1)
        WHERE a.lote_id IS NOT m.lote_destino_id OR a.local_id IS NOT m.local_destino_id`,
    )
    .all();
  assert.deepEqual(errados, [], "lote/local atual = destino da última movimentação");
  // E a origem de cada movimentação é o destino da anterior (a cadeia não tem buraco).
  const quebrados = db
    .prepare(
      `SELECT m.id FROM movimentacoes_animal m
         JOIN movimentacoes_animal ant ON ant.id = (
              SELECT x.id FROM movimentacoes_animal x WHERE x.animal_id = m.animal_id
                 AND (x.data < m.data OR (x.data = m.data AND x.id < m.id)) ORDER BY x.data DESC, x.id DESC LIMIT 1)
        WHERE m.lote_origem_id IS NOT ant.lote_destino_id OR m.local_origem_id IS NOT ant.local_destino_id`,
    )
    .all();
  assert.deepEqual(quebrados, [], "origem de cada movimentação = destino da anterior");
}

export const contar = (db, sql, ...p) => db.prepare(sql).get(...p).n;

/** Entra com um usuário da demo e devolve o cookie "fazenda_sessao=...". */
export async function entrarComo(s, login, senha) {
  const r = await enviar(s, "POST", "/api/login", { login, senha });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  return r.cookie.split(";")[0];
}
