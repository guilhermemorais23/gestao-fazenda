// v1.1.0: "Bem-vindo! Como gostaria de ser chamado?" — o nome é perguntado uma vez e fica guardado.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, entrarComo } from "./apoio.mjs";

after(fecharTodos);

test("nome escolhido: começa sem, admin e campo definem o próprio, fica guardado e entra na auditoria", async () => {
  const s = await subir({ auth: true });
  const admin = await entrarComo(s, "admin", "fazenda-admin");
  let r = await get(s, "/api/sessao", admin);
  assert.equal(r.corpo.usuario.nomeDefinido, false, "primeiro acesso: ainda não escolheu");

  r = await enviar(s, "PUT", "/api/eu/nome", { nome: "  Guilherme   M. " }, "application/json", admin);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.nome, "Guilherme M.");
  r = await get(s, "/api/sessao", admin);
  assert.equal(r.corpo.usuario.nome, "Guilherme M.");
  assert.equal(r.corpo.usuario.nomeDefinido, true, "não pergunta de novo");

  // O perfil Campo também escolhe o próprio nome (é a exceção às restrições de cadastro dele).
  const campo = await entrarComo(s, "campo", "fazenda-campo");
  r = await enviar(s, "PUT", "/api/eu/nome", { nome: "Zé" }, "application/json", campo);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  r = await get(s, "/api/sessao", campo);
  assert.equal(r.corpo.usuario.nome, "Zé");
  assert.equal(r.corpo.usuario.nomeDefinido, true);
  r = await get(s, "/api/sessao", admin);
  assert.equal(r.corpo.usuario.nome, "Guilherme M.", "cada um troca só o próprio nome");

  const aud = s.db.prepare("SELECT usuario, entidade, mudancas FROM auditoria WHERE entidade = 'usuario' ORDER BY id").all();
  assert.equal(aud.length, 2);
  assert.equal(aud[0].usuario, "admin");
  assert.equal(JSON.parse(aud[0].mudancas).nome.depois, "Guilherme M.");
});

test("nome escolhido: recusa vazio, longo, com < > e sem login", async () => {
  const s = await subir({ auth: true });
  const admin = await entrarComo(s, "admin", "fazenda-admin");
  for (const nome of ["", "   ", "x".repeat(41), "<b>oi</b>", 42, null]) {
    const r = await enviar(s, "PUT", "/api/eu/nome", { nome }, "application/json", admin);
    assert.equal(r.status, 400, `aceitou ${JSON.stringify(nome)}`);
  }
  const r = await get(s, "/api/sessao", admin);
  assert.equal(r.corpo.usuario.nomeDefinido, false, "nada foi gravado");
  assert.equal((await enviar(s, "PUT", "/api/eu/nome", { nome: "Ana" })).status, 401);
});
