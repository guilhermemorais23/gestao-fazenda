// Parte 10: script de entrada do servidor (app/scripts/start.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const START = fileURLToPath(new URL("../../scripts/start.mjs", import.meta.url));

test("start recusa PORT inválida antes de subir qualquer processo", () => {
  for (const porta of ["abc", "0", "70000", "3000;rm", "08080"]) {
    const r = spawnSync(process.execPath, [START], { env: { ...process.env, PORT: porta }, encoding: "utf8", timeout: 10_000 });
    assert.equal(r.status, 1, porta);
    assert.match(r.stderr, /\[start\] PORT inválida/, porta);
    assert.doesNotMatch(r.stdout, /site em/, porta);
  }
});
