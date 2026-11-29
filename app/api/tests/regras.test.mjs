import { test } from "node:test";
import assert from "node:assert/strict";
import { gmd, validarFiltros, intervaloPeriodo, janelaDeMeses, somarDias, diasEntre } from "../src/regras.mjs";

test("gmd: (peso atual - peso anterior) / dias entre pesagens", () => {
  assert.equal(gmd(300, "2026-10-01", 330, "2026-10-31"), 1);
  assert.equal(gmd(30, "2026-11-01", 31.5, "2026-11-11"), 0.15);
  // Perder peso também é um GMD válido (negativo).
  assert.equal(gmd(400, "2026-11-01", 390, "2026-11-11"), -1);
});

test("gmd: intervalo zero ou negativo devolve null", () => {
  assert.equal(gmd(300, "2026-10-01", 330, "2026-10-01"), null);
  assert.equal(gmd(300, "2026-10-31", 330, "2026-10-01"), null);
});

test("gmd: peso ou data ausente/inválido devolve null", () => {
  assert.equal(gmd(null, "2026-10-01", 330, "2026-10-31"), null);
  assert.equal(gmd(300, "2026-10-01", undefined, "2026-10-31"), null);
  assert.equal(gmd(0, "2026-10-01", 330, "2026-10-31"), null);
  assert.equal(gmd(-5, "2026-10-01", 330, "2026-10-31"), null);
  assert.equal(gmd(300, null, 330, "2026-10-31"), null);
  assert.equal(gmd(300, "2026-10-01", 330, "31/10/2026"), null);
  assert.equal(gmd(300, "2026-02-30", 330, "2026-03-31"), null);
  assert.equal(gmd("300", "2026-10-01", 330, "2026-10-31"), null);
});

test("datas: somarDias e diasEntre", () => {
  assert.equal(somarDias("2026-12-02", -29), "2026-11-03");
  assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
  assert.equal(diasEntre("2026-11-03", "2026-12-02"), 29);
});

test("intervaloPeriodo: últimos N dias contando o dia de hoje", () => {
  assert.deepEqual(intervaloPeriodo("2026-12-02", 30), { inicio: "2026-11-03", fim: "2026-12-02" });
  assert.deepEqual(intervaloPeriodo("2026-12-02", 90), { inicio: "2026-09-04", fim: "2026-12-02" });
  assert.deepEqual(intervaloPeriodo("2026-12-02", 365), { inicio: "2025-12-03", fim: "2026-12-02" });
});

test("janelaDeMeses: o mês de hoje e os 5 anteriores, por mês de calendário", () => {
  assert.deepEqual(janelaDeMeses("2026-12-02", 6), { meses: 6, inicio: "2026-07", fim: "2026-12", primeiroDia: "2026-07-01", ultimoDia: "2026-12-02" });
  assert.deepEqual(janelaDeMeses("2026-12-31", 6).inicio, "2026-07");
  assert.deepEqual(janelaDeMeses("2026-11-01", 6), { meses: 6, inicio: "2026-06", fim: "2026-11", primeiroDia: "2026-06-01", ultimoDia: "2026-11-01" });
  // Virada de ano.
  assert.deepEqual(janelaDeMeses("2027-03-15", 6), { meses: 6, inicio: "2026-10", fim: "2027-03", primeiroDia: "2026-10-01", ultimoDia: "2027-03-15" });
  assert.deepEqual(janelaDeMeses("2027-05-31", 6).inicio, "2026-12");
  assert.deepEqual(janelaDeMeses("2027-06-01", 6).inicio, "2027-01");
  assert.deepEqual(janelaDeMeses("2027-01-10", 1), { meses: 1, inicio: "2027-01", fim: "2027-01", primeiroDia: "2027-01-01", ultimoDia: "2027-01-10" });
});

const LOTES = [1, 2, 3];

test("validarFiltros: sem parâmetros usa o padrão (30 dias, todas as espécies, todos os lotes)", () => {
  assert.deepEqual(validarFiltros({}, LOTES), {
    ok: true,
    filtros: { periodo: 30, especie: null, lote: null },
  });
  assert.deepEqual(validarFiltros({ periodo: "", especie: "", lote: "" }, LOTES), {
    ok: true,
    filtros: { periodo: 30, especie: null, lote: null },
  });
});

test("validarFiltros: aceita 30/90/365, bovino/ovino/equino e lote existente", () => {
  for (const periodo of ["30", "90", "365"]) {
    assert.equal(validarFiltros({ periodo }, LOTES).filtros.periodo, Number(periodo));
  }
  for (const especie of ["bovino", "ovino", "equino"]) {
    assert.equal(validarFiltros({ especie }, LOTES).filtros.especie, especie);
  }
  assert.equal(validarFiltros({ lote: "2" }, LOTES).filtros.lote, 2);
});

test("validarFiltros: recusa o resto com mensagem em português", () => {
  const casos = [
    [{ periodo: "7" }, /Período inválido/],
    [{ periodo: "30.0" }, /Período inválido/],
    [{ periodo: ["30", "90"] }, /Período inválido/],
    [{ especie: "gato" }, /Espécie inválida/],
    [{ especie: "Bovino" }, /Espécie inválida/],
    [{ especie: "bovino' OR 1=1 --" }, /Espécie inválida/],
    [{ lote: "abc" }, /Lote inválido/],
    [{ lote: "-1" }, /Lote inválido/],
    [{ lote: "1e1" }, /Lote inválido/],
    [{ lote: "99" }, /Lote inválido/],
  ];
  for (const [query, msg] of casos) {
    const r = validarFiltros(query, LOTES);
    assert.equal(r.ok, false, JSON.stringify(query));
    assert.match(r.erro, msg);
  }
});
