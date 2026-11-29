import { test } from "node:test";
import assert from "node:assert/strict";
import {
  corDaSerie,
  descricaoDoPeso,
  escalaDoPainel,
  mesesDaJanela,
  mesesDoEixo,
  notaDoPeso,
  paineisDePeso,
  textoVariacao,
  tituloDoPonto,
} from "../lib/peso.ts";
import type { SeriePeso } from "../lib/tipos.ts";

// Valores da demo de hoje (API 522942f): 4 meses por lote, nenhum cai.
const recria: SeriePeso = {
  chave: "lote-1",
  rotulo: "Recria bovinos",
  especie: "bovino",
  loteId: 1,
  pontos: [
    { mes: "2026-08", pesoMedioKg: 267.4, pesagens: 24 },
    { mes: "2026-09", pesoMedioKg: 292.7, pesagens: 25 },
    { mes: "2026-10", pesoMedioKg: 308.9, pesagens: 25 },
    { mes: "2026-11", pesoMedioKg: 326.2, pesagens: 25 },
  ],
};
const confinamento: SeriePeso = {
  chave: "lote-2",
  rotulo: "Confinamento",
  especie: "bovino",
  loteId: 2,
  pontos: [
    { mes: "2026-08", pesoMedioKg: 381.7, pesagens: 20 },
    { mes: "2026-09", pesoMedioKg: 401.1, pesagens: 20 },
    { mes: "2026-10", pesoMedioKg: 438.8, pesagens: 20 },
    { mes: "2026-11", pesoMedioKg: 475.9, pesagens: 20 },
  ],
};
const ovinos: SeriePeso = {
  chave: "lote-3",
  rotulo: "Ovinos",
  especie: "ovino",
  loteId: 3,
  pontos: [
    { mes: "2026-08", pesoMedioKg: 34.8, pesagens: 20 },
    { mes: "2026-09", pesoMedioKg: 38.8, pesagens: 20 },
    { mes: "2026-10", pesoMedioKg: 44.5, pesagens: 20 },
    { mes: "2026-11", pesoMedioKg: 50.2, pesagens: 20 },
  ],
};
const equinos: SeriePeso = {
  chave: "sem-lote-equino",
  rotulo: "Equinos (sem lote)",
  especie: "equino",
  loteId: null,
  pontos: [
    { mes: "2026-08", pesoMedioKg: 420.2, pesagens: 6 },
    { mes: "2026-09", pesoMedioKg: 422.1, pesagens: 6 },
    { mes: "2026-10", pesoMedioKg: 422.5, pesagens: 6 },
    { mes: "2026-11", pesoMedioKg: 424.4, pesagens: 6 },
  ],
};
const AREA = { largura: 240, altura: 120, esquerda: 40, direita: 10, topo: 10, base: 20 };
const JANELA = { meses: 6, inicio: "2026-06", fim: "2026-11" };
const SEIS = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];
const baseY = AREA.altura - AREA.base;
const altura = baseY - AREA.topo;

test("meses da janela: do início ao fim, inclusive, virando o ano", () => {
  assert.deepEqual(mesesDaJanela(JANELA), SEIS);
  assert.deepEqual(mesesDaJanela({ meses: 6, inicio: "2026-10", fim: "2027-03" }), [
    "2026-10",
    "2026-11",
    "2026-12",
    "2027-01",
    "2027-02",
    "2027-03",
  ]);
  assert.deepEqual(mesesDaJanela({ meses: 1, inicio: "2026-11", fim: "2026-11" }), ["2026-11"]);
  // Entrada torta não trava: fim antes do início ou texto inválido devolve vazio.
  assert.deepEqual(mesesDaJanela({ meses: 0, inicio: "2026-11", fim: "2026-10" }), []);
  assert.deepEqual(mesesDaJanela({ meses: 0, inicio: "x", fim: "2026-10" }), []);
});

test("sem janela (API antiga), o eixo é a união dos meses das séries", () => {
  assert.deepEqual(mesesDoEixo([recria, { ...ovinos, pontos: [ovinos.pontos[0]] }]), [
    "2026-08",
    "2026-09",
    "2026-10",
    "2026-11",
  ]);
  assert.deepEqual(mesesDoEixo([]), []);
});

test("escala do painel não começa em 0: cobre os valores com marcas redondas", () => {
  const e = escalaDoPainel([267.4, 292.7, 308.9, 326.2]);
  assert.deepEqual(e, { minimo: 250, maximo: 350, marcas: [250, 300, 350] });
  const o = escalaDoPainel([34.8, 38.8, 44.5, 50.2]);
  assert.ok(o.minimo <= 34.8 && o.maximo >= 50.2);
  assert.ok(o.minimo > 0, "ovinos não ficam esmagados no topo de um eixo a partir de 0");
  for (const v of [e, o, escalaDoPainel([381.7, 475.9]), escalaDoPainel([420.2, 424.4])]) {
    assert.equal(v.marcas[0], v.minimo);
    assert.equal(v.marcas[v.marcas.length - 1], v.maximo);
    assert.ok(v.marcas.length >= 3 && v.marcas.length <= 5, `marcas ${v.marcas}`);
  }
});

test("escala honesta: variação pequena (equinos 420→424) continua quase plana", () => {
  const e = escalaDoPainel([420.2, 422.1, 422.5, 424.4]);
  // A faixa do eixo é pelo menos 1/4 do maior valor: 4 kg em ~424 não viram uma subida.
  assert.ok(e.maximo - e.minimo >= 424.4 * 0.25, `faixa ${e.minimo}..${e.maximo}`);
  const ocupa = (424.4 - 420.2) / (e.maximo - e.minimo);
  assert.ok(ocupa < 0.05, `ocupa ${ocupa}`);
  // E a subida dos lotes ocupa boa parte da altura.
  const r = escalaDoPainel([267.4, 326.2]);
  assert.ok((326.2 - 267.4) / (r.maximo - r.minimo) > 0.5);
});

test("escala nunca desce abaixo de 0 e aguenta valor único ou zero", () => {
  const um = escalaDoPainel([5]);
  assert.ok(um.minimo >= 0 && um.minimo <= 5 && um.maximo >= 5 && um.maximo > um.minimo);
  const zero = escalaDoPainel([0]);
  assert.ok(zero.minimo === 0 && zero.maximo > 0);
  assert.ok(escalaDoPainel([1, 3]).minimo >= 0);
  const vazio = escalaDoPainel([]);
  assert.ok(vazio.maximo > vazio.minimo);
});

test("pontos no x do seu mês na janela de 6 meses; mês sem ponto fica vazio", () => {
  const [p] = paineisDePeso([recria], SEIS, AREA);
  assert.equal(p.pontos.length, 4, "só os 4 pontos que existem");
  const passo = 190 / 5;
  assert.deepEqual(
    p.pontos.map((q) => q.x),
    [40 + passo * 2, 40 + passo * 3, 40 + passo * 4, 230],
  );
});

test("y segue a escala do painel: mínimo na base, máximo no topo", () => {
  const [p] = paineisDePeso([recria], SEIS, AREA);
  assert.equal(p.minimo, 250);
  assert.equal(p.maximo, 350);
  assert.deepEqual(p.marcas, [250, 300, 350]);
  const yDe = (v: number) => baseY - ((v - 250) / 100) * altura;
  assert.deepEqual(
    p.pontos.map((q) => q.y),
    recria.pontos.map((q) => yDe(q.pesoMedioKg)),
  );
  assert.equal(p.yDe(300), yDe(300));
  for (const s of [recria, confinamento, ovinos, equinos]) {
    const [q] = paineisDePeso([s], SEIS, AREA);
    assert.ok(q.pontos.every((pt) => pt.y >= AREA.topo && pt.y <= baseY), s.rotulo);
  }
});

test("painel guarda rótulo, cor fixa, primeiro, último e a variação", () => {
  const [r, o] = paineisDePeso([recria, ovinos], SEIS, AREA);
  assert.equal(r.rotulo, "Recria bovinos");
  assert.equal(r.cor, "serie-1");
  assert.equal(o.cor, "serie-3");
  assert.equal(r.primeiro.mes, "2026-08");
  assert.equal(r.ultimo.pesoMedioKg, 326.2);
  assert.equal(r.variacaoKg, 58.8);
  assert.equal(o.variacaoKg, 15.4);
  assert.deepEqual(paineisDePeso([], SEIS, AREA), []);
  assert.deepEqual(paineisDePeso([{ ...recria, pontos: [] }], SEIS, AREA), []);
});

test("ponto de mês fora da janela é ignorado (não ganha x indefinido)", () => {
  const fora = { ...recria, pontos: [{ mes: "2026-01", pesoMedioKg: 200, pesagens: 5 }, ...recria.pontos] };
  const [p] = paineisDePeso([fora], SEIS, AREA);
  assert.equal(p.pontos.length, 4);
  assert.ok(p.pontos.every((q) => Number.isFinite(q.x)));
  assert.equal(p.primeiro.mes, "2026-08");
});

test("texto da variação desde o primeiro ponto", () => {
  const [r, , , eq] = paineisDePeso([recria, confinamento, ovinos, equinos], SEIS, AREA);
  assert.equal(textoVariacao(r), "+58,8 kg desde ago/2026");
  assert.equal(textoVariacao(eq), "+4,2 kg desde ago/2026");
  const meses = [...SEIS.slice(1), "2026-12"];
  const [queda] = paineisDePeso(
    [{ ...recria, pontos: [recria.pontos[3], { mes: "2026-12", pesoMedioKg: 300, pesagens: 5 }] }],
    meses,
    AREA,
  );
  assert.equal(textoVariacao(queda), "−26,2 kg desde nov/2026");
  const [igual] = paineisDePeso(
    [{ ...recria, pontos: [recria.pontos[0], { ...recria.pontos[1], pesoMedioKg: 267.4 }] }],
    SEIS,
    AREA,
  );
  assert.equal(textoVariacao(igual), "Sem variação desde ago/2026");
  const [so] = paineisDePeso([{ ...recria, pontos: [recria.pontos[3]] }], SEIS, AREA);
  assert.equal(textoVariacao(so), "Só um mês com pesagens suficientes");
});

test("cor segue a série (o lote), não a posição: filtro não repinta", () => {
  assert.equal(corDaSerie("lote-1"), "serie-1");
  assert.equal(corDaSerie("lote-2"), "serie-2");
  assert.equal(corDaSerie("lote-3"), "serie-3");
  assert.equal(corDaSerie("sem-lote-equino"), "serie-4");
  const [so] = paineisDePeso([ovinos], SEIS, AREA);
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

test("subtítulo usa o tamanho da janela vindo da API", () => {
  assert.equal(descricaoDoPeso(6), "Evolução dos últimos 6 meses (não muda com o filtro de período).");
  assert.equal(descricaoDoPeso(12), "Evolução dos últimos 12 meses (não muda com o filtro de período).");
  assert.equal(descricaoDoPeso(1), "Evolução do último mês (não muda com o filtro de período).");
});
