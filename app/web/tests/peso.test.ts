import { test } from "node:test";
import assert from "node:assert/strict";
import { corDaSerie, mesesDoEixo, notaDoPeso, paineisDePeso, tituloDoPonto } from "../lib/peso.ts";
import type { SeriePeso } from "../lib/tipos.ts";

const recria: SeriePeso = {
  chave: "lote-1",
  rotulo: "Recria bovinos",
  especie: "bovino",
  loteId: 1,
  pontos: [
    { mes: "2026-08", pesoMedioKg: 252.7, pesagens: 24 },
    { mes: "2026-10", pesoMedioKg: 289, pesagens: 25 },
    { mes: "2026-11", pesoMedioKg: 319.5, pesagens: 25 },
  ],
};
const ovinos: SeriePeso = {
  chave: "lote-3",
  rotulo: "Ovinos",
  especie: "ovino",
  loteId: 3,
  pontos: [
    { mes: "2026-09", pesoMedioKg: 30.7, pesagens: 20 },
    { mes: "2026-11", pesoMedioKg: 46.1, pesagens: 20 },
  ],
};
const AREA = { largura: 240, altura: 120, esquerda: 40, direita: 10, topo: 10, base: 20 };

test("eixo de meses comum: união dos meses das séries, em ordem", () => {
  assert.deepEqual(mesesDoEixo([recria, ovinos]), ["2026-08", "2026-09", "2026-10", "2026-11"]);
  assert.deepEqual(mesesDoEixo([]), []);
});

test("cada ponto fica no x do seu mês no eixo comum; mês sem ponto não ganha valor", () => {
  const [p] = paineisDePeso([recria, ovinos], AREA);
  assert.equal(p.pontos.length, 3, "só os 3 pontos que existem");
  assert.deepEqual(
    p.pontos.map((q) => q.x),
    [40, 40 + (190 * 2) / 3, 230],
  );
  assert.deepEqual(
    p.pontos.map((q) => q.mes),
    ["2026-08", "2026-10", "2026-11"],
  );
});

test("um mês só: o ponto fica no meio", () => {
  const [p] = paineisDePeso([{ ...ovinos, pontos: [ovinos.pontos[0]] }], AREA);
  assert.equal(p.pontos[0].x, 135);
});

test("cada painel tem o próprio eixo começando em 0 e teto redondo", () => {
  const [r, o] = paineisDePeso([recria, ovinos], AREA);
  assert.equal(r.teto, 400);
  assert.deepEqual(r.marcas, [0, 200, 400]);
  assert.equal(o.teto, 50);
  assert.deepEqual(o.marcas, [0, 25, 50]);
  // 0 kg na linha de base, o teto no topo
  const baseY = AREA.altura - AREA.base;
  const yDe = (v: number, teto: number) => baseY - (v / teto) * (baseY - AREA.topo);
  assert.equal(o.pontos[1].y, yDe(46.1, 50));
  assert.ok(o.pontos.every((q) => q.y >= AREA.topo && q.y <= baseY));
});

test("painel guarda rótulo, cor fixa da série e o último valor", () => {
  const [r, o] = paineisDePeso([recria, ovinos], AREA);
  assert.equal(r.rotulo, "Recria bovinos");
  assert.equal(r.cor, "serie-1");
  assert.equal(o.cor, "serie-3");
  assert.equal(o.ultimo.pesoMedioKg, 46.1);
  assert.deepEqual(paineisDePeso([], AREA), []);
});

test("cor segue a série (o lote), não a posição: filtro não repinta", () => {
  assert.equal(corDaSerie("lote-1"), "serie-1");
  assert.equal(corDaSerie("lote-2"), "serie-2");
  assert.equal(corDaSerie("lote-3"), "serie-3");
  assert.equal(corDaSerie("sem-lote-equino"), "serie-4");
  assert.equal(corDaSerie("sem-lote-bovino"), "serie-4");
  const [so] = paineisDePeso([ovinos], AREA);
  assert.equal(so.cor, "serie-3");
});

test("texto do marcador", () => {
  assert.equal(
    tituloDoPonto("Recria bovinos", { mes: "2026-11", pesoMedioKg: 319.5, pesagens: 25 }),
    "Recria bovinos — nov/2026: 319,5 kg (25 pesagens)",
  );
  assert.equal(
    tituloDoPonto("Equinos (sem lote)", { mes: "2026-01", pesoMedioKg: 407.7, pesagens: 1 }),
    "Equinos (sem lote) — jan/2026: 407,7 kg (1 pesagem)",
  );
});

test("nota usa o mínimo de pesagens vindo da API", () => {
  assert.equal(notaDoPeso(3), "Uma linha por lote; meses com menos de 3 pesagens não aparecem.");
  assert.equal(notaDoPeso(5), "Uma linha por lote; meses com menos de 5 pesagens não aparecem.");
});
