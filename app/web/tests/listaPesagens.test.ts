import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_BUSCA_PESAGENS,
  abasPesagens,
  cardsPesagens,
  filtrosDaAba,
  hrefListaPesagens,
  lerBuscaPesagens,
  origemPesagem,
  podeAnular,
  quemPesou,
  statusPesagem,
  textoPesoAnterior,
} from "../lib/listaPesagens.ts";
import type { Filtros } from "../lib/filtros.ts";

const F: Filtros = { periodo: 30, especie: null, lote: null };

test("busca da URL: aparada, cortada no teto, e só texto", () => {
  assert.equal(lerBuscaPesagens({ q: "  BOI-01 " }), "BOI-01");
  assert.equal(lerBuscaPesagens({ q: ["a", "b"] }), "");
  assert.equal(lerBuscaPesagens({}), "");
  assert.equal(lerBuscaPesagens({ q: "x".repeat(80) }).length, LIMITE_BUSCA_PESAGENS);
});

test("link da lista: filtros e busca, sem página", () => {
  assert.equal(hrefListaPesagens(F, ""), "/pesagens");
  assert.equal(hrefListaPesagens(F, "boi 1"), "/pesagens?q=boi%201");
  assert.equal(hrefListaPesagens({ periodo: 90, especie: "ovino", lote: 3 }, "  "), "/pesagens?periodo=90&especie=ovino&lote=3");
  assert.equal(hrefListaPesagens({ ...F, lote: 2 }, "a&b"), "/pesagens?lote=2&q=a%26b");
});

test("abas por espécie: Todas soma as espécies; sem contagem, sem número", () => {
  const abas = abasPesagens({ bovino: 40, ovino: 20, equino: 7 });
  assert.deepEqual(
    abas.map((a) => [a.valor, a.rotulo, a.n]),
    [
      ["", "Todas", 67],
      ["bovino", "Bovinos", 40],
      ["equino", "Equinos", 7],
      ["ovino", "Ovinos", 20],
    ],
  );
  assert.ok(abasPesagens(undefined).every((a) => a.n === null));
});

test("aba: troca a espécie e larga o lote de outra espécie", () => {
  const lotes = [
    { id: 1, especie: "bovino" as const },
    { id: 3, especie: "ovino" as const },
  ];
  assert.deepEqual(filtrosDaAba({ ...F, lote: 1 }, "bovino", lotes), { ...F, especie: "bovino", lote: 1 });
  assert.deepEqual(filtrosDaAba({ ...F, lote: 1 }, "ovino", lotes), { ...F, especie: "ovino", lote: null });
  assert.deepEqual(filtrosDaAba({ ...F, especie: "ovino", lote: 3 }, "", lotes), { ...F, especie: null, lote: 3 });
});

test("cards: pesagens, peso médio, GMD médio e sem pesagem", () => {
  const c = cardsPesagens({
    resumo: { pesagens: 67, animais: 60, pesoMedioKg: 287.2, anuladas: 2, gmdMedioKgDia: 0.582, pesagensComGmd: 50, semPesagem: { dias: 60, animais: 1 } },
  });
  assert.deepEqual(
    c.map((x) => [x.titulo, x.valor, x.aux, x.tom]),
    [
      ["Pesagens no período", "67", "2 anuladas fora das contas", "verde"],
      ["Peso médio", "287,2 kg", "das pesagens válidas", "azul"],
      ["GMD médio", "+0,582 kg/dia", "de 50 pesagens com base", "verde"],
      ["Sem pesagem há +60 dias", "1 animal", "animais ativos", "laranja"],
    ],
  );
  assert.deepEqual(
    c.map((x) => x.href),
    [null, null, null, "/alertas?tipo=sem_pesagem"],
  );
  const vazio = cardsPesagens({ resumo: { pesagens: 0, animais: 0, pesoMedioKg: null, anuladas: 0 } });
  assert.deepEqual(
    vazio.map((x) => x.valor),
    ["0", "—", "—", "—"],
  );
  assert.equal(vazio[0].aux, "0 animais pesados");
  assert.equal(vazio[2].aux, "sem pesagem anterior para comparar");
  assert.ok(vazio.every((x) => x.href === null));
});

test("status, anulação, peso anterior e origem", () => {
  assert.deepEqual(statusPesagem({ anulada: true, discrepanciaConfirmada: true }), { chave: "anulada", rotulo: "Anulada" });
  assert.equal(statusPesagem({ anulada: false, discrepanciaConfirmada: true }).chave, "discrepancia");
  assert.equal(statusPesagem({}).rotulo, "Válida");
  assert.equal(podeAnular({ anulada: false, animalStatus: "ativo" }), true);
  assert.equal(podeAnular({ anulada: true, animalStatus: "ativo" }), false, "anulada não se anula de novo");
  assert.equal(podeAnular({ anulada: false, animalStatus: "vendido" }), false, "a do animal vendido é histórico");
  assert.equal(textoPesoAnterior({ pesoAnteriorKg: 450.5 }), "450,5 kg");
  assert.equal(textoPesoAnterior({ pesoAnteriorKg: null }), "—");
  assert.deepEqual(origemPesagem({ tipo: "acompanhamento", tipoRotulo: "Acompanhamento", origemDado: "manual", equipamento: "Balança" }), {
    tipo: "Acompanhamento",
    metodo: "Manual · Balança",
  });
  assert.deepEqual(origemPesagem({ tipo: "pre_venda", equipamento: null }), { tipo: "Pré-venda", metodo: "Manual" });
  assert.equal(quemPesou({ codigo: "BOI-001", animalNome: "Trovão" }), "BOI-001 (Trovão)");
});
