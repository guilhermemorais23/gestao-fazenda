// Sanidade e reprodução (Parte 8): registro com auditoria, alerta do próximo manejo / parto,
// custo atribuído sem despesa nova (sem dupla contagem) e anulação sem apagar.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, contar, cards } from "./apoio.mjs";

after(fecharTodos);

const VACINA = { tipo: "vacinacao", data: "2026-12-01", produto: "Vacina contra clostridioses", dose: 5, unidadeDose: "ml", loteId: 1, custoCentavos: 10_000, proximaData: "2027-01-10" };

test("seed: 6 manejos e 5 eventos reprodutivos; os alertas de vacina, vermifugação e parto apontam para eles", async () => {
  const s = await subir();
  const l = (await get(s, "/api/manejo/sanidade")).corpo;
  assert.equal(l.manejos.length, 6);
  assert.equal(l.resumo.vacinacoes, 2);
  assert.ok(l.proximos.length >= 2);
  assert.ok(l.manejos.find((m) => m.id === 1).alerta, "vacina do Recria tem alerta");
  const r = (await get(s, "/api/manejo/reproducao")).corpo;
  assert.equal(r.eventos.length, 5);
  assert.deepEqual(r.previstos.map((p) => p.femeaCodigo), ["OVI-007"]);
  // A lista mostra o brinco e a raça da fêmea (avatar e "Brinco:" da tabela em cartão).
  const ovi7 = r.eventos.find((e) => e.femeaCodigo === "OVI-007");
  assert.ok("femeaBrinco" in ovi7 && "femeaRaca" in ovi7);
  assert.equal(ovi7.femeaBrinco, s.db.prepare("SELECT brinco FROM animais WHERE codigo = ?").get("OVI-007").brinco);
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM alertas WHERE evento_reprodutivo_id = 1 AND tipo = 'parto'"), 1);
});

test("manejo no lote: grava, abre alerta de vacina, entra no custo do lote e NÃO lança despesa", async () => {
  const s = await subir();
  const despesasAntes = contar(s.db, "SELECT COUNT(*) n FROM lancamentos");
  const custoAntes = (await get(s, "/api/lotes/1")).corpo.custoConsolidado.sanidadeCentavos;
  const cardsAntes = await cards(s);
  const r = await enviar(s, "POST", "/api/manejo/sanidade", VACINA);
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  const d = (await get(s, `/api/manejo/sanidade/${r.corpo.id}`)).corpo;
  assert.ok(d.manejo.animaisNoLote > 0);
  assert.equal(d.manejo.alerta.status, "novo");
  assert.equal(d.auditoria[0].acao, "criado");
  assert.equal(s.db.prepare("SELECT tipo FROM alertas WHERE evento_sanitario_id = ?").get(r.corpo.id).tipo, "vacina");
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM lancamentos"), despesasAntes, "sem despesa nova");
  assert.equal((await get(s, "/api/lotes/1")).corpo.custoConsolidado.sanidadeCentavos, custoAntes + 10_000);
  assert.deepEqual((await cards(s)).despesas, cardsAntes.despesas, "Dashboard: despesas iguais");
});

test("manejo: validação por campo (animal e lote juntos, data futura, próxima antes, dose sem unidade)", async () => {
  const s = await subir();
  const r = await enviar(s, "POST", "/api/manejo/sanidade", { tipo: "vacinacao", data: "2027-01-01", animalCodigo: "BOI-001", loteId: 1, dose: 2 });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.corpo.campos).sort(), ["animalCodigo", "data", "produto", "unidadeDose"].sort());
  const r2 = await enviar(s, "POST", "/api/manejo/sanidade", { tipo: "exame", data: "2026-11-01", animalCodigo: "BOI-999", proximaData: "2026-10-01" });
  assert.deepEqual(Object.keys(r2.corpo.campos).sort(), ["animalCodigo", "proximaData"]);
  const r3 = await enviar(s, "POST", "/api/manejo/sanidade", { tipo: "exame", data: "2026-11-01", animalCodigo: "BOI-001", extra: 1 });
  assert.ok(r3.corpo.campos.extra);
  const vendido = await enviar(s, "POST", "/api/manejo/sanidade", { tipo: "exame", data: "2026-12-01", animalCodigo: "BOI-040" });
  assert.match(vendido.corpo.campos.data, /saído/);
});

test("anular manejo: com motivo, sai do custo, resolve o alerta, fica no histórico; DELETE dá 405", async () => {
  const s = await subir();
  const id = (await enviar(s, "POST", "/api/manejo/sanidade", VACINA)).corpo.id;
  const custo = (await get(s, "/api/lotes/1")).corpo.custoConsolidado.sanidadeCentavos;
  assert.equal((await enviar(s, "POST", `/api/manejo/sanidade/${id}/anular`, {})).status, 400);
  assert.equal((await enviar(s, "POST", `/api/manejo/sanidade/${id}/anular`, { motivo: "Lote errado" })).status, 200);
  assert.equal((await enviar(s, "POST", `/api/manejo/sanidade/${id}/anular`, { motivo: "De novo" })).status, 409);
  assert.equal((await get(s, "/api/lotes/1")).corpo.custoConsolidado.sanidadeCentavos, custo - 10_000);
  assert.equal(s.db.prepare("SELECT status FROM alertas WHERE evento_sanitario_id = ?").get(id).status, "resolvido");
  assert.equal((await get(s, `/api/manejo/sanidade/${id}`)).corpo.manejo.anulado, true);
  assert.equal((await enviar(s, "DELETE", `/api/manejo/sanidade/${id}`)).status, 405);
  assert.equal((await get(s, "/api/manejo/sanidade/999")).status, 404);
});

test("ficha do animal traz os manejos dele e os do lote em que estava; e a reprodução", async () => {
  const s = await subir();
  const boi = (await get(s, "/api/animais/BOI-030")).corpo;
  assert.ok(boi.manejo.some((m) => m.animalCodigo === "BOI-030"));
  assert.ok(boi.manejo.some((m) => m.loteNome === "Confinamento bovinos"));
  assert.ok(boi.custoConsolidado.sanidadeCentavos >= 4_500);
  const ovi = (await get(s, "/api/animais/OVI-007")).corpo;
  assert.equal(ovi.reproducao[0].resultado, "prenhe");
});

test("reprodução: fêmea, macho da mesma espécie, previsão de parto abre alerta; parto resolve", async () => {
  const s = await subir();
  const errado = await enviar(s, "POST", "/api/manejo/reproducao", { femeaCodigo: "OVI-019", machoCodigo: "BOI-001", tipo: "cobertura", data: "2026-12-01" });
  assert.equal(errado.status, 400);
  assert.ok(errado.corpo.campos.femeaCodigo);
  const cob = await enviar(s, "POST", "/api/manejo/reproducao", { femeaCodigo: "OVI-012", machoCodigo: "OVI-019", tipo: "cobertura", data: "2026-12-01", previsaoParto: "2027-04-30" });
  assert.equal(cob.status, 201, JSON.stringify(cob.corpo));
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM alertas WHERE tipo = 'parto' AND evento_reprodutivo_id = ?", cob.corpo.id), 1);
  const parto = await enviar(s, "POST", "/api/manejo/reproducao", { femeaCodigo: "OVI-007", tipo: "parto", data: "2026-12-02", resultado: "nascido_vivo" });
  assert.equal(parto.status, 201, JSON.stringify(parto.corpo));
  const aberto = s.db.prepare("SELECT status FROM alertas WHERE tipo = 'parto' AND animal_id = (SELECT id FROM animais WHERE codigo = 'OVI-007')").all();
  assert.ok(aberto.every((a) => a.status === "resolvido"));
  const ruim = await enviar(s, "POST", "/api/manejo/reproducao", { femeaCodigo: "OVI-012", tipo: "diagnostico", data: "2026-12-01", resultado: "nascido_vivo" });
  assert.ok(ruim.corpo.campos.resultado);
});
