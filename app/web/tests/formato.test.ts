import { test } from "node:test";
import assert from "node:assert/strict";
import { moeda, moedaCompacta, kg, numero, numeroKg, data, dataCurta, hojeLocal, mesCurto, prazo } from "../lib/formato.ts";

test("moeda em reais a partir de centavos", () => {
  assert.equal(moeda(1234567), "R$ 12.345,67");
  assert.equal(moeda(0), "R$ 0,00");
  assert.equal(moeda(5), "R$ 0,05");
  assert.equal(moeda(100000000), "R$ 1.000.000,00");
});

test("moeda negativa leva o sinal de menos antes do R$", () => {
  assert.equal(moeda(-123400), "−R$ 1.234,00");
  assert.equal(moeda(-1), "−R$ 0,01");
});

test("moeda compacta para o eixo do gráfico", () => {
  assert.equal(moedaCompacta(0), "R$ 0");
  assert.equal(moedaCompacta(95000), "R$ 950");
  assert.equal(moedaCompacta(2500000), "R$ 25 mil");
  assert.equal(moedaCompacta(1250000), "R$ 12,5 mil");
  assert.equal(moedaCompacta(150000000), "R$ 1,5 mi");
});

test("kg com até uma casa e milhar com ponto", () => {
  assert.equal(kg(412.5), "412,5 kg");
  assert.equal(kg(6000), "6.000 kg");
  assert.equal(kg(6000.04), "6.000 kg");
  assert.equal(kg(0), "0 kg");
  assert.equal(kg(1234.56), "1.234,6 kg");
});

test("números inteiros com milhar", () => {
  assert.equal(numero(67), "67");
  assert.equal(numero(12345), "12.345");
});

test("datas no formato brasileiro", () => {
  assert.equal(data("2026-12-02"), "02/12/2026");
  assert.equal(dataCurta("2026-12-02"), "02/12");
  assert.equal(mesCurto("2026-11"), "nov");
  assert.equal(mesCurto("2027-01"), "jan");
  assert.equal(data("lixo"), "—");
});

test("prazo de um alerta em palavras", () => {
  assert.equal(prazo(null), "Sem data");
  assert.equal(prazo(0), "Hoje");
  assert.equal(prazo(1), "Amanhã");
  assert.equal(prazo(5), "Em 5 dias");
  assert.equal(prazo(-1), "Venceu ontem");
  assert.equal(prazo(-3), "Venceu há 3 dias");
});

test("número do eixo de kg: até uma casa, sem a unidade", () => {
  assert.equal(numeroKg(350), "350");
  assert.equal(numeroKg(47.5), "47,5");
  assert.equal(numeroKg(1250), "1.250");
});

test("hojeLocal: a data do dia no fuso da máquina, AAAA-MM-DD", () => {
  assert.equal(hojeLocal(new Date(2026, 10, 29, 23, 59)), "2026-11-29");
  assert.equal(hojeLocal(new Date(2026, 0, 5, 0, 1)), "2026-01-05");
});
