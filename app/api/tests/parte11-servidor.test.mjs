// Parte 11 (B6): servidor com dois bancos, backup único do banco antigo (D11) e "cliente:zerar".
// Os arquivos ficam em app/api/data com nomes de teste (pid) e são apagados no fim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abrirBanco, backupAntesDaParte11, VERSAO_ESQUEMA } from "../src/db/abrir.mjs";
import { CAMINHO_CLIENTE_PADRAO, CAMINHO_PADRAO, PASTA_DADOS } from "../src/db/caminho.mjs";
import { aplicarSeed, prepararCliente } from "../src/seed/aplicar.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";

const SERVER = fileURLToPath(new URL("../src/server.mjs", import.meta.url));
const ZERAR = fileURLToPath(new URL("../scripts/zerar-cliente.mjs", import.meta.url));
const AGORA_LOCAL = new Date(2026, 11, 2, 21, 7);
const senhaNova = () => randomBytes(12).toString("base64url");

test("caminho padrão do banco do cliente: app/api/data/fazenda-cliente.db, diferente do da demo", () => {
  assert.equal(path.basename(CAMINHO_CLIENTE_PADRAO), "fazenda-cliente.db");
  assert.equal(path.dirname(CAMINHO_CLIENTE_PADRAO), PASTA_DADOS);
  assert.notEqual(CAMINHO_CLIENTE_PADRAO, CAMINHO_PADRAO);
});

// Demo "do Railway": seed + (opcional) uma linha de auditoria (alguém mexeu), no esquema anterior.
function demoAntiga(arquivo, { mexida = true } = {}) {
  const db = abrirBanco(arquivo);
  aplicarSeed(db, gerarDadosDemo("2026-11-30"));
  if (mexida) {
    db.prepare("INSERT INTO auditoria (data_hora, usuario, acao, entidade, registro_id, mudancas) VALUES (?, 'admin', 'criado', 'animal', 1, '[]')").run("2026-12-01T10:00:00.000Z");
  }
  db.exec(`PRAGMA user_version = ${VERSAO_ESQUEMA - 1}`);
  db.close();
}
const auditorias = (arquivo) => {
  const db = new DatabaseSync(arquivo);
  try {
    return db.prepare("SELECT COUNT(*) AS n FROM auditoria").get().n;
  } finally {
    db.close();
  }
};

test("D11: demo com auditoria e sem banco do cliente -> cópia; cliente já existente ou demo sem mexida -> sem cópia", () => {
  const pasta = mkdtempSync(path.join(PASTA_DADOS, "p11-backup-"));
  try {
    const demo = path.join(pasta, "fazenda-demo.db");
    const cliente = path.join(pasta, "fazenda-cliente.db");
    demoAntiga(demo);
    const copia = backupAntesDaParte11({ caminhoDemo: demo, caminhoCliente: cliente, agora: AGORA_LOCAL });
    assert.equal(copia, path.join(pasta, "fazenda-demo-backup-parte11-20261202-2107.db"));
    assert.equal(auditorias(copia), 1, "a cópia tem o que foi mexido");
    assert.equal(auditorias(demo), 1, "o original não foi tocado");
    // Reinício no mesmo minuto: não quebra nem duplica.
    assert.equal(backupAntesDaParte11({ caminhoDemo: demo, caminhoCliente: cliente, agora: AGORA_LOCAL }), copia);
    assert.equal(readdirSync(pasta).filter((f) => f.includes("backup")).length, 1);

    // Com o banco do cliente já criado (segundo deploy em diante): nada de cópia.
    const db = abrirBanco(cliente);
    prepararCliente(db, "2026-12-02");
    db.close();
    assert.equal(backupAntesDaParte11({ caminhoDemo: demo, caminhoCliente: cliente, agora: new Date(2026, 11, 3, 8, 0) }), null);

    // Demo sem ninguém ter mexido, ou sem arquivo: nada de cópia.
    const limpa = path.join(pasta, "limpa.db");
    demoAntiga(limpa, { mexida: false });
    assert.equal(backupAntesDaParte11({ caminhoDemo: limpa, caminhoCliente: path.join(pasta, "outro.db"), agora: AGORA_LOCAL }), null);
    assert.equal(backupAntesDaParte11({ caminhoDemo: path.join(pasta, "nao-existe.db"), caminhoCliente: path.join(pasta, "outro.db"), agora: AGORA_LOCAL }), null);
    assert.equal(existsSync(path.join(pasta, "nao-existe.db")), false, "não cria arquivo");
    assert.equal(readdirSync(pasta).filter((f) => f.includes("backup")).length, 1);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

const nomes = (rotulo) => {
  const base = `p11-${rotulo}-${process.pid}`;
  return { demo: path.join(PASTA_DADOS, `${base}-demo.db`), cliente: path.join(PASTA_DADOS, `${base}-cliente.db`), base };
};
const apagarTudo = (base) => {
  for (const f of readdirSync(PASTA_DADOS)) if (f.startsWith(base)) rmSync(path.join(PASTA_DADOS, f), { force: true });
};

test("server recusa DB_PATH igual a DB_PATH_CLIENTE e DB_PATH_CLIENTE fora de app/api/data", () => {
  const { demo, base } = nomes("igual");
  try {
    const igual = spawnSync(process.execPath, [SERVER], { env: { ...process.env, DB_PATH: demo, DB_PATH_CLIENTE: demo.toUpperCase(), PORT_API: "0" }, encoding: "utf8", timeout: 10_000 });
    assert.equal(igual.status, 1, igual.stderr);
    assert.match(igual.stderr, /precisam ser diferentes/);
    const fora = spawnSync(process.execPath, [SERVER], { env: { ...process.env, DB_PATH: demo, DB_PATH_CLIENTE: path.join(PASTA_DADOS, "..", "x.db"), PORT_API: "0" }, encoding: "utf8", timeout: 10_000 });
    assert.equal(fora.status, 1);
    assert.match(fora.stderr, /DB_PATH_CLIENTE recusado/);
    assert.equal(existsSync(demo), false, "nenhum banco aberto");
  } finally {
    apagarTudo(base);
  }
});

function subirServidor(env) {
  const filho = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT_API: "0", ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let saida = "";
  filho.stderr.on("data", (d) => (saida += d));
  const pronto = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`não subiu: ${saida}`)), 20_000);
    filho.stdout.on("data", (d) => {
      saida += d;
      const m = /ouvindo em http:\/\/127\.0\.0\.1:(\d+)/.exec(saida);
      if (m) {
        clearTimeout(t);
        resolve(Number(m[1]));
      }
    });
    filho.on("exit", () => reject(new Error(`saiu: ${saida}`)));
  });
  const parar = async () => {
    filho.kill();
    await new Promise((r) => (filho.exitCode !== null ? r() : filho.once("exit", r)));
  };
  return { pronto, parar, saida: () => saida };
}

test("server em produção, primeiro deploy da Parte 11: cópia da demo antiga, cliente vazio com as senhas do ambiente, demo regravada", async () => {
  const { demo, cliente, base } = nomes("prod");
  const senhas = { admin: senhaNova(), campo: senhaNova() };
  demoAntiga(demo);
  const srv = subirServidor({ FAZENDA_PRODUCAO: "sim", FAZENDA_HOSTS: "x.up.railway.app", SENHA_ADMIN: senhas.admin, SENHA_CAMPO: senhas.campo, DB_PATH: demo, DB_PATH_CLIENTE: cliente });
  try {
    const porta = await srv.pronto;
    const saida = srv.saida();
    assert.ok(!saida.includes(senhas.admin) && !saida.includes(senhas.campo), "log sem senha");
    assert.match(saida, /se algo cadastrado era do cliente, está nesta cópia/);
    const copias = readdirSync(PASTA_DADOS).filter((f) => f.startsWith(`${base}-demo-backup-parte11-`));
    assert.equal(copias.length, 1, saida);
    assert.equal(auditorias(path.join(PASTA_DADOS, copias[0])), 1);

    const api = (caminho, { metodo = "GET", cookie, corpo } = {}) =>
      fetch(`http://127.0.0.1:${porta}${caminho}`, {
        method: metodo,
        headers: { ...(cookie ? { cookie } : {}), ...(corpo ? { "content-type": "application/json", origin: "https://x.up.railway.app" } : {}) },
        body: corpo ? JSON.stringify(corpo) : undefined,
      });
    const errada = await api("/api/login", { metodo: "POST", corpo: { login: "admin", senha: "fazenda-admin" } });
    assert.equal(errada.status, 401);
    await errada.text();
    const ok = await api("/api/login", { metodo: "POST", corpo: { login: "admin", senha: senhas.admin } });
    assert.equal(ok.status, 200);
    await ok.text();
    const sessao = ok.headers.getSetCookie()[0].split(";")[0];
    assert.match(ok.headers.getSetCookie()[0], /; Secure$/);
    const total = async (cookie) => (await (await api("/api/dashboard", { cookie })).json()).cards.animaisAtivos.total;
    assert.equal(await total(sessao), 0, "fazenda do cliente vazia");
    assert.ok((await total(`${sessao}; fazenda_modo=demo`)) > 0, "demo com o seed");
    const modo = await api("/api/modo", { metodo: "POST", cookie: sessao, corpo: { modo: "demo" } });
    assert.match(modo.headers.getSetCookie()[0], /^fazenda_modo=demo; .*; Secure$/);
    await modo.text();
  } finally {
    await srv.parar();
  }
  try {
    // A demo foi regravada (auditoria vazia, esquema atual) e o cliente só tem fazenda + usuários.
    const d = new DatabaseSync(demo);
    assert.equal(d.prepare("PRAGMA user_version").get().user_version, VERSAO_ESQUEMA);
    assert.equal(d.prepare("SELECT COUNT(*) AS n FROM auditoria").get().n, 0);
    assert.equal(d.prepare("SELECT COUNT(*) AS n FROM sessoes").get().n, 0, "sessões nunca na demo");
    d.close();
    const c = new DatabaseSync(cliente);
    assert.equal(c.prepare("SELECT ficticio FROM fazenda").get().ficticio, 0);
    assert.equal(c.prepare("SELECT COUNT(*) AS n FROM animais").get().n, 0);
    assert.equal(c.prepare("SELECT COUNT(*) AS n FROM sessoes").get().n, 1);
    c.close();
  } finally {
    apagarTudo(base);
  }
});

test("server: segunda subida não faz cópia de novo e o cadastro do cliente continua", async () => {
  const { demo, cliente, base } = nomes("again");
  try {
    const db = abrirBanco(cliente);
    prepararCliente(db, "2026-12-02");
    db.prepare("INSERT INTO locais (nome, tipo, status) VALUES ('Pasto real', 'pasto', 'ativo')").run();
    db.close();
    demoAntiga(demo);
    const srv = subirServidor({ FAZENDA_PRODUCAO: "sim", SENHA_ADMIN: senhaNova(), SENHA_CAMPO: senhaNova(), DB_PATH: demo, DB_PATH_CLIENTE: cliente });
    try {
      await srv.pronto;
    } finally {
      await srv.parar();
    }
    assert.equal(readdirSync(PASTA_DADOS).filter((f) => f.startsWith(base) && f.includes("backup")).length, 0);
    const c = new DatabaseSync(cliente);
    assert.equal(c.prepare("SELECT nome FROM locais").get().nome, "Pasto real");
    c.close();
  } finally {
    apagarTudo(base);
  }
});

test("cliente:zerar apaga só o banco do cliente; recusa em produção, fora de app/api/data e igual ao da demo", () => {
  const { demo, cliente, base } = nomes("zerar");
  try {
    for (const arq of [demo, cliente]) {
      const db = abrirBanco(arq);
      prepararCliente(db, "2026-12-02");
      db.close();
    }
    const rodar = (env) => spawnSync(process.execPath, [ZERAR], { env: { ...process.env, DB_PATH: demo, DB_PATH_CLIENTE: cliente, ...env }, encoding: "utf8", timeout: 10_000 });
    const prod = rodar({ FAZENDA_PRODUCAO: "sim" });
    assert.equal(prod.status, 1);
    assert.match(prod.stderr, /recusado/);
    assert.equal(existsSync(cliente), true);
    const fora = rodar({ DB_PATH_CLIENTE: path.join(PASTA_DADOS, "..", "x.db") });
    assert.equal(fora.status, 1);
    const igual = rodar({ DB_PATH_CLIENTE: demo });
    assert.equal(igual.status, 1);
    assert.equal(existsSync(demo), true, "a demo não é apagada");
    const ok = rodar({});
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(existsSync(cliente), false);
    assert.equal(existsSync(demo), true);
  } finally {
    apagarTudo(base);
  }
});
