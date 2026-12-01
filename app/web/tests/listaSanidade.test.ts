import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abasTipo,
  cardsSanidade,
  dosesMarcadas,
  filtrarManejos,
  hrefSanidade,
  lerFiltrosSanidade,
  noPeriodo,
  situacaoDose,
} from "../lib/listaSanidade.ts";
import type { FiltrosSanidade } from "../lib/listaSanidade.ts";
import type { Manejo } from "../lib/tipos.ts";

const HOJE = "2026-12-01";

function manejo(id: number, extra: Partial<Manejo> = {}): Manejo {
  return {
    id,
    data: HOJE,
    tipo: "vacinacao",
    tipoRotulo: "Vacinação",
    produto: "Vacina aftosa",
    dose: 2,
    unidadeDose: "ml",
    animalCodigo: `BOI-${String(id).padStart(3, "0")}`,
    animalEspecie: "bovino",
    animalRaca: "Nelore",
    loteId: null,
    loteNome: null,
    animaisNoLote: null,
    alvo: `BOI-${String(id).padStart(3, "0")}`,
    responsavel: "João",
    veterinario: "Dra. Ana",
    custoCentavos: 1000,
    proximaData: null,
    observacao: null,
    usuario: "demo",
    registradoEm: null,
    anulado: false,
    anuladoEm: null,
    anuladoMotivo: null,
    anuladoPor: null,
    alerta: null,
    ...extra,
  };
}

const LISTA = [
  manejo(1, { proximaData: "2026-12-05", alerta: { id: 1, status: "novo" } }),
  manejo(2, { data: "2026-11-28", tipo: "vermifugacao", tipoRotulo: "Vermifugação", produto: "Ivermectina", proximaData: "2026-11-20", alerta: { id: 2, status: "novo" } }),
  manejo(3, { data: "2026-11-20", loteId: 4, loteNome: "Recria", animalCodigo: null, animalEspecie: null, animalRaca: null, alvo: "Lote Recria", custoCentavos: 2000, anulado: true, anuladoEm: "2026-11-21", anuladoMotivo: "Dose incorreta", proximaData: "2026-12-08", alerta: { id: 3, status: "resolvido" } }),
  manejo(4, { data: "2026-10-01", tipo: "exame", tipoRotulo: "Exame", produto: "Hemograma", proximaData: "2026-11-25", alerta: { id: 4, status: "resolvido" } }),
];

test("Sanidade: URL aceita só filtros válidos e codifica busca", () => {
  assert.deepEqual(lerFiltrosSanidade({ tipo: "vacinacao", periodo: "30", situacao: "atrasados", q: " aftosa " }, ["vacinacao"]), {
    tipo: "vacinacao", periodo: "30", situacao: "atrasados", q: "aftosa",
  });
  assert.deepEqual(lerFiltrosSanidade({ tipo: "x", periodo: "ontem", situacao: "x" }, ["vacinacao"]), {
    tipo: "", periodo: "todos", situacao: "", q: "",
  });
  assert.equal(hrefSanidade({ tipo: "vacinacao", periodo: "30", situacao: "a-vencer", q: "vacina & dose" }), "/manejo/sanidade?tipo=vacinacao&periodo=30&situacao=a-vencer&q=vacina+%26+dose");
});

test("Sanidade: período, busca, anulados e situação da próxima dose", () => {
  assert.equal(situacaoDose(LISTA[0], HOJE), "a-vencer");
  assert.equal(situacaoDose(LISTA[1], HOJE), "atrasada");
  assert.equal(situacaoDose(LISTA[2], HOJE), "anulado");
  assert.equal(situacaoDose(LISTA[3], HOJE), "feita");
  assert.deepEqual(noPeriodo(LISTA, "30", HOJE).map((m) => m.id), [1, 2, 3]);
  const filtro: FiltrosSanidade = { tipo: "", periodo: "todos", situacao: "atrasados", q: "vermifugação" };
  assert.deepEqual(filtrarManejos(LISTA, filtro, HOJE).map((m) => m.id), [2]);
  assert.deepEqual(filtrarManejos(LISTA, { ...filtro, situacao: "anulados", q: "" }, HOJE).map((m) => m.id), [3]);
});

test("Sanidade: abas e cards respeitam tipo/período; perfil Campo não recebe card de custo", () => {
  const tipos = [
    { valor: "vacinacao", rotulo: "Vacinação" },
    { valor: "vermifugacao", rotulo: "Vermifugação" },
    { valor: "exame", rotulo: "Exame" },
  ];
  assert.deepEqual(abasTipo(noPeriodo(LISTA, "todos", HOJE), tipos, "").map((a) => [a.valor, a.n]), [["", 4], ["vacinacao", 2], ["vermifugacao", 1], ["exame", 1]]);
  const admin = cardsSanidade(LISTA, { tipo: "", periodo: "todos", situacao: "", q: "" }, HOJE, true);
  assert.equal(admin.find((c) => c.chave === "custo")?.valor, "R$ 30,00");
  const campo = cardsSanidade(LISTA, { tipo: "", periodo: "todos", situacao: "", q: "" }, HOJE, false);
  assert.equal(campo.find((c) => c.chave === "alvos")?.valor, "3");
  assert.equal(campo.some((c) => c.chave === "custo"), false);
  assert.deepEqual(dosesMarcadas(LISTA, "", HOJE).map((m) => m.id), [2, 1]);
});
