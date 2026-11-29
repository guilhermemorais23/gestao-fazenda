import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { PASTA_DADOS, CAMINHO_PADRAO, caminhoDeResetPermitido } from "../src/db/caminho.mjs";

test("caminho padrão do banco fica em app/api/data/fazenda-demo.db", () => {
  assert.equal(path.basename(CAMINHO_PADRAO), "fazenda-demo.db");
  assert.equal(path.dirname(CAMINHO_PADRAO), PASTA_DADOS);
  assert.equal(path.basename(PASTA_DADOS), "data");
  assert.equal(path.basename(path.dirname(PASTA_DADOS)), "api");
});

test("reset aceita só arquivo .db dentro de app/api/data/", () => {
  assert.equal(caminhoDeResetPermitido(CAMINHO_PADRAO), true);
  assert.equal(caminhoDeResetPermitido(path.join(PASTA_DADOS, "outra.db")), true);
});

test("reset recusa caminho fora de app/api/data/ ou que não seja .db", () => {
  const recusados = [
    path.join(PASTA_DADOS, "..", "src", "app.mjs"),
    path.join(PASTA_DADOS, "..", "fazenda-demo.db"),
    path.join(PASTA_DADOS, "sub", "..", "..", "x.db"),
    path.join(PASTA_DADOS, "sub", "x.db"),
    path.join(PASTA_DADOS, ".gitkeep"),
    path.join(PASTA_DADOS, "notas.txt"),
    PASTA_DADOS,
    "C:\\Windows\\System32\\x.db",
    "/etc/x.db",
    ":memory:",
    "",
    undefined,
  ];
  for (const c of recusados) assert.equal(caminhoDeResetPermitido(c), false, String(c));
});
