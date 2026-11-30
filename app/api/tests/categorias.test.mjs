// "+ Nova categoria": criar, repetir (409), validar e usar nos cadastros e filtros.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir as subirApi, fecharTodos, get, enviar } from "./apoio.mjs";

after(fecharTodos);

async function subir() {
  const s = await subirApi();
  return { ...s, pedir: (metodo, caminho, corpo) => (metodo === "GET" ? get(s, caminho) : enviar(s, metodo, caminho, corpo)), fechar: () => {} };
}

test("categoria nova de produto: cria, aparece nas opções, vale no cadastro; repetida dá 409", async () => {
  const s = await subir();
  const r = await s.pedir("POST", "/api/categorias", { contexto: "produto", rotulo: "  Feno  " });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo.categoria, { valor: "Feno", rotulo: "Feno", extra: true });
  const op = (await s.pedir("GET", "/api/estoque/opcoes")).corpo;
  assert.ok(op.categorias.some((c) => c.valor === "Feno"));
  // Repetida (sem diferenciar maiúscula/acento) e igual a uma fixa: 409 com a existente.
  assert.equal((await s.pedir("POST", "/api/categorias", { contexto: "produto", rotulo: "feno" })).status, 409);
  const fixa = await s.pedir("POST", "/api/categorias", { contexto: "produto", rotulo: "racao" });
  assert.equal(fixa.status, 409);
  assert.equal(fixa.corpo.categoria.valor, "racao");
  const p = await s.pedir("POST", "/api/estoque/produtos", { nome: "Feno de tifton", categoria: "Feno", unidade: "kg", estoqueMinimo: 0 });
  assert.equal(p.status, 201, JSON.stringify(p.corpo));
  const lista = (await s.pedir("GET", "/api/estoque")).corpo;
  assert.equal(JSON.stringify(lista).includes('"categoriaRotulo":"Feno"'), true);
  // Categoria que não existe continua recusada.
  assert.equal((await s.pedir("POST", "/api/estoque/produtos", { nome: "X", categoria: "Pedra", unidade: "kg", estoqueMinimo: 0 })).status, 400);
  s.fechar();
});

test("categoria nova de animal vale só para a espécie e para os dois sexos; entra no filtro", async () => {
  const s = await subir();
  const r = await s.pedir("POST", "/api/categorias", { contexto: "animal", especie: "bovino", rotulo: "Rufião" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  const op = (await s.pedir("GET", "/api/animais/opcoes")).corpo;
  assert.ok(op.categoriasPorEspecie.bovino.some((c) => c.valor === "Rufião" && c.sexo === null));
  assert.ok(!op.categoriasPorEspecie.ovino.some((c) => c.valor === "Rufião"));
  assert.equal((await s.pedir("GET", `/api/animais?categoria=${encodeURIComponent("Rufião")}`)).status, 200);
  assert.equal((await s.pedir("GET", "/api/animais?categoria=Inventada")).status, 400);
  assert.equal((await s.pedir("POST", "/api/categorias", { contexto: "animal", rotulo: "Sem espécie" })).status, 400);
  s.fechar();
});

test("categoria nova de despesa e de fornecedor; entradas inválidas dão 400", async () => {
  const s = await subir();
  assert.equal((await s.pedir("POST", "/api/categorias", { contexto: "despesa", rotulo: "Energia elétrica" })).status, 201);
  const op = (await s.pedir("GET", "/api/financeiro/opcoes")).corpo;
  assert.ok(op.categorias.despesa.some((c) => c.valor === "Energia elétrica" && c.manual));
  assert.equal((await s.pedir("GET", `/api/financeiro?categoria=${encodeURIComponent("Energia elétrica")}`)).status, 200);
  assert.equal((await s.pedir("POST", "/api/categorias", { contexto: "fornecedor", rotulo: "Energia" })).status, 201);
  for (const corpo of [
    { contexto: "produto", rotulo: "a" },
    { contexto: "produto", rotulo: "x".repeat(31) },
    { contexto: "produto", rotulo: "linha\nnova" },
    { contexto: "produto", rotulo: "<script>" },
    { contexto: "gato", rotulo: "Feno" },
    { contexto: "produto", rotulo: "Feno", extra: 1 },
    { contexto: "produto", especie: "bovino", rotulo: "Feno" },
  ]) {
    assert.equal((await s.pedir("POST", "/api/categorias", corpo)).status, 400, JSON.stringify(corpo));
  }
  s.fechar();
});
