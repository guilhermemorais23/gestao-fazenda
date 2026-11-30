// Contas dos gráficos SVG (funções puras): escalas, barras, posições no eixo x e colunas.
// Nada aqui divide por zero: dado vazio ou só zeros vira tamanho 0.

/** Margens e tamanho da área do gráfico, em unidades do viewBox. */
export type Area = { largura: number; altura: number; esquerda: number; direita: number; topo: number; base: number };

/** Escala linear 0..maximo -> 0..tamanho. Máximo <= 0 devolve sempre 0. */
export function escala(maximo: number, tamanho: number): (v: number) => number {
  if (!(maximo > 0)) return () => 0;
  return (v) => (v / maximo) * tamanho;
}

const PASSOS = [1, 1.5, 2, 2.5, 3, 4, 5, 10];

/** Arredonda para cima até um número "redondo" para o topo do eixo (39 -> 40, 1.234.567 -> 1.500.000). */
export function tetoRedondo(n: number): number {
  if (!(n > 0)) return 0;
  const potencia = 10 ** Math.floor(Math.log10(n));
  const passo = PASSOS.find((p) => p * potencia >= n) ?? 10;
  return Math.round(passo * potencia * 1e6) / 1e6;
}

/** Em quantas partes dividir o eixo para cada passo ser redondo (o teto vem de tetoRedondo). */
export function partesDoEixo(teto: number): number {
  if (!(teto > 0)) return 1;
  const inicio = Math.round((teto / 10 ** Math.floor(Math.log10(teto))) * 10) / 10;
  const PARTES: Record<number, number> = { 1: 2, 1.5: 3, 2: 4, 2.5: 5, 3: 3, 4: 4, 5: 5 };
  return PARTES[inicio] ?? 2;
}

/** Marcas do eixo: de 0 ao teto em `partes` passos iguais. */
export function marcas(teto: number, partes: number): number[] {
  if (!(teto > 0) || partes < 1) return [0];
  return Array.from({ length: partes + 1 }, (_, i) => (teto * i) / partes);
}

/** Comprimento de cada barra em % (a maior = 100). */
export function proporcoes(valores: readonly number[]): number[] {
  const e = escala(Math.max(0, ...valores), 100);
  return valores.map((v) => e(Math.max(0, v)));
}

const larguraUtil = (a: Area) => a.largura - a.esquerda - a.direita;
const alturaUtil = (a: Area) => a.altura - a.topo - a.base;

/** Posição x do centro de cada um dos `n` itens, espalhados na largura útil (um só fica no meio). */
export function posicoesX(n: number, a: Area): number[] {
  const largura = larguraUtil(a);
  if (n === 1) return [a.esquerda + largura / 2];
  return Array.from({ length: n }, (_, i) => a.esquerda + (largura * i) / (n - 1));
}

export type Coluna = { x: number; y: number; largura: number; altura: number };

/** Duas colunas lado a lado por grupo (ex.: receitas × despesas), nascendo na mesma linha de base. */
export function colunasDuplas(
  itens: readonly { a: number; b: number }[],
  area: Area,
): { grupos: { centro: number; a: Coluna; b: Coluna }[]; teto: number } {
  const teto = tetoRedondo(Math.max(0, ...itens.flatMap((i) => [i.a, i.b])));
  if (itens.length === 0) return { grupos: [], teto };
  const h = alturaUtil(area);
  const altura = escala(teto, h);
  const fatia = larguraUtil(area) / itens.length;
  const vao = 2; // espaço da cor do fundo entre as duas colunas
  const largura = Math.max(2, Math.min(24, (fatia * 0.72 - vao) / 2));
  const baseY = area.topo + h;
  const coluna = (x: number, v: number): Coluna => {
    const alt = altura(Math.max(0, v));
    return { x, y: baseY - alt, largura, altura: alt };
  };
  return {
    teto,
    grupos: itens.map((item, i) => {
      const centro = area.esquerda + fatia * i + fatia / 2;
      return { centro, a: coluna(centro - vao / 2 - largura, item.a), b: coluna(centro + vao / 2, item.b) };
    }),
  };
}

const n = (v: number) => Math.round(v * 100) / 100;

/** Caminho SVG de uma coluna: base reta na linha de base e topo com cantos de raio 4 (menor se a coluna for baixa). */
export function caminhoColuna(c: Coluna): string {
  if (!(c.altura > 0) || !(c.largura > 0)) return "";
  const r = Math.min(4, c.altura, c.largura / 2);
  const x0 = n(c.x);
  const x1 = n(c.x + c.largura);
  const y0 = n(c.y);
  const base = n(c.y + c.altura);
  return [
    `M${x0},${base}`,
    `L${x0},${n(c.y + r)}`,
    `Q${x0},${y0} ${n(c.x + r)},${y0}`,
    `L${n(c.x + c.largura - r)},${y0}`,
    `Q${x1},${y0} ${x1},${n(c.y + r)}`,
    `L${x1},${base}`,
    "Z",
  ].join(" ");
}

/** Pontos de uma linha de valores >= 0 num eixo de 0 ao teto (Acerto da demo: financeiro em linha). */
export function pontosDaLinha(valores: readonly number[], teto: number, a: Area): { x: number; y: number }[] {
  const xs = posicoesX(valores.length, a);
  const base = a.altura - a.base;
  const e = escala(teto, alturaUtil(a));
  return valores.map((v, i) => ({ x: xs[i], y: base - e(Math.max(0, v)) }));
}

/** "M x,y L x,y ..." ligando os pontos em ordem; vazio sem pontos. */
export function caminhoDaLinha(pontos: readonly { x: number; y: number }[]): string {
  return pontos.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

// ---------- Visão geral: linha com área (peso e receitas × despesas) ----------

export type EixoY = { min: number; max: number; marcas: number[] };

/**
 * Eixo y com marcas redondas. `doZero`: começa em 0 (dinheiro). Sem ele, a faixa abraça os
 * valores (peso: com 0, a subida de 268 para 326 kg viraria uma linha quase reta).
 */
export function eixoY(valores: readonly number[], doZero: boolean): EixoY {
  const finitos = valores.filter((v) => Number.isFinite(v));
  if (doZero) {
    const teto = tetoRedondo(Math.max(0, ...finitos));
    return { min: 0, max: teto, marcas: marcas(teto, partesDoEixo(teto)) };
  }
  if (!finitos.length) return { min: 0, max: 0, marcas: [0] };
  let lo = Math.min(...finitos);
  let hi = Math.max(...finitos);
  if (hi === lo) {
    const folga = Math.max(1, Math.abs(hi) * 0.05);
    lo -= folga;
    hi += folga;
  }
  const passo = tetoRedondo((hi - lo) / 4);
  const min = Math.floor(lo / passo) * passo;
  const max = Math.ceil(hi / passo) * passo;
  const n = Math.round((max - min) / passo);
  return { min, max, marcas: Array.from({ length: n + 1 }, (_, i) => Math.round((min + passo * i) * 1e6) / 1e6) };
}

/** Pontos de uma linha no eixo min..max (o min fica na base). */
export function pontosNaFaixa(valores: readonly number[], eixo: Pick<EixoY, "min" | "max">, a: Area): { x: number; y: number }[] {
  const xs = posicoesX(valores.length, a);
  const base = a.altura - a.base;
  const faixa = eixo.max - eixo.min;
  const h = alturaUtil(a);
  return valores.map((v, i) => ({ x: xs[i], y: faixa > 0 ? base - ((Math.min(eixo.max, Math.max(eixo.min, v)) - eixo.min) / faixa) * h : base }));
}

/** Área embaixo da linha, fechada na base; vazio sem pontos. */
export function caminhoDaArea(pontos: readonly { x: number; y: number }[], baseY: number): string {
  if (!pontos.length) return "";
  const primeiro = pontos[0];
  const ultimo = pontos[pontos.length - 1];
  return `${caminhoDaLinha(pontos)} L${ultimo.x.toFixed(1)},${baseY.toFixed(1)} L${primeiro.x.toFixed(1)},${baseY.toFixed(1)} Z`;
}
