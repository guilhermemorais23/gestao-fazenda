// Rotas /api/locais (Parte 4): lista com ocupação, cadastro, edição e desativação.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, contar, AGORA } from "./apoio.mjs";

after(fecharTodos);

test("lista: 6 locais com tipo, capacidade, área, status, ocupação e lotes; tipos para o formulário", async () => {
  const s = await subir();
  const { status, corpo } = await get(s, "/api/locais");
  assert.equal(status, 200);
  assert.equal(corpo.total, 6);
  assert.deepEqual(
    corpo.itens.map((l) => [l.id, l.nome, l.tipo, l.status, l.animais, l.lotes.map((x) => x.nome)]),
    [
      [1, "Pasto 1 (recria)", "pasto", "ativo", 25, ["Recria bovinos"]],
      [2, "Pasto 2 (equinos)", "pasto", "ativo", 8, []],
      [3, "Piquete dos ovinos", "piquete", "ativo", 20, ["Ovinos"]],
      [4, "Confinamento", "confinamento", "ativo", 14, ["Confinamento bovinos"]],
      [5, "Curral de manejo", "curral", "ativo", 0, []],
      [6, "Galpão/depósito", "deposito", "ativo", 0, []],
    ],
  );
  assert.deepEqual(Object.keys(corpo.itens[0]).sort(), [
    "acimaDaCapacidade", "animais", "areaHa", "capacidade", "id", "lotes", "nome", "observacoes", "recebeAnimal", "status", "tipo", "tipoRotulo",
  ]);
  assert.ok(corpo.itens.every((l) => l.acimaDaCapacidade === false));
  assert.equal(corpo.itens[5].recebeAnimal, false);
  assert.equal(corpo.itens[5].capacidade, null);
  assert.equal(corpo.itens[0].observacoes, "Recria de bovinos");
  assert.deepEqual(corpo.tipos.map((t) => [t.valor, t.recebeAnimal]), [
    ["pasto", true], ["piquete", true], ["curral", true], ["confinamento", true], ["baia", true], ["deposito", false],
  ]);
  assert.deepEqual(corpo.status.map((x) => x.valor), ["ativo", "inativo"]);
});

test("detalhe: GET /api/locais/:id com auditoria; inexistente dá 404", async () => {
  const s = await subir();
  const r = await get(s, "/api/locais/4");
  assert.equal(r.status, 200);
  assert.equal(r.corpo.local.nome, "Confinamento");
  assert.deepEqual(r.corpo.auditoria, []);
  assert.equal((await get(s, "/api/locais/99")).status, 404);
  assert.equal((await get(s, "/api/locais/x")).corpo.erro, "Local não encontrado");
});

test("criar: 201 com id e auditoria; aparece nas opções do cadastro de animal", async () => {
  const s = await subir();
  const r = await enviar(s, "POST", "/api/locais", { nome: "Pasto 3", tipo: "pasto", capacidade: 40, areaHa: 55.5, observacoes: "Braquiária" });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo, { id: 7 });
  assert.equal(r.location, "/api/locais/7");
  const d = (await get(s, "/api/locais/7")).corpo;
  assert.deepEqual(d.local, {
    id: 7, nome: "Pasto 3", tipo: "pasto", tipoRotulo: "Pasto", recebeAnimal: true, capacidade: 40, areaHa: 55.5, status: "ativo",
    observacoes: "Braquiária", animais: 0, lotes: [], acimaDaCapacidade: false,
  });
  assert.equal(d.auditoria[0].acao, "criado");
  assert.equal(d.auditoria[0].dataHora, AGORA);
  assert.ok((await get(s, "/api/animais/opcoes")).corpo.locais.some((l) => l.id === 7));
});

test("criar: dado inválido dá 400 por campo", async () => {
  const s = await subir();
  const casos = [
    [{}, ["nome", "tipo"]],
    [{ nome: "pasto 1 (RECRIA)", tipo: "pasto" }, ["nome"]],
    [{ nome: "X", tipo: "lago" }, ["tipo"]],
    [{ nome: "X", tipo: "pasto", capacidade: 0 }, ["capacidade"]],
    [{ nome: "X", tipo: "pasto", capacidade: 1.5 }, ["capacidade"]],
    [{ nome: "X", tipo: "pasto", capacidade: "10" }, ["capacidade"]],
    [{ nome: "X", tipo: "pasto", areaHa: -1 }, ["areaHa"]],
    [{ nome: "X", tipo: "pasto", status: "fechado" }, ["status"]],
    [{ nome: "X", tipo: "pasto", observacoes: "o".repeat(501) }, ["observacoes"]],
    [{ nome: "X", tipo: "pasto", uso: "y" }, ["uso"]],
  ];
  for (const [corpo, campos] of casos) {
    const r = await enviar(s, "POST", "/api/locais", corpo);
    assert.equal(r.status, 400, JSON.stringify(corpo));
    assert.deepEqual(Object.keys(r.corpo.campos).sort(), [...campos].sort(), JSON.stringify(r.corpo.campos));
  }
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM locais"), 6);
});

test("editar: local com animais não desativa nem vira depósito; com lote ativo também não; vazio desativa", async () => {
  const s = await subir();
  const comAnimais = await enviar(s, "PUT", "/api/locais/2", { status: "inativo" });
  assert.equal(comAnimais.status, 400);
  assert.match(comAnimais.corpo.campos.status, /8 animais/);
  const deposito = await enviar(s, "PUT", "/api/locais/2", { tipo: "deposito" });
  assert.equal(deposito.status, 400);
  assert.match(deposito.corpo.campos.tipo, /8 animais/);

  // Local vazio, mas é o local de um lote ativo.
  const lote = await enviar(s, "POST", "/api/lotes", { nome: "Lote do curral", especie: "bovino", objetivo: "outro", localId: 5 });
  assert.equal(lote.status, 201);
  const comLote = await enviar(s, "PUT", "/api/locais/5", { status: "inativo" });
  assert.equal(comLote.status, 400);
  assert.match(comLote.corpo.campos.status, /Lote do curral/);

  const r = await enviar(s, "PUT", "/api/locais/6", { status: "inativo", observacoes: "Em reforma" });
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.deepEqual(r.corpo, { id: 6 });
  const aud = (await get(s, "/api/locais/6")).corpo.auditoria;
  assert.deepEqual(aud[0].mudancas.map((m) => [m.campo, m.rotulo, m.antes, m.depois]), [
    ["status", "Status", "ativo", "inativo"],
    ["observacoes", "Observações", "Ração, suplemento e insumos", "Em reforma"],
  ]);
  // Local inativo sai das opções do cadastro e não recebe lote novo.
  await enviar(s, "POST", "/api/locais", { nome: "Baia velha", tipo: "baia" });
  assert.equal((await enviar(s, "PUT", "/api/locais/7", { status: "inativo" })).status, 200);
  assert.ok(!(await get(s, "/api/animais/opcoes")).corpo.locais.some((l) => l.id === 7));
  const loteNoInativo = await enviar(s, "POST", "/api/lotes", { nome: "Y", especie: "bovino", objetivo: "outro", localId: 7 });
  assert.match(loteNoInativo.corpo.campos.localId, /inativo/);
  const animalNoInativo = await enviar(s, "POST", "/api/animais", {
    especie: "bovino", sexo: "M", categoria: "bezerro", origem: "nascimento", nascimento: "2026-12-01", dataEntrada: "2026-12-01", localId: 7,
  });
  assert.match(animalNoInativo.corpo.campos.localId, /inativo/);
  assert.equal((await enviar(s, "PUT", "/api/locais/99", { nome: "Z" })).status, 404);
});

test("local nunca é apagado (405) e POST/PUT sem JSON dão 415", async () => {
  const s = await subir();
  const del = await enviar(s, "DELETE", "/api/locais/6");
  assert.equal(del.status, 405);
  assert.match(del.corpo.erro, /desative/);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM locais"), 6);
  assert.equal((await enviar(s, "POST", "/api/locais", "nome=x", "text/plain")).status, 415);
  assert.equal((await enviar(s, "PUT", "/api/locais/1", "nome=x", null)).status, 415);
});
