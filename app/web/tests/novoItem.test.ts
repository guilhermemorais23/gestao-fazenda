import { test } from "node:test";
import assert from "node:assert/strict";
import { TIPOS_LOCAL_ANIMAL, corpoNovoLocal, corpoNovoLote, destinoSeguro, hrefNovo, lerCriado, voltarDoCadastro } from "../lib/novoItem.ts";

test("novo local: nome aparado e tipo que recebe animal", () => {
  assert.deepEqual(corpoNovoLocal("  Pasto   do Rio ", "pasto"), { corpo: { nome: "Pasto do Rio", tipo: "pasto" } });
  assert.ok("erro" in corpoNovoLocal("   ", "pasto"));
  assert.ok("erro" in corpoNovoLocal("x".repeat(61), "pasto"));
  assert.ok("erro" in corpoNovoLocal("Galpão", "deposito"), "depósito não recebe animal");
  assert.ok(!TIPOS_LOCAL_ANIMAL.some((t) => t.valor === "deposito"));
});

test("novo lote: precisa de espécie, local e objetivo", () => {
  assert.deepEqual(corpoNovoLote(" Engorda 1 ", "engorda", "bovino", "3"), { corpo: { nome: "Engorda 1", especie: "bovino", objetivo: "engorda", localId: 3 } });
  assert.match((corpoNovoLote("L", "engorda", null, "3") as { erro: string }).erro, /espécie/);
  assert.match((corpoNovoLote("L", "engorda", "bovino", "") as { erro: string }).erro, /local/);
  assert.ok("erro" in corpoNovoLote("L", "qualquer", "bovino", "3"));
  assert.ok("erro" in corpoNovoLote("", "engorda", "bovino", "3"));
});

test("resposta da criação: 201 com id, ou a mensagem da API", () => {
  assert.deepEqual(lerCriado(201, { id: 7 }), { id: 7 });
  assert.deepEqual(lerCriado(400, { erro: "Confira", campos: { nome: "Já existe um local chamado Pasto." } }), { erro: "Já existe um local chamado Pasto." });
  assert.deepEqual(lerCriado(403, { erro: "Sem permissão." }), { erro: "Sem permissão." });
  assert.ok("erro" in lerCriado(500, null));
});

test("botão +: leva ao cadastro com a volta, e a volta só aceita caminho deste site", () => {
  assert.equal(hrefNovo("local", "/lotes/novo"), "/locais/novo?voltar=%2Flotes%2Fnovo");
  assert.equal(hrefNovo("produto", "/estoque/consumo?x=1"), "/estoque/produtos/novo?voltar=%2Festoque%2Fconsumo%3Fx%3D1");
  assert.equal(hrefNovo("lote", "https://evil.com"), "/lotes/novo");
  for (const ruim of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "", null, "/x\n"]) {
    assert.equal(destinoSeguro(ruim), null, String(ruim));
  }
  assert.equal(voltarDoCadastro("?voltar=%2Fanimais%2Fnovo"), "/animais/novo");
  assert.equal(voltarDoCadastro("?voltar=%2F%2Fevil.com"), null);
  assert.equal(voltarDoCadastro(""), null);
});
