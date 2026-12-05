// Login da demo (Parte 8): 2 perfis, senha com scrypt, sessão em tabela e cookie HttpOnly.
// Também a checagem de Host/Origin contra DNS rebinding.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const COOKIE_SESSAO = "fazenda_sessao";
export const HORAS_SESSAO = 12;
export const PERFIS = [
  { valor: "administrador", rotulo: "Administrador" },
  { valor: "campo", rotulo: "Campo/Operador" },
];
// Dados fictícios: as senhas da demo aparecem na tela de login.
export const USUARIOS_DEMO = [
  { login: "admin", nome: "Marina Alves (fictícia)", perfil: "administrador", senha: "fazenda-admin", funcionarioId: 1 },
  { login: "campo", nome: "João Batista (fictício)", perfil: "campo", senha: "fazenda-campo", funcionarioId: 2 },
];

const N = 16384;
export function hashSenha(senha, sal = randomBytes(16)) {
  const h = scryptSync(senha, sal, 32, { N, r: 8, p: 1 });
  return ["scrypt", N, sal.toString("base64"), h.toString("base64")].join("$");
}

export function conferirSenha(senha, guardado) {
  const [alg, n, sal, h] = String(guardado).split("$");
  if (alg !== "scrypt" || Number(n) !== N || !sal || !h) return false;
  const esperado = Buffer.from(h, "base64");
  const calc = scryptSync(senha, Buffer.from(sal, "base64"), esperado.length, { N, r: 8, p: 1 });
  return calc.length === esperado.length && timingSafeEqual(calc, esperado);
}

// O hash custa ~50 ms: calculado uma vez por processo (o sal é aleatório nesse momento).
let hashesDemo = null;
let hashFalso = null;
// senhas = { admin, campo } do ambiente (servidor, Parte 10); sem elas, as senhas de demo.
export function criarUsuariosDemo(db, senhas = null) {
  const hashes = senhas ? USUARIOS_DEMO.map((u) => hashSenha(senhas[u.login])) : (hashesDemo ??= USUARIOS_DEMO.map((u) => hashSenha(u.senha)));
  const ins = db.prepare("INSERT INTO usuarios (login, nome, perfil, senha_hash, funcionario_id) VALUES (?, ?, ?, ?, ?)");
  const temFunc = db.prepare("SELECT 1 AS x FROM funcionarios WHERE id = ?");
  USUARIOS_DEMO.forEach((u, i) => ins.run(u.login, u.nome, u.perfil, hashes[i], temFunc.get(u.funcionarioId) ? u.funcionarioId : null));
}

// Servidor (Parte 10), a cada subida: quem não confere com a senha do ambiente recebe o hash
// novo, perde as sessões e ganha uma linha na auditoria (sem a senha). Devolve os logins trocados.
export function sincronizarSenhas(db, senhas, agoraIso) {
  const trocados = [];
  db.exec("BEGIN");
  try {
    for (const { login } of USUARIOS_DEMO) {
      const senha = senhas?.[login];
      if (typeof senha !== "string" || senha === "") continue;
      const u = db.prepare("SELECT id, senha_hash FROM usuarios WHERE login = ?").get(login);
      if (!u || conferirSenha(senha, u.senha_hash)) continue;
      db.prepare("UPDATE usuarios SET senha_hash = ? WHERE id = ?").run(hashSenha(senha), u.id);
      db.prepare("DELETE FROM sessoes WHERE usuario_id = ?").run(u.id);
      db.prepare("INSERT INTO auditoria (data_hora, usuario, acao, entidade, registro_id, mudancas) VALUES (?, ?, ?, ?, ?, ?)").run(
        agoraIso,
        "sistema",
        "editado",
        "usuario",
        u.id,
        JSON.stringify([{ campo: "senha", antes: null, depois: "senha trocada pelo ambiente" }]),
      );
      trocados.push(login);
    }
    db.exec("COMMIT");
  } catch (err) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw err;
  }
  return trocados;
}

const sha = (t) => createHash("sha256").update(t).digest("hex");

export function lerCookie(cabecalho, nome) {
  for (const parte of String(cabecalho ?? "").split(";")) {
    const i = parte.indexOf("=");
    if (i > 0 && parte.slice(0, i).trim() === nome) return parte.slice(i + 1).trim();
  }
  return null;
}

// nomeDefinido (v1.1.0): o usuário já respondeu "Como gostaria de ser chamado?".
const publico = (u) => ({ login: u.login, nome: u.nome, perfil: u.perfil, funcionarioId: u.funcionario_id ?? null, nomeDefinido: Boolean(u.definido) });
const DEFINIDO = "(SELECT 1 FROM nome_escolhido n WHERE n.usuario_id = u.id) AS definido";

// ---------- Nome escolhido (v1.1.0) ----------

// A tabela nome_escolhido é criada em db/abrir.mjs ao abrir qualquer banco.
export const MAX_NOME_USUARIO = 40;

/** O próprio usuário escolhe como quer ser chamado. { ok, usuario } ou { ok: false, erro }. */
export function definirNome(db, login, nomeCru, agoraIso) {
  if (typeof nomeCru !== "string") return { ok: false, erro: "Escreva como gostaria de ser chamado." };
  const nome = nomeCru.replace(/\s+/g, " ").trim();
  if (!nome) return { ok: false, erro: "Escreva como gostaria de ser chamado." };
  if (nome.length > MAX_NOME_USUARIO) return { ok: false, erro: `Use até ${MAX_NOME_USUARIO} caracteres.` };
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f<>]/.test(nome)) return { ok: false, erro: "Use só letras, números e pontuação simples." };
  const u = db.prepare("SELECT id, nome FROM usuarios WHERE login = ? AND ativo = 1").get(login);
  if (!u) return { ok: false, erro: "Usuário não encontrado." };
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE usuarios SET nome = ? WHERE id = ?").run(nome, u.id);
    db.prepare("INSERT OR REPLACE INTO nome_escolhido (usuario_id, escolhido_em) VALUES (?, ?)").run(u.id, agoraIso);
    db.prepare("INSERT INTO auditoria (data_hora, usuario, acao, entidade, registro_id, mudancas) VALUES (?, ?, ?, ?, ?, ?)").run(
      agoraIso,
      login,
      "editado",
      "usuario",
      u.id,
      JSON.stringify({ nome: { antes: u.nome, depois: nome } }),
    );
    db.exec("COMMIT");
  } catch (err) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw err;
  }
  return { ok: true, nome };
}

/** Login: { ok, token, usuario } ou { ok: false }. Mesmo erro para login e senha errados. */
export function entrar(db, login, senha, agoraIso) {
  if (typeof login !== "string" || typeof senha !== "string" || login.length > 30 || senha.length > 200) return { ok: false };
  const u = db.prepare(`SELECT u.id, u.login, u.nome, u.perfil, u.senha_hash, u.funcionario_id, u.ativo, ${DEFINIDO} FROM usuarios u WHERE u.login = ?`).get(login.trim().toLowerCase());
  // Sem usuário, confere contra um hash qualquer para o tempo de resposta não entregar quem existe.
  hashFalso ??= hashSenha("senha-que-nao-existe");
  const ok = conferirSenha(senha, u ? u.senha_hash : hashFalso) && Boolean(u);
  if (!ok || !u.ativo) return { ok: false };
  const token = randomBytes(32).toString("base64url");
  const expira = new Date(Date.parse(agoraIso) + HORAS_SESSAO * 3600_000).toISOString();
  db.prepare("DELETE FROM sessoes WHERE expira_em <= ?").run(agoraIso);
  db.prepare("INSERT INTO sessoes (token_hash, usuario_id, criada_em, expira_em) VALUES (?, ?, ?, ?)").run(sha(token), u.id, agoraIso, expira);
  return { ok: true, token, usuario: publico(u) };
}

export function usuarioDaSessao(db, token, agoraIso) {
  if (!token || token.length > 100) return null;
  const u = db
    .prepare(
      `SELECT u.login, u.nome, u.perfil, u.funcionario_id, u.ativo, ${DEFINIDO} FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
        WHERE s.token_hash = ? AND s.expira_em > ?`,
    )
    .get(sha(token), agoraIso);
  return u && u.ativo ? publico(u) : null;
}

export function sair(db, token) {
  if (token) db.prepare("DELETE FROM sessoes WHERE token_hash = ?").run(sha(token));
}

// seguro = servidor atrás de HTTPS (Parte 10): acrescenta Secure. No local em http, não pode.
export function cookieSessao(token, { apagar = false, seguro = false } = {}) {
  const base = `${COOKIE_SESSAO}=${apagar ? "" : token}; Path=/; HttpOnly; SameSite=Lax`;
  const cookie = apagar ? `${base}; Max-Age=0` : `${base}; Max-Age=${HORAS_SESSAO * 3600}`;
  return seguro ? `${cookie}; Secure` : cookie;
}

// ---------- Modo demonstração (Parte 11) ----------

// "cliente" = a fazenda do cliente (padrão fechado); "demo" = Fazenda Horizonte fictícia.
export const COOKIE_MODO = "fazenda_modo";
export const MODOS = ["cliente", "demo"];

/** Só o valor exato "demo" vira demo; qualquer outro (ou nenhum) é a fazenda do cliente. */
export function lerModo(cabecalhoCookie) {
  return lerCookie(cabecalhoCookie, COOKIE_MODO) === "demo" ? "demo" : "cliente";
}

/** Set-Cookie do modo. O valor sai sempre da lista fixa, nunca do que o navegador mandou. */
export function cookieModo(valor, { apagar = false, seguro = false } = {}) {
  const v = apagar ? "" : MODOS.includes(valor) ? valor : "cliente";
  const base = `${COOKIE_MODO}=${v}; Path=/; HttpOnly; SameSite=Lax`;
  const cookie = apagar ? `${base}; Max-Age=0` : `${base}; Max-Age=${HORAS_SESSAO * 3600}`;
  return seguro ? `${cookie}; Secure` : cookie;
}

// ---------- Permissões (D4) ----------

// Campo não abre nada disto (qualquer método).
const SO_ADMIN = [
  /^\/api\/financeiro(\/|$)/,
  /^\/api\/vendas(\/|$)/,
  /^\/api\/compras(\/|$)/,
  /^\/api\/fornecedores(\/|$)/,
  /^\/api\/equipe(\/|$)/,
  /^\/api\/relatorios\/(financeiro|custos)(\.csv)?$/,
];
// Campo não grava nestes (pode ler).
const ESCRITA_ADMIN = [/^\/api\/animais$/, /^\/api\/animais\/[^/]+$/, /^\/api\/entradas(\/|$)/, /^\/api\/lotes$/, /^\/api\/lotes\/\d+$/, /^\/api\/locais(\/|$)/, /^\/api\/estoque\/(entradas|produtos)(\/|$)/, /^\/api\/categorias(\/|$)/];

// O Express casa rota sem diferenciar maiúsculas, aceita barra no fim e decodifica %XX:
// a checagem compara o caminho na mesma forma ("/api/Financeiro/" = "/api/financeiro").
export function normalizarCaminho(caminho) {
  let c;
  try {
    c = decodeURIComponent(String(caminho));
  } catch {
    return null;
  }
  c = c.toLowerCase().replace(/\/+$/, "");
  return c === "" ? "/" : c;
}

export function podeAcessar(usuario, metodo, caminhoCru) {
  if (usuario.perfil === "administrador") return true;
  const caminho = normalizarCaminho(caminhoCru);
  if (caminho === null) return false;
  if (SO_ADMIN.some((r) => r.test(caminho))) return false;
  if (metodo !== "GET" && metodo !== "HEAD" && ESCRITA_ADMIN.some((r) => r.test(caminho))) return false;
  return true;
}

// ---------- Dinheiro escondido do perfil Campo (B1/B2) ----------

// Qualquer campo "...Centavos" vira null e o "(R$ ...)" some dos textos prontos (ex.: venda na
// linha do tempo). Aplicado a TODA resposta JSON de quem não é administrador.
const RE_REAIS_TEXTO = / ?\(R\$[^)]*\)/g;
export function semDinheiro(valor, chave = "") {
  if (Array.isArray(valor)) return valor.map((v) => semDinheiro(v));
  if (valor && typeof valor === "object") {
    const r = {};
    for (const [k, v] of Object.entries(valor)) r[k] = /Centavos$/.test(k) && (typeof v === "number" || v === null) ? null : semDinheiro(v, k);
    return r;
  }
  if (typeof valor === "string" && (chave === "texto" || chave === "titulo")) return valor.replace(RE_REAIS_TEXTO, "");
  return valor;
}

/** O perfil vê valores em R$? Só o administrador. */
export const veDinheiro = (usuario) => !usuario || usuario.perfil === "administrador";

// ---------- Host/Origin (DNS rebinding) ----------

const HOSTS_LOCAIS = new Set(["127.0.0.1", "localhost", "[::1]"]);
// extras = hosts exatos do servidor (FAZENDA_HOSTS, já validados por lerConfig). Sem curinga.
export function hostPermitido(host, extras = []) {
  if (typeof host !== "string" || host.length > 100) return false;
  const m = /^(\[[0-9a-f:]+\]|[a-z0-9.-]+)(?::(\d{1,5}))?$/i.exec(host.trim());
  if (!m) return false;
  const nome = m[1].toLowerCase();
  return HOSTS_LOCAIS.has(nome) || extras.includes(nome);
}

export const hostLocal = (host) => hostPermitido(host, []);

// Locais: http ou https. Host extra (servidor com HTTPS): só https.
export function origemPermitida(origin, extras = []) {
  try {
    const u = new URL(origin);
    if ((u.protocol === "http:" || u.protocol === "https:") && hostLocal(u.host)) return true;
    return u.protocol === "https:" && hostPermitido(u.host, extras);
  } catch {
    return false;
  }
}

export const origemLocal = (origin) => origemPermitida(origin, []);

export function criarChecarHost(extras = []) {
  return function checarHost(req, res, next) {
    if (!hostPermitido(req.headers.host, extras)) {
      res.status(421).json({ erro: "Host não permitido." });
      return;
    }
    const origin = req.headers.origin;
    if (req.method !== "GET" && req.method !== "HEAD" && origin !== undefined && !origemPermitida(origin, extras)) {
      res.status(403).json({ erro: "Origem não permitida." });
      return;
    }
    next();
  };
}

// Só os hosts locais (padrão de hoje).
export const checarHost = criarChecarHost([]);
