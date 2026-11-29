import { test } from "node:test";
import assert from "node:assert/strict";
import { escala, tetoRedondo, marcas, proporcoes, pontosLinha, colunasDuplas, caminhoColuna, partesDoEixo } from "../lib/graficos.ts";

test("escala linear de 0 ao máximo", () => {
  const e = escala(200, 100);
  assert.equal(e(0), 0);
  assert.equal(e(100), 50);
  assert.equal(e(200), 100);
});

test("escala com máximo zero não divide por zero", () => {
  const e = escala(0, 100);
  assert.equal(e(0), 0);
  assert.equal(e(5), 0);
});

test("teto redondo para o eixo", () => {
  assert.equal(tetoRedondo(0), 0);
  assert.equal(tetoRedondo(7), 10);
  assert.equal(tetoRedondo(39), 40);
  assert.equal(tetoRedondo(1234567), 1500000);
  assert.equal(tetoRedondo(2000), 2000);
});

test("marcas do eixo vão de 0 ao teto em passos iguais", () => {
  assert.deepEqual(marcas(40, 4), [0, 10, 20, 30, 40]);
  assert.deepEqual(marcas(0, 4), [0]);
});

test("barras: a maior ocupa toda a largura (100%)", () => {
  assert.deepEqual(proporcoes([39, 20, 8]), [100, (20 / 39) * 100, (8 / 39) * 100]);
  assert.deepEqual(proporcoes([0, 5]), [0, 100]);
});

test("barras: dados vazios ou só zeros não dividem por zero", () => {
  assert.deepEqual(proporcoes([]), []);
  assert.deepEqual(proporcoes([0, 0, 0]), [0, 0, 0]);
});

const AREA = { largura: 300, altura: 100, esquerda: 40, direita: 10, topo: 10, base: 20 };

test("linha: pontos espalhados na largura útil e o maior valor no topo", () => {
  const r = pontosLinha([100, 200, 300], AREA);
  assert.equal(r.pontos.length, 3);
  assert.equal(r.pontos[0].x, 40);
  assert.equal(r.pontos[2].x, 290);
  assert.equal(r.pontos[1].x, 165);
  assert.ok(r.pontos[2].y < r.pontos[0].y, "maior valor fica mais alto");
  assert.ok(r.pontos.every((p) => p.y >= 10 && p.y <= 80));
  assert.ok(r.min <= 100 && r.max >= 300);
});

test("linha: um ponto só fica no meio; valores iguais não dividem por zero", () => {
  const um = pontosLinha([412.5], AREA);
  assert.equal(um.pontos[0].x, 165);
  assert.ok(Number.isFinite(um.pontos[0].y));
  const iguais = pontosLinha([50, 50], AREA);
  assert.ok(iguais.pontos.every((p) => Number.isFinite(p.y)));
  assert.deepEqual(pontosLinha([], AREA).pontos, []);
});

test("colunas duplas: grupos lado a lado, a maior coluna vai até o topo", () => {
  const r = colunasDuplas([{ a: 100, b: 50 }, { a: 0, b: 200 }], AREA);
  assert.equal(r.grupos.length, 2);
  const [g1, g2] = r.grupos;
  assert.ok(g1.a.x < g1.b.x, "a antes de b");
  assert.ok(g1.b.x + g1.b.largura <= g2.a.x, "grupos não se sobrepõem");
  assert.equal(g2.b.y, 10, "maior coluna encosta no topo (teto = 200)");
  assert.equal(g2.a.altura, 0);
  assert.equal(g1.a.y + g1.a.altura, 80, "coluna nasce na linha de base");
  assert.ok(g1.a.largura <= 24, "coluna fina (no máximo 24)");
  assert.equal(r.teto, 200);
});

test("colunas duplas: sem dados ou só zeros não divide por zero", () => {
  assert.deepEqual(colunasDuplas([], AREA).grupos, []);
  const zeros = colunasDuplas([{ a: 0, b: 0 }], AREA);
  assert.equal(zeros.grupos[0].a.altura, 0);
  assert.ok(Number.isFinite(zeros.grupos[0].a.y));
});

test("caminho da coluna: topo arredondado (4), base reta; coluna zero não desenha nada", () => {
  const d = caminhoColuna({ x: 10, y: 20, largura: 12, altura: 60 });
  assert.match(d, /^M10,80 /, "começa no canto de baixo, reto");
  assert.match(d, /Q10,20 14,20/, "canto de cima arredondado com raio 4");
  assert.equal(caminhoColuna({ x: 10, y: 80, largura: 12, altura: 0 }), "");
  const baixa = caminhoColuna({ x: 0, y: 78, largura: 12, altura: 2 });
  assert.ok(!baixa.includes("NaN") && baixa.length > 0, "coluna baixa usa raio menor");
});

test("partes do eixo: passos redondos (50 mil -> 5 de 10 mil; 1.500 -> 3 de 500)", () => {
  assert.equal(partesDoEixo(5000000), 5);
  assert.equal(partesDoEixo(1500), 3);
  assert.equal(partesDoEixo(40), 4);
  assert.equal(partesDoEixo(2000), 4);
  assert.equal(partesDoEixo(250), 5);
  assert.equal(partesDoEixo(10000), 2);
  assert.equal(partesDoEixo(0), 1);
});
