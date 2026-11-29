import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PASTA_DADOS } from "../src/db/caminho.mjs";

const SERVER = fileURLToPath(new URL("../src/server.mjs", import.meta.url));

function subir(dbPath) {
  return spawnSync(process.execPath, [SERVER], {
    env: { ...process.env, DB_PATH: dbPath, PORT_API: "4100" },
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
