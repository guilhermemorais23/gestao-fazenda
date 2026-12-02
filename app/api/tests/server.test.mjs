import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PASTA_DADOS } from "../src/db/caminho.mjs";

const SERVER = fileURLToPath(new URL("../src/server.mjs", import.meta.url));

function subir(dbPath) {
  return spawnSync(process.execPath, [SERVER], {
    // Parte 11: o segundo banco (cliente) também é de teste; nunca o fazenda-cliente.db de verdade.
    env: { ...process.env, DB_PATH: dbPath, DB_PATH_CLIENTE: path.join(PASTA_DADOS, `parte10-cliente-${process.pid}.db`), PORT_API: "4100" },
    encoding: "utf8",
    timeout: 10_000,
  });
}

test("server recusa DB_PATH fora de app/api/data/ e não mexe no arquivo", () => {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "fazenda-dbpath-"));
  const alheio = path.join(pasta, "alheio.db");
  const outro = new DatabaseSync(alheio);
  outro.exec("CREATE TABLE importante (x INTEGER); INSERT INTO importante VALUES (42);");
  outro.close();
  try {
    const r = subir(alheio);
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /DB_PATH recusado/);
    assert.ok(r.stderr.includes(PASTA_DADOS), "a mensagem diz onde o banco pode ficar");
    assert.doesNotMatch(r.stdout, /ouvindo/);
    const conferir = new DatabaseSync(alheio);
    assert.deepEqual({ ...conferir.prepare("SELECT x FROM importante").get() }, { x: 42 }, "tabela do outro banco intacta");
    conferir.close();
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test("server recusa DB_PATH que escapa de app/api/data/ ou não é .db", () => {
  for (const c of [path.join(PASTA_DADOS, "..", "fazenda-demo.db"), path.join(PASTA_DADOS, "notas.txt"), ":memory:"]) {
    const r = subir(c);
    assert.equal(r.status, 1, c);
    assert.match(r.stderr, /DB_PATH recusado/, c);
  }
});

// ---------- Parte 10: subida em modo servidor ----------

test("server em produção sem senha no ambiente sai com código 1 e diz o que falta", () => {
  const db = path.join(PASTA_DADOS, `parte10-sem-senha-${process.pid}.db`);
  const cliente = path.join(PASTA_DADOS, `parte10-sem-senha-cliente-${process.pid}.db`);
  const env = { ...process.env, FAZENDA_PRODUCAO: "sim", PORT_API: "0", DB_PATH: db, DB_PATH_CLIENTE: cliente };
  delete env.SENHA_ADMIN;
  delete env.SENHA_CAMPO;
  const r = spawnSync(process.execPath, [SERVER], { env, encoding: "utf8", timeout: 10_000 });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /\[api\] SENHA_ADMIN ausente/);
  assert.doesNotMatch(r.stdout, /ouvindo/);
  assert.equal(existsSync(db), false, "nem chega a abrir o banco");
  assert.equal(existsSync(cliente), false);
});

test("server em produção: senhas do ambiente, domínio extra e cookie Secure", async () => {
  const senhas = { admin: randomBytes(12).toString("base64url"), campo: randomBytes(12).toString("base64url") };
  const db = path.join(PASTA_DADOS, `parte10-server-${process.pid}.db`);
  const cliente = path.join(PASTA_DADOS, `parte10-server-cliente-${process.pid}.db`);
  const filho = spawn(process.execPath, [SERVER], {
    env: { ...process.env, FAZENDA_PRODUCAO: "sim", FAZENDA_HOSTS: "x.up.railway.app", SENHA_ADMIN: senhas.admin, SENHA_CAMPO: senhas.campo, DB_PATH: db, DB_PATH_CLIENTE: cliente, PORT_API: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let saida = "";
  filho.stderr.on("data", (d) => (saida += d));
  try {
    const porta = await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`não subiu: ${saida}`)), 15_000);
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
    assert.ok(!saida.includes(senhas.admin) && !saida.includes(senhas.campo), "log sem senha");
    const login = (senha) =>
      fetch(`http://127.0.0.1:${porta}/api/login`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://x.up.railway.app" },
        body: JSON.stringify({ login: "admin", senha }),
      });
    assert.equal((await login("fazenda-admin")).status, 401);
    const ok = await login(senhas.admin);
    assert.equal(ok.status, 200);
    assert.match(ok.headers.get("set-cookie"), /; Secure$/);
  } finally {
    filho.kill();
    await new Promise((resolve) => (filho.exitCode !== null ? resolve() : filho.once("exit", resolve)));
    rmSync(db, { force: true });
    rmSync(cliente, { force: true });
  }
});
