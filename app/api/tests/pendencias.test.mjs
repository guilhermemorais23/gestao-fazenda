// Pendências da auditoria do checklist da demo (30/11/2026): B1/B2 (dinheiro escondido do Campo),
// relatórios sem coluna em R$ para o Campo, B4 (lançamento só com animal/lote ativo) e B7 (alertas).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, entrarComo } from "./apoio.mjs";
import { semDinheiro } from "../src/auth.mjs";

after(fecharTodos);

const temReais = (corpo) => /"[A-Za-z]*Centavos":\s*-?\d/.test(JSON.stringify(corpo));

test("semDinheiro: zera todo campo ...Centavos e tira o (R$ ...) dos textos prontos", () => {
  const r = semDinheiro({ a: { valorCentavos: 10, custo: { totalCentavos: 5 } }, itens: [{ precoCentavos: 1, nome: "x" }], texto: "Vendido (R$ 1.200,00)", outro: 3 });
  assert.deepEqual(r, { a: { valorCentavos: null, custo: { totalCentavos: null } }, itens: [{ precoCentavos: null, nome: "x" }], texto: "Vendido", outro: 3 });
});

test("B1/B2: o Campo não recebe R$ (Dashboard, ficha, lote, estoque, alimentação); o administrador recebe", async () => {
  const s = await subir({ auth: true });
  const campo = await entrarComo(s, "campo", "fazenda-campo");
  const admin = await entrarComo(s, "admin", "fazenda-admin");
  for (const rota of ["/api/dashboard", "/api/animais/BOI-031", "/api/lotes/2", "/api/estoque", "/api/estoque/produtos/1", "/api/alimentacao", "/api/manejo/sanidade"]) {
    const c = await get(s, rota, campo);
    assert.equal(c.status, 200, rota);
    assert.equal(temReais(c.corpo), false, `Campo vê R$ em ${rota}`);
    assert.equal(c.corpo.semDinheiro, true, rota);
    const a = await get(s, rota, admin);
    assert.equal(a.corpo.semDinheiro, undefined, rota);
  }
  assert.equal(temReais((await get(s, "/api/dashboard", admin)).corpo), true, "o administrador continua vendo");
  // Alerta de despesa é assunto de dinheiro: fora do Dashboard do Campo.
  assert.ok((await get(s, "/api/dashboard", campo)).corpo.blocos.alertas.every((a) => a.tipo !== "despesa_limite"));
});

test("relatórios para o Campo: sem colunas em R$, na tela e no CSV", async () => {
  const s = await subir({ auth: true });
  const campo = await entrarComo(s, "campo", "fazenda-campo");
  const admin = await entrarComo(s, "admin", "fazenda-admin");
  for (const k of ["estoque", "consumo", "manejos", "inventario"]) {
    const c = (await get(s, `/api/relatorios/${k}`, campo)).corpo;
    assert.ok(c.colunas.every((col) => col.tipo !== "moeda"), k);
    assert.ok(!/R\$/.test(JSON.stringify(c.resumo ?? [])), `${k}: resumo sem R$`);
    assert.ok(c.linhas.every((l) => !("custo" in l)), `${k}: linhas sem o custo`);
    const csv = await fetch(`${s.base}/api/relatorios/${k}.csv`, { headers: { cookie: campo } }).then((r) => r.text());
    assert.ok(!/R\$/.test(csv.split("\n")[0]), `${k}.csv sem coluna em R$`);
  }
  const a = (await get(s, "/api/relatorios/consumo", admin)).corpo;
  assert.ok(a.colunas.some((col) => col.tipo === "moeda"), "o administrador vê o custo");
});

test("B4: lançamento manual novo só com animal ativo e lote ativo; o antigo continua editável", async () => {
  const s = await subir();
  const D = { tipo: "despesa", categoria: "Manutenção", descricao: "Teste B4", valorCentavos: 1000, dataCompetencia: "2026-12-01", status: "pago" };
  const vendido = s.db.prepare("SELECT codigo FROM animais WHERE status = 'vendido' LIMIT 1").get().codigo;
  const r = await enviar(s, "POST", "/api/financeiro/lancamentos", { ...D, animalCodigo: vendido });
  assert.equal(r.status, 400);
  assert.match(r.corpo.campos.animalCodigo, /não está ativo/);
  assert.equal((await enviar(s, "POST", "/api/financeiro/lancamentos", { ...D, animalCodigo: "BOI-001" })).status, 201);
  // Lote encerrado: encerra um lote vazio e tenta ligar.
  const lote = await enviar(s, "POST", "/api/lotes", { nome: "Lote B4", especie: "bovino", objetivo: "engorda", dataFormacao: "2026-11-01", localId: 1 });
  assert.equal(lote.status, 201, JSON.stringify(lote.corpo));
  const ok = await enviar(s, "POST", "/api/financeiro/lancamentos", { ...D, loteId: lote.corpo.id });
  assert.equal(ok.status, 201);
  const enc = await enviar(s, "PUT", `/api/lotes/${lote.corpo.id}`, { status: "encerrado" });
  assert.equal(enc.status, 200, JSON.stringify(enc.corpo));
  const r2 = await enviar(s, "POST", "/api/financeiro/lancamentos", { ...D, loteId: lote.corpo.id });
  assert.equal(r2.status, 400);
  assert.match(r2.corpo.campos.loteId, /encerrado/);
  // O lançamento antigo, ligado ao lote que depois foi encerrado, continua editável.
  const ed = await enviar(s, "PUT", `/api/financeiro/lancamentos/${ok.corpo.id}`, { ...D, loteId: lote.corpo.id, status: "pago", observacao: "ok" });
  assert.equal(ed.status, 200, JSON.stringify(ed.corpo));
});

test("B7: o Dashboard mostra os mesmos alertas abertos que a tela de Alertas", async () => {
  const s = await subir();
  const dash = (await get(s, "/api/dashboard")).corpo.blocos.alertas.map((a) => a.id).sort();
  const tela = (await get(s, "/api/alertas")).corpo.alertas.filter((a) => a.status === "novo" || a.status === "visto").map((a) => a.id).sort();
  assert.deepEqual(dash, tela);
});
