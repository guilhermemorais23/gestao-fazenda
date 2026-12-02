// Login com 2 perfis (Parte 8): sessão em cookie HttpOnly, permissões do Campo, Host/Origin.
import { test, after } from "node:test";
import http from "node:http";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, entrarComo, contar } from "./apoio.mjs";
import { conferirSenha, hashSenha, hostLocal, origemLocal, podeAcessar } from "../src/auth.mjs";

after(fecharTodos);

test("senha: scrypt com sal, confere certo e recusa errada; o banco guarda só o hash", async () => {
  const h = hashSenha("abc");
  assert.match(h, /^scrypt\$16384\$/);
  assert.notEqual(h, hashSenha("abc"), "sal aleatório");
  assert.equal(conferirSenha("abc", h), true);
  assert.equal(conferirSenha("abd", h), false);
  assert.equal(conferirSenha("abc", "lixo"), false);
  const s = await subir({ auth: true });
  const u = s.db.prepare("SELECT login, perfil, senha_hash FROM usuarios ORDER BY id").all();
  assert.deepEqual(u.map((x) => [x.login, x.perfil]), [["admin", "administrador"], ["campo", "campo"]]);
  assert.ok(u.every((x) => !x.senha_hash.includes("fazenda-")));
});

test("sem sessão: 401 nas rotas; health e sessão respondem; login errado não diz qual campo errou", async () => {
  const s = await subir({ auth: true });
  assert.equal((await get(s, "/api/health")).status, 200);
  assert.equal((await get(s, "/api/animais")).status, 401);
  assert.equal((await get(s, "/api/sessao")).status, 401);
  const r1 = await enviar(s, "POST", "/api/login", { login: "admin", senha: "errada" });
  const r2 = await enviar(s, "POST", "/api/login", { login: "ninguem", senha: "errada" });
  assert.equal(r1.status, 401);
  assert.deepEqual(r1.corpo, r2.corpo);
  assert.equal((await enviar(s, "POST", "/api/login", "login=admin", "application/x-www-form-urlencoded")).status, 415);
});

test("admin: cookie HttpOnly SameSite=Lax, sessão, usuário na auditoria e logout derruba a sessão", async () => {
  const s = await subir({ auth: true });
  const r = await enviar(s, "POST", "/api/login", { login: "ADMIN ", senha: "fazenda-admin" });
  assert.equal(r.status, 200);
  assert.match(r.cookie, /^fazenda_sessao=[\w-]{40,}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=43200$/);
  const cookie = r.cookie.split(";")[0];
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM sessoes WHERE token_hash = ?", cookie.split("=")[1]), 0, "o token não fica no banco");
  const sessao = await get(s, "/api/sessao", cookie);
  assert.equal(sessao.corpo.usuario.perfil, "administrador");
  const f = await enviar(s, "POST", "/api/equipe", { nome: "Carlos (fictício)", funcao: "Vaqueiro" }, "application/json", cookie);
  assert.equal(f.status, 201);
  assert.equal(s.db.prepare("SELECT usuario FROM auditoria WHERE entidade = 'funcionario'").get().usuario, "admin");
  await enviar(s, "POST", "/api/logout", {}, "application/json", cookie);
  assert.equal((await get(s, "/api/animais", cookie)).status, 401);
});

test("campo: lê e registra o manejo do dia, mas não abre financeiro, vendas, compras, equipe nem cadastro", async () => {
  const s = await subir({ auth: true });
  const c = await entrarComo(s, "campo", "fazenda-campo");
  for (const rota of ["/api/financeiro", "/api/vendas", "/api/compras", "/api/fornecedores", "/api/equipe", "/api/relatorios/financeiro", "/api/relatorios/custos.csv"]) {
    assert.equal((await get(s, rota, c)).status, 403, rota);
  }
  for (const rota of ["/api/animais", "/api/dashboard", "/api/manejo/sanidade", "/api/atividades", "/api/alertas", "/api/relatorios/inventario"]) {
    assert.equal((await get(s, rota, c)).status, 200, rota);
  }
  assert.equal((await enviar(s, "POST", "/api/animais", { especie: "bovino" }, "application/json", c)).status, 403);
  assert.equal((await enviar(s, "POST", "/api/estoque/entradas", {}, "application/json", c)).status, 403);
  const rel = (await get(s, "/api/relatorios", c)).corpo.relatorios.map((r) => r.chave);
  assert.ok(!rel.includes("financeiro") && rel.includes("manejos"));
  const m = await enviar(s, "POST", "/api/manejo/sanidade", { tipo: "vacinacao", data: "2026-12-01", produto: "Vacina (teste)", animalCodigo: "BOI-001" }, "application/json", c);
  assert.equal(m.status, 201, JSON.stringify(m.corpo));
  assert.equal(s.db.prepare("SELECT usuario FROM eventos_sanitarios WHERE id = ?").get(m.corpo.id).usuario, "campo");
  // Ponto: só o próprio, mesmo mandando outro funcionário.
  const p = await enviar(s, "POST", "/api/ponto/meu", { funcionarioId: 1, data: "2026-12-02", entrada: "07:00", saida: "16:00" }, "application/json", c);
  assert.equal(p.status, 200, JSON.stringify(p.corpo));
  assert.equal(s.db.prepare("SELECT funcionario_id FROM ponto WHERE id = ?").get(p.corpo.id).funcionario_id, 2);
});

test("DNS rebinding: Host de fora dá 421; escrita com Origin de fora dá 403", async () => {
  assert.equal(hostLocal("127.0.0.1:4000"), true);
  assert.equal(hostLocal("localhost"), true);
  assert.equal(hostLocal("[::1]:3000"), true);
  assert.equal(hostLocal("fazenda.atacante.com"), false);
  assert.equal(hostLocal("127.0.0.1.nip.io"), false);
  assert.equal(origemLocal("http://localhost:3000"), true);
  assert.equal(origemLocal("https://evil.example"), false);
  assert.equal(origemLocal("null"), false);
  const s = await subir();
  // O fetch não deixa trocar o Host: vai pelo http do Node.
  const porta = s.server.address().port;
  const status = await new Promise((ok, falha) => {
    http.get({ host: "127.0.0.1", port: porta, path: "/api/animais", headers: { host: "evil.example" } }, (r) => {
      r.resume();
      ok(r.statusCode);
    }).on("error", falha);
  });
  assert.equal(status, 421);
  const origem = await fetch(`${s.base}/api/equipe`, { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body: "{}" });
  assert.equal(origem.status, 403);
});

test("permissões em função pura: admin tudo; campo lê lotes mas não cria", () => {
  const campo = { perfil: "campo" };
  assert.equal(podeAcessar({ perfil: "administrador" }, "POST", "/api/financeiro/lancamentos"), true);
  assert.equal(podeAcessar(campo, "GET", "/api/lotes/1"), true);
  assert.equal(podeAcessar(campo, "PUT", "/api/lotes/1"), false);
  assert.equal(podeAcessar(campo, "POST", "/api/lotes/1/pesagens"), true);
  assert.equal(podeAcessar(campo, "POST", "/api/movimentacoes"), true);
  assert.equal(podeAcessar(campo, "POST", "/api/estoque/consumos"), true);
});

test("campo: maiúscula, barra no fim e %XX não furam a permissão (revisão de segurança)", async () => {
  const s = await subir({ auth: true });
  const c = await entrarComo(s, "campo", "fazenda-campo");
  for (const rota of ["/api/FINANCEIRO", "/api/Financeiro/opcoes", "/api/Vendas", "/api/Equipe", "/api/relatorios/financeiro/", "/api/relatorios/financeiro.csv/", "/api/relatorios/financeiro%2Ecsv", "/api/relatorios/financeir%6F", "/api/relatorios/custos/", "/api/relatorios/%E0%A4%A"]) {
    assert.equal((await get(s, rota, c)).status, 403, rota);
  }
  for (const rota of ["/api/animais/", "/api/Animais", "/api/LOTES", "/api/lotes/", "/api/Locais", "/api/estoque/Produtos", "/api/Entradas", "/api/Equipe/ponto"]) {
    assert.equal((await enviar(s, "POST", rota, {}, "application/json", c)).status, 403, rota);
  }
});

test("permissões em função pura: caminho é normalizado antes de comparar", () => {
  const campo = { perfil: "campo" };
  assert.equal(podeAcessar(campo, "GET", "/api/FINANCEIRO/"), false);
  assert.equal(podeAcessar(campo, "GET", "/api/relatorios/custos%2ecsv"), false);
  assert.equal(podeAcessar(campo, "GET", "/api/%zz"), false);
  assert.equal(podeAcessar(campo, "POST", "/api/Lotes//"), false);
  assert.equal(podeAcessar(campo, "GET", "/api/Lotes/"), true);
});

test("freio do login conta por login: erro de um não trava o outro, e o login certo zera", async () => {
  const s = await subir({ auth: true });
  for (let i = 0; i < 10; i++) {
    assert.equal((await enviar(s, "POST", "/api/login", { login: "admin", senha: "errada" })).status, 401);
  }
  assert.equal((await enviar(s, "POST", "/api/login", { login: "admin", senha: "errada" })).status, 429, "senha errada com o freio ligado");
  assert.equal((await enviar(s, "POST", "/api/login", { login: "admin", senha: "fazenda-admin" })).status, 200, "a senha certa entra mesmo com o freio (ninguém trava o admin de fora)");
  assert.equal((await enviar(s, "POST", "/api/login", { login: "campo", senha: "fazenda-campo" })).status, 200);
  for (let i = 0; i < 9; i++) await enviar(s, "POST", "/api/login", { login: "campo", senha: "errada" });
  assert.equal((await enviar(s, "POST", "/api/login", { login: "campo", senha: "fazenda-campo" })).status, 200);
  assert.equal((await enviar(s, "POST", "/api/login", { login: "campo", senha: "errada" })).status, 401, "a conta zerou com o login certo");
});
