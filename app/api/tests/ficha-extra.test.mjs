// Ficha do animal (visual novo): alimentação por fornecimento e próximas ações.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { HOJE, subir, fecharTodos, get, entrarComo } from "./apoio.mjs";
import { alimentacaoDoAnimal, proximasAcoesDoAnimal } from "../src/ficha-extra.mjs";

after(fecharTodos);

test("alimentação: a soma das partes é o mesmo custo de alimentação que a ficha já mostrava", async () => {
  const s = await subir();
  const codigos = s.db.prepare("SELECT codigo FROM animais ORDER BY id").all().map((r) => r.codigo);
  let comItens = 0;
  for (const c of codigos) {
    const f = (await get(s, `/api/animais/${c}`)).corpo;
    assert.equal(f.alimentacao.custoTotalCentavos, f.custoAlimentacao.totalCentavos, c);
    assert.equal(f.alimentacao.itens.length, f.custoAlimentacao.fornecimentos, c);
    for (const x of f.alimentacao.itens) {
      assert.ok(x.animaisNoLote >= 1);
      assert.ok(Math.abs(x.quantidadeAnimal - x.quantidadeLote / x.animaisNoLote) < 0.01);
    }
    // Do mais novo para o mais antigo.
    const datas = f.alimentacao.itens.map((x) => x.data);
    assert.deepEqual(datas, [...datas].sort().reverse());
    if (f.alimentacao.itens.length) comItens++;
  }
  assert.ok(comItens > 0, "a demo tem animais alimentados");
});

test("alimentação: animal que não existe não tem fornecimento", async () => {
  const s = await subir();
  assert.deepEqual(alimentacaoDoAnimal(s.db, 999999).itens, []);
});

test("próximas ações: futuras ou pendentes, em ordem de data, do animal ou do lote atual", async () => {
  const s = await subir();
  const ativos = s.db.prepare("SELECT id, codigo, lote_id, sexo, status FROM animais WHERE status = 'ativo' ORDER BY id").all();
  let algum = 0;
  for (const a of ativos) {
    const lista = proximasAcoesDoAnimal(s.db, { id: a.id, loteId: a.lote_id, sexo: a.sexo, status: a.status }, HOJE);
    assert.ok(lista.length <= 8);
    const datas = lista.map((x) => x.data ?? "");
    assert.deepEqual(datas, [...datas].sort());
    for (const x of lista) {
      if (x.tipo === "manejo" || x.tipo === "parto") assert.ok(x.data >= HOJE, `${a.codigo} ${x.titulo}`);
      assert.ok(["animal", "lote"].includes(x.alvo));
    }
    if (lista.length) algum++;
  }
  assert.ok(algum > 0);
});

test("próximas ações: parto previsto da fêmea prenhe; vendido não tem próxima ação", async () => {
  const s = await subir();
  const e = s.db
    .prepare("SELECT a.codigo FROM eventos_reprodutivos e JOIN animais a ON a.id = e.femea_id WHERE e.previsao_parto >= ? AND a.status = 'ativo' LIMIT 1")
    .get(HOJE);
  if (e) {
    const f = (await get(s, `/api/animais/${e.codigo}`)).corpo;
    assert.ok(f.proximasAcoes.some((x) => x.tipo === "parto"));
  }
  const v = s.db.prepare("SELECT id, lote_id, sexo, status FROM animais WHERE status <> 'ativo' LIMIT 1").get();
  if (v) assert.deepEqual(proximasAcoesDoAnimal(s.db, { id: v.id, loteId: v.lote_id, sexo: v.sexo, status: v.status }, HOJE), []);
});

test("perfil Campo: a ficha vem sem R$ na alimentação", async () => {
  const s = await subir({ auth: true });
  const c = await entrarComo(s, "campo", "fazenda-campo");
  const codigo = s.db.prepare("SELECT codigo FROM animais WHERE status = 'ativo' ORDER BY id LIMIT 1").get().codigo;
  const f = (await get(s, `/api/animais/${codigo}`, c)).corpo;
  assert.equal(f.alimentacao.custoTotalCentavos, null);
  for (const x of f.alimentacao.itens) {
    assert.equal(x.custoAnimalCentavos, null);
    assert.equal(x.custoLoteCentavos, null);
    assert.ok(typeof x.quantidadeAnimal === "number");
  }
});
