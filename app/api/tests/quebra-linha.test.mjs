// Campos de uma linha só recusam \r e \n (cada um com a mensagem no próprio campo);
// observações continuam aceitando quebra de linha.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, enviar, dados } from "./apoio.mjs";

after(fecharTodos);

const MSG = /uma linha só/;
const LOTE = { nome: "Engorda 2027", especie: "bovino", objetivo: "engorda", dataFormacao: "2026-11-15", localId: 1, responsavel: "Carlos" };
const LOCAL = { nome: "Pasto 3", tipo: "pasto" };
const ANIMAL = { especie: "bovino", sexo: "M", categoria: "bezerro", origem: "nascimento", nascimento: "2026-12-01", dataEntrada: "2026-12-01", localId: 1 };

function recusado(r, campos) {
  assert.equal(r.status, 400, JSON.stringify(r.corpo));
  assert.deepEqual(Object.keys(r.corpo.campos).sort(), [...campos].sort(), JSON.stringify(r.corpo.campos));
  for (const k of campos) assert.match(r.corpo.campos[k], MSG, k);
}

test("lote: nome e responsável com quebra de linha são recusados; observações aceitam", async () => {
  const s = await subir();
  recusado(await enviar(s, "POST", "/api/lotes", { ...LOTE, nome: "Engorda\n2027", responsavel: "Car\rlos" }), ["nome", "responsavel"]);
  recusado(await enviar(s, "POST", "/api/lotes", { ...LOTE, responsavel: "Car\r\nlos" }), ["responsavel"]);
  recusado(await enviar(s, "PUT", "/api/lotes/3", { nome: "Ovinos\nnovo" }), ["nome"]);
  const ok = await enviar(s, "POST", "/api/lotes", { ...LOTE, observacoes: "linha 1\nlinha 2" });
  assert.equal(ok.status, 201, JSON.stringify(ok.corpo));
});

test("local: nome com quebra de linha é recusado; observações aceitam", async () => {
  const s = await subir();
  recusado(await enviar(s, "POST", "/api/locais", { ...LOCAL, nome: "Pasto\n3" }), ["nome"]);
  const ok = await enviar(s, "POST", "/api/locais", { ...LOCAL, observacoes: "linha 1\r\nlinha 2" });
  assert.equal(ok.status, 201, JSON.stringify(ok.corpo));
});

test("transferência: motivo com quebra de linha é recusado", async () => {
  const s = await subir();
  const animais = dados.animais.filter((a) => a.lote_id === 3).map((a) => a.codigo);
  recusado(await enviar(s, "POST", "/api/movimentacoes", { animais, semLote: true, data: "2026-12-01", motivo: "venda\nfutura" }), ["motivo"]);
  const ok = await enviar(s, "POST", "/api/movimentacoes", { animais, semLote: true, data: "2026-12-01", motivo: "venda futura" });
  assert.equal(ok.status, 201, JSON.stringify(ok.corpo));
});

test("animal: nome, raça e brinco com quebra de linha são recusados; observações aceitam", async () => {
  const s = await subir();
  recusado(await enviar(s, "POST", "/api/animais", { ...ANIMAL, nome: "Mi\nmoso", raca: "Nelore\rX", brinco: "AB\n1" }), ["nome", "raca", "brinco"]);
  const ok = await enviar(s, "POST", "/api/animais", { ...ANIMAL, nome: "Mimoso", observacoes: "linha 1\nlinha 2" });
  assert.equal(ok.status, 201, JSON.stringify(ok.corpo));
});
