// Compras e fornecedores (Parte 7): as compras das Partes 5 e 6 juntas, ligadas ao fornecedor pelo
// nome; cadastro de fornecedor com auditoria, sem apagar.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, contar } from "./apoio.mjs";

after(fecharTodos);

const FORN = { nome: "Agro Sementes Horizonte (fictícia)", categoria: "racao_insumos", telefone: "(67) 90000-0200", email: "vendas@agro.exemplo" };

test("compras: animais e estoque juntos, com o fornecedor ligado pelo nome e a despesa de cada uma", async () => {
  const s = await subir();
  const c = (await get(s, "/api/compras?periodo=todos")).corpo;
  assert.equal(c.totais.compras, 5);
  assert.equal(c.totais.valorCentavos, c.totais.animaisCentavos + c.totais.estoqueCentavos);
  const soma = s.db.prepare("SELECT SUM(valor_centavos) n FROM lancamentos WHERE origem IN ('compra_animais', 'compra_estoque')").get().n;
  assert.equal(c.totais.valorCentavos, soma, "compras = despesas de compra (sem duplicar)");
  assert.ok(c.compras.every((x) => x.fornecedorId !== null && x.lancamentoId !== null));
  assert.equal(c.fornecedores.length, 6);
  assert.equal((await get(s, "/api/compras?periodo=2")).status, 400);
});

test("fornecedor: cadastra, liga as compras novas pelo nome, edita, inativa e nunca apaga", async () => {
  const s = await subir();
  const r = await enviar(s, "POST", "/api/fornecedores", FORN);
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  const e = await enviar(s, "POST", "/api/estoque/entradas", { produtoId: 2, quantidade: 100, custoUnitarioCentavos: 200, data: "2026-12-02", fornecedor: "agro sementes horizonte (FICTÍCIA)" });
  assert.equal(e.status, 201);
  const d = (await get(s, `/api/fornecedores/${r.corpo.id}`)).corpo;
  assert.equal(d.compras.length, 1);
  assert.equal(d.totais.comprasCentavos, 20_000);
  assert.equal(d.auditoria[0].acao, "criado");
  const dup = await enviar(s, "POST", "/api/fornecedores", { ...FORN, nome: "  AGRO sementes horizonte (fictícia) " });
  assert.equal(dup.status, 400);
  assert.match(dup.corpo.campos.nome, /Já existe/);
  const ruim = await enviar(s, "POST", "/api/fornecedores", { nome: "X", categoria: "nada", email: "sem-arroba", telefone: "abc", documento: "12" });
  assert.equal(ruim.status, 400);
  assert.deepEqual(Object.keys(ruim.corpo.campos).sort(), ["categoria", "documento", "email", "telefone"]);
  const ed = await enviar(s, "PUT", `/api/fornecedores/${r.corpo.id}`, { ...FORN, status: "inativo" });
  assert.equal(ed.status, 200);
  assert.equal((await get(s, `/api/fornecedores/${r.corpo.id}`)).corpo.fornecedor.status, "inativo");
  assert.equal((await enviar(s, "DELETE", `/api/fornecedores/${r.corpo.id}`)).status, 405);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM fornecedores"), 7);
});

test("detalhe do fornecedor traz os outros lançamentos com o mesmo nome (diesel, veterinário)", async () => {
  const s = await subir();
  const posto = s.db.prepare("SELECT id FROM fornecedores WHERE categoria = 'combustivel'").get().id;
  const d = (await get(s, `/api/fornecedores/${posto}`)).corpo;
  assert.equal(d.compras.length, 0);
  assert.equal(d.lancamentos.length, 4);
  assert.ok(d.lancamentos.every((l) => l.categoria === "Combustível"));
  assert.equal((await get(s, "/api/fornecedores/0")).status, 404);
});
