import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abasDoPerfil,
  acoesDaFicha,
  diasEntre,
  hrefProximaAcao,
  lerAbaDoPerfil,
  resumoDoPeso,
  situacaoReprodutiva,
  statusSanitario,
  textoDias,
  textoGanho,
} from "../lib/ficha.ts";
import type { EventoReprodutivo, Manejo } from "../lib/tipos.ts";

test("abas: Campo não vê Custos; aba proibida ou inválida volta ao Resumo", () => {
  assert.deepEqual(
    abasDoPerfil("administrador").map((a) => a.chave),
    ["resumo", "pesagens", "manejo", "alimentacao", "genealogia", "movimentacoes", "custos"],
  );
  assert.ok(!abasDoPerfil("campo").some((a) => a.chave === "custos"));
  assert.equal(lerAbaDoPerfil("custos", "administrador"), "custos");
  assert.equal(lerAbaDoPerfil("custos", "campo"), "resumo");
  assert.equal(lerAbaDoPerfil("alimentacao", "campo"), "alimentacao");
  assert.equal(lerAbaDoPerfil("documentos", "administrador"), "resumo");
  assert.equal(lerAbaDoPerfil(["manejo"], "administrador"), "resumo");
});

test("menu Ações: animal ativo, com o animal na URL; Vender só admin; reprodução só fêmea", () => {
  const admin = acoesDaFicha({ codigo: "OVI-007", status: "ativo", sexo: "F" }, "administrador");
  assert.deepEqual(
    admin.map((a) => a.chave),
    ["pesagem", "manejo", "reproducao", "transferir", "vender"],
  );
  for (const a of admin) assert.ok(a.href.includes("OVI-007"), a.href);
  const campoMacho = acoesDaFicha({ codigo: "BOI-001", status: "ativo", sexo: "M" }, "campo");
  assert.deepEqual(
    campoMacho.map((a) => a.chave),
    ["pesagem", "manejo", "transferir"],
  );
  assert.deepEqual(acoesDaFicha({ codigo: "BOI-002", status: "vendido", sexo: "M" }, "administrador"), []);
});

test("resumo do peso: inicial, atual, ganho e GMD médio só com intervalo positivo", () => {
  assert.equal(resumoDoPeso([]), null);
  const r = resumoDoPeso([
    { data: "2026-09-10", pesoKg: 400 },
    { data: "2026-10-10", pesoKg: 420 },
    { data: "2026-11-25", pesoKg: 452 },
  ])!;
  assert.equal(r.inicialKg, 400);
  assert.equal(r.atualKg, 452);
  assert.equal(r.ganhoKg, 52);
  assert.equal(r.dias, 76);
  assert.ok(Math.abs(r.gmdMedio! - 52 / 76) < 1e-9);
  assert.equal(resumoDoPeso([{ data: "2026-11-25", pesoKg: 300 }])!.gmdMedio, null);
});

test("textos de dias e de ganho", () => {
  assert.equal(diasEntre("2026-11-25", "2026-12-02"), 7);
  assert.equal(textoDias("2026-12-02", "2026-12-02"), "hoje");
  assert.equal(textoDias("2026-12-01", "2026-12-02"), "ontem");
  assert.equal(textoDias("2026-11-25", "2026-12-02"), "há 7 dias");
  assert.equal(textoDias("2026-12-05", "2026-12-02"), "em 3 dias");
  assert.equal(textoGanho(52), "+52,0 kg");
  assert.equal(textoGanho(-3.46), "−3,5 kg");
  assert.equal(textoGanho(0.01), "0 kg");
});

const manejo = (x: Partial<Manejo>): Manejo => ({
  id: 1, data: "2026-10-01", tipo: "vacinacao", tipoRotulo: "Vacinação", produto: null, dose: null, unidadeDose: null,
  animalCodigo: "BOI-001", loteId: null, loteNome: null, animaisNoLote: null, alvo: "BOI-001", responsavel: null,
  veterinario: null, custoCentavos: 0, proximaData: null, observacao: null, usuario: "demo", registradoEm: null,
  anulado: false, anuladoEm: null, anuladoMotivo: null, anuladoPor: null, alerta: null, ...x,
});

test("status sanitário: mais recente de cada tipo, sem anulados, e o próximo a partir de hoje", () => {
  const s = statusSanitario(
    [
      manejo({ id: 1, data: "2026-08-01", tipo: "vacinacao", proximaData: "2026-11-01" }),
      manejo({ id: 2, data: "2026-10-01", tipo: "vacinacao", proximaData: "2027-04-01" }),
      manejo({ id: 3, data: "2026-11-01", tipo: "vacinacao", anulado: true }),
      manejo({ id: 4, data: "2026-09-15", tipo: "medicamento", proximaData: "2026-12-10" }),
    ],
    "2026-12-02",
  );
  assert.equal(s.ultimaVacina?.id, 2);
  assert.equal(s.ultimoTratamento?.id, 4);
  assert.equal(s.ultimaVermifugacao, null);
  assert.equal(s.proximo?.data, "2026-12-10");
  assert.equal(s.registros, 3);
});

const evento = (x: Partial<EventoReprodutivo>): EventoReprodutivo => ({
  id: 1, data: "2026-11-02", tipo: "diagnostico", tipoRotulo: "Diagnóstico de prenhez", femeaCodigo: "OVI-007", femeaNome: null,
  especie: "ovino", machoCodigo: null, resultado: "prenhe", resultadoRotulo: "Prenhe", previsaoParto: "2026-12-20",
  filhoteCodigo: null, responsavel: null, observacao: null, usuario: "demo", registradoEm: null, ...x,
});

test("situação reprodutiva pelo evento mais recente da fêmea", () => {
  assert.equal(situacaoReprodutiva([], "OVI-007", "2026-12-02").texto, "Sem registro");
  const p = situacaoReprodutiva([evento({})], "OVI-007", "2026-12-02");
  assert.equal(p.texto, "Prenhe");
  assert.equal(p.detalhe, "Parto previsto para 20/12/2026");
  const v = situacaoReprodutiva([evento({}), evento({ id: 2, data: "2026-11-20", resultado: "vazia", resultadoRotulo: "Vazia", previsaoParto: null })], "OVI-007", "2026-12-02");
  assert.equal(v.texto, "Vazia");
  // Evento em que ela não é a fêmea (ex.: cria) não conta.
  assert.equal(situacaoReprodutiva([evento({ femeaCodigo: "OVI-001" })], "OVI-007", "2026-12-02").texto, "Sem registro");
});

test("próxima ação leva à tela onde se resolve", () => {
  const base = { data: "2026-12-07", titulo: "x", alvo: "lote" as const, manejoId: null, tarefaId: null, alertaId: null };
  assert.equal(hrefProximaAcao({ ...base, tipo: "manejo", manejoId: 3 }), "/manejo/sanidade/3");
  assert.equal(hrefProximaAcao({ ...base, tipo: "parto" }), "/manejo/reproducao");
  assert.equal(hrefProximaAcao({ ...base, tipo: "atividade", tarefaId: 6 }), "/manejo/atividades");
  assert.equal(hrefProximaAcao({ ...base, tipo: "alerta", alertaId: 2 }), "/alertas");
});
