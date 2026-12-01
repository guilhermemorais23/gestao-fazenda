// Visão geral nova: o "topo" do Dashboard (KPIs com variação e financeiro semanal/mensal)
// e a busca global do cabeçalho (/api/busca).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, entrarComo, dados, HOJE } from "./apoio.mjs";

after(fecharTodos);

const somar = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const pct = (atual, anterior) => (anterior ? Math.round(((atual - anterior) / Math.abs(anterior)) * 1000) / 10 : null);

// ---------- Conta independente, direto nos dados do gerador ----------
function contaAParte(dias) {
  const inicio = somar(HOJE, -(dias - 1));
  const fimAnt = somar(inicio, -1);
  const iniAnt = somar(fimAnt, -(dias - 1));
  const ativoEm = (a, d) => a.data_entrada <= d && (a.data_saida === null || a.data_saida > d);
  const rebanho = (d) => dados.animais.filter((a) => ativoEm(a, d)).length;
  const kg = new Set(dados.produtos.filter((p) => p.unidade === "kg").map((p) => p.id));
  const estoque = (d) =>
    Math.round(
      dados.movimentacoes.filter((m) => kg.has(m.produto_id) && m.data <= d).reduce((s, m) => s + (m.tipo === "entrada" ? m.quantidade : -m.quantidade), 0) * 10,
    ) / 10;
  const resultado = (i, f) =>
    dados.lancamentos
      .filter((l) => l.status !== "cancelado" && l.data_competencia >= i && l.data_competencia <= f)
      .reduce((s, l) => s + (l.tipo === "receita" ? l.valor_centavos : -l.valor_centavos), 0);
  const pesoMedio = (d) => {
    const ultimos = dados.animais
      .filter((a) => ativoEm(a, d))
      .map((a) => dados.pesagens.filter((p) => p.animal_id === a.id && p.data <= d && !p.anulada_em).sort((x, y) => (x.data < y.data ? 1 : -1))[0])
      .filter(Boolean);
    return ultimos.length ? Math.round((ultimos.reduce((s, p) => s + p.peso_kg, 0) / ultimos.length) * 10) / 10 : null;
  };
  return {
    rebanho: { atual: rebanho(HOJE), variacaoPct: pct(rebanho(HOJE), rebanho(fimAnt)) },
    estoqueKg: { atual: estoque(HOJE), variacaoPct: pct(estoque(HOJE), estoque(fimAnt)) },
    financeiro: { resultadoCentavos: resultado(inicio, HOJE), variacaoPct: pct(resultado(inicio, HOJE), resultado(iniAnt, fimAnt)) },
    pesoMedio: { variacaoPct: pesoMedio(fimAnt) === null ? null : pct(pesoMedio(HOJE), pesoMedio(fimAnt)) },
    tarefas: { pendentes: dados.tarefas.filter((t) => t.status === "pendente").length },
  };
}

for (const dias of [30, 90, 365]) {
  test(`topo (${dias} dias): KPIs e variações batem com a conta à parte`, async () => {
    const s = await subir();
    const d = (await get(s, `/api/dashboard?periodo=${dias}`)).corpo;
    const t = d.topo;
    const e = contaAParte(dias);
    assert.deepEqual(t.rebanho, e.rebanho);
    assert.deepEqual(t.estoqueKg, e.estoqueKg);
    assert.deepEqual(t.financeiro, e.financeiro);
    assert.deepEqual(t.pesoMedio, e.pesoMedio);
    assert.deepEqual(t.tarefas, e.tarefas);
    // O topo conta o mesmo que os cards que já existem.
    assert.equal(t.rebanho.atual, d.cards.animaisAtivos.total);
    assert.equal(t.estoqueKg.atual, d.cards.estoque.saldoKg);
    assert.equal(t.financeiro.resultadoCentavos, d.cards.resultado.valorCentavos);
    assert.equal(t.receitasTotalCentavos, d.cards.receitas.valorCentavos);
    assert.equal(t.despesasTotalCentavos, d.cards.despesas.valorCentavos);
    // Séries semanal e mensal cobrem o período: somam os totais.
    for (const serie of [t.financeiroSemanal, t.financeiroMensal]) {
      assert.ok(serie.length > 0);
      assert.equal(serie.reduce((x, b) => x + b.receitasCentavos, 0), t.receitasTotalCentavos);
      assert.equal(serie.reduce((x, b) => x + b.despesasCentavos, 0), t.despesasTotalCentavos);
      for (const b of serie) assert.deepEqual(Object.keys(b).sort(), ["despesasCentavos", "receitasCentavos", "rotulo"]);
    }
    assert.equal(t.financeiroSemanal[0].rotulo, "Sem 1");
    assert.equal(t.financeiroSemanal.at(-1).rotulo, `Sem ${t.financeiroSemanal.length}`);
    assert.match(t.financeiroMensal.at(-1).rotulo, /^dez(\/26)?$/);
    // Rótulos não se repetem (365 dias pega dezembro de dois anos).
    assert.equal(new Set(t.financeiroMensal.map((b) => b.rotulo)).size, t.financeiroMensal.length);
  });
}

test("topo: filtro de espécie vale para rebanho e peso; o financeiro continua da fazenda toda", async () => {
  const s = await subir();
  const d = (await get(s, "/api/dashboard?periodo=30&especie=ovino")).corpo;
  assert.equal(d.topo.rebanho.atual, d.cards.animaisAtivos.total);
  assert.equal(d.topo.financeiro.resultadoCentavos, d.cards.resultado.valorCentavos);
});

test("topo: o perfil Campo não recebe nada de dinheiro", async () => {
  const s = await subir({ auth: true });
  const c = await entrarComo(s, "campo", "fazenda-campo");
  const t = (await get(s, "/api/dashboard?periodo=30", c)).corpo.topo;
  assert.equal(t.financeiro, null);
  assert.deepEqual(t.financeiroSemanal, []);
  assert.deepEqual(t.financeiroMensal, []);
  assert.equal(t.receitasTotalCentavos, null);
  assert.equal(t.despesasTotalCentavos, null);
  assert.equal(typeof t.rebanho.atual, "number");
  const a = await entrarComo(s, "admin", "fazenda-admin");
  const ta = (await get(s, "/api/dashboard?periodo=30", a)).corpo.topo;
  assert.equal(typeof ta.financeiro.resultadoCentavos, "number");
  assert.ok(ta.financeiroSemanal.length > 0);
});

// ---------- Busca ----------

test("busca: acha BOI-001 pelo código (sem diferenciar maiúsculas) e pelo brinco", async () => {
  const s = await subir();
  const r = await get(s, "/api/busca?q=boi-001");
  assert.equal(r.status, 200);
  const boi = r.corpo.resultados.find((x) => x.tipo === "animal" && x.titulo.startsWith("BOI-001"));
  assert.ok(boi, JSON.stringify(r.corpo));
  assert.equal(boi.href, "/animais/BOI-001");
  assert.equal(typeof boi.subtitulo, "string");
  const porBrinco = (await get(s, "/api/busca?q=br-0001")).corpo.resultados;
  assert.ok(porBrinco.some((x) => x.href === "/animais/BOI-001"));
});

test("busca: menos de 2 caracteres devolve vazio; no máximo 8 por grupo", async () => {
  const s = await subir();
  for (const q of ["", "b", " b ", "%"]) assert.deepEqual((await get(s, `/api/busca?q=${encodeURIComponent(q)}`)).corpo, { resultados: [] });
  assert.deepEqual((await get(s, "/api/busca")).corpo, { resultados: [] });
  assert.deepEqual((await get(s, "/api/busca?q=ab&q=cd")).corpo, { resultados: [] });
  const r = (await get(s, "/api/busca?q=BOI")).corpo.resultados;
  assert.equal(r.filter((x) => x.tipo === "animal").length, 8);
  assert.equal((await get(s, `/api/busca?q=${"a".repeat(61)}`)).status, 400);
});

test("busca: lotes, produtos e lançamentos com a rota da tela", async () => {
  const s = await subir();
  const lote = dados.lotes[0];
  const r1 = (await get(s, `/api/busca?q=${encodeURIComponent(lote.nome.slice(0, 6))}`)).corpo.resultados;
  assert.ok(r1.some((x) => x.tipo === "lote" && x.href === `/lotes/${lote.id}` && x.titulo === lote.nome));
  const r2 = (await get(s, "/api/busca?q=ovinos")).corpo.resultados;
  const prod = dados.produtos.find((p) => p.nome === "Ração ovinos");
  assert.ok(r2.some((x) => x.tipo === "produto" && x.href === `/estoque/produtos/${prod.id}`));
  const r3 = (await get(s, "/api/busca?q=diesel")).corpo.resultados;
  assert.ok(r3.some((x) => x.tipo === "lancamento" && x.href === "/financeiro/1"));
  // Consumo de estoque (sem lançamento) entra pela descrição e leva ao produto.
  const r4 = (await get(s, "/api/busca?q=consumo semanal")).corpo.resultados;
  assert.ok(r4.some((x) => x.tipo === "lancamento" && x.href.startsWith("/estoque/produtos/")));
  for (const x of [...r1, ...r2, ...r3, ...r4]) assert.deepEqual(Object.keys(x).sort(), ["href", "subtitulo", "tipo", "titulo"]);
});

test("busca: % e _ são texto, não curinga", async () => {
  const s = await subir();
  for (const q of ["%%", "__", "%_", "a%b", "BOI_001", "'; DROP TABLE animais; --"]) {
    const r = await get(s, `/api/busca?q=${encodeURIComponent(q)}`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.corpo, { resultados: [] }, q);
  }
});

test("busca: o Campo acha animais, mas nunca lançamentos", async () => {
  const s = await subir({ auth: true });
  assert.equal((await get(s, "/api/busca?q=boi")).status, 401);
  const c = await entrarComo(s, "campo", "fazenda-campo");
  const r = await get(s, "/api/busca?q=diesel", c);
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpo.resultados.filter((x) => x.tipo === "lancamento"), []);
  const r2 = (await get(s, "/api/busca?q=consumo", c)).corpo.resultados;
  assert.deepEqual(r2.filter((x) => x.tipo === "lancamento"), []);
  assert.ok((await get(s, "/api/busca?q=BOI-001", c)).corpo.resultados.some((x) => x.href === "/animais/BOI-001"));
  const a = await entrarComo(s, "admin", "fazenda-admin");
  assert.ok((await get(s, "/api/busca?q=diesel", a)).corpo.resultados.some((x) => x.tipo === "lancamento"));
});
