// Gráfico "Peso e evolução": um painel pequeno por série (lote ou espécie sem lote),
// todos no mesmo eixo de meses (os 6 da janela da API) e cada um com o próprio eixo de kg.
import { posicoesX } from "./graficos.ts";
import type { Area } from "./graficos.ts";
import { kg, mesAno, numero } from "./formato.ts";
import type { JanelaPeso, PontoPeso, SeriePeso } from "./tipos.ts";

/** Classe de cor (tokens --serie-N). Segue o lote, não a posição: tirar uma série com o filtro não repinta as outras. */
export type CorSerie = "serie-1" | "serie-2" | "serie-3" | "serie-4";

const CORES_DE_LOTE: CorSerie[] = ["serie-1", "serie-2", "serie-3"];

export function corDaSerie(chave: string): CorSerie {
  if (chave.startsWith("sem-lote-")) return "serie-4";
  const id = Number(/^lote-(\d+)$/.exec(chave)?.[1] ?? 1);
  // A demo tem 3 lotes. Um 4º lote repetiria a cor, mas cada painel tem o nome escrito.
  return CORES_DE_LOTE[(Math.max(1, id) - 1) % CORES_DE_LOTE.length];
}

/** "2026-08", "2026-09"... : todos os meses que aparecem em alguma série, em ordem (API sem janela). */
export function mesesDoEixo(series: readonly SeriePeso[]): string[] {
  return [...new Set(series.flatMap((s) => s.pontos.map((p) => p.mes)))].sort();
}

const RE_MES = /^(\d{4})-(\d{2})$/;

/** Todos os meses de `inicio` a `fim` ("AAAA-MM"), inclusive. Entrada inválida devolve []. */
export function mesesDaJanela(janela: JanelaPeso): string[] {
  const a = RE_MES.exec(janela.inicio);
  const b = RE_MES.exec(janela.fim);
  if (!a || !b) return [];
  let indice = Number(a[1]) * 12 + Number(a[2]) - 1;
  const fim = Number(b[1]) * 12 + Number(b[2]) - 1;
  const meses: string[] = [];
  // Limite de 10 anos: um "fim" absurdo não trava a página.
  for (; indice <= fim && meses.length < 120; indice++) {
    meses.push(`${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, "0")}`);
  }
  return meses;
}

export type EscalaPainel = { minimo: number; maximo: number; marcas: number[] };

const PASSOS = [1, 2, 2.5, 5, 10];
const redondo = (n: number) => Math.round(n * 1e6) / 1e6;

/** Menor passo "redondo" (1, 2, 2,5, 5 × 10^k) que é >= n. */
function passoRedondo(n: number): number {
  const potencia = 10 ** Math.floor(Math.log10(n));
  return redondo((PASSOS.find((p) => p * potencia >= n - 1e-9) ?? 10) * potencia);
}

/** Faixa mínima do eixo, em fração do maior valor: variação pequena fica quase plana. */
const FAIXA_MINIMA = 0.25;

/**
 * Eixo de kg de um painel, sem começar em 0: vai de um número redondo abaixo do menor
 * valor a um acima do maior, com 3 a 5 marcas. A faixa nunca é menor que 1/4 do maior
 * valor, para 4 kg a mais em 420 kg (equinos) não virarem uma "subida".
 */
export function escalaDoPainel(valores: readonly number[]): EscalaPainel {
  if (valores.length === 0) return { minimo: 0, maximo: 10, marcas: [0, 5, 10] };
  let baixo = Math.max(0, Math.min(...valores));
  let alto = Math.max(0, ...valores);
  const faixaMinima = Math.max(alto * FAIXA_MINIMA, 1);
  if (alto - baixo < faixaMinima) {
    const centro = (alto + baixo) / 2;
    baixo = centro - faixaMinima / 2;
    alto = centro + faixaMinima / 2;
    if (baixo < 0) {
      alto -= baixo;
      baixo = 0;
    }
  }
  let passo = passoRedondo((alto - baixo) / 2);
  let minimo = 0;
  let partes = 0;
  // passo >= faixa/2 dá 1 a 4 partes; com 1 parte só, divide o passo para ter um meio.
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    minimo = redondo(Math.floor(baixo / passo + 1e-9) * passo);
    const maximo = redondo(Math.ceil(alto / passo - 1e-9) * passo);
    partes = Math.max(1, Math.round((maximo - minimo) / passo));
    if (partes >= 2) break;
    passo = redondo(passo / 2);
  }
  const marcas = Array.from({ length: partes + 1 }, (_, i) => redondo(minimo + passo * i));
  return { minimo, maximo: marcas[marcas.length - 1], marcas };
}

export type PontoNoPainel = PontoPeso & { x: number; y: number };

export type Painel = EscalaPainel & {
  chave: string;
  rotulo: string;
  cor: CorSerie;
  pontos: PontoNoPainel[];
  primeiro: PontoPeso;
  ultimo: PontoPeso;
  /** Último menos o primeiro ponto, em kg (1 casa). */
  variacaoKg: number;
  /** y (no viewBox) de um valor em kg, na escala deste painel. */
  yDe: (kg: number) => number;
};

/**
 * Um painel por série, todos no mesmo eixo de `meses` (a janela de 6 meses).
 * Mês sem ponto não ganha valor: a linha só liga os pontos que existem.
 * Ponto de mês fora do eixo é ignorado.
 */
export function paineisDePeso(series: readonly SeriePeso[], meses: readonly string[], a: Area): Painel[] {
  const xs = posicoesX(meses.length, a);
  const baseY = a.altura - a.base;
  const altura = baseY - a.topo;
  return series.flatMap((s): Painel[] => {
    const pontos = s.pontos.filter((p) => meses.includes(p.mes));
    if (pontos.length === 0) return [];
    const escala = escalaDoPainel(pontos.map((p) => p.pesoMedioKg));
    const faixa = escala.maximo - escala.minimo;
    const yDe = (v: number) => baseY - ((Math.min(escala.maximo, Math.max(escala.minimo, v)) - escala.minimo) / faixa) * altura;
    const primeiro = pontos[0];
    const ultimo = pontos[pontos.length - 1];
    return [
      {
        ...escala,
        chave: s.chave,
        rotulo: s.rotulo,
        cor: corDaSerie(s.chave),
        pontos: pontos.map((p) => ({ ...p, x: xs[meses.indexOf(p.mes)], y: yDe(p.pesoMedioKg) })),
        primeiro,
        ultimo,
        variacaoKg: Math.round((ultimo.pesoMedioKg - primeiro.pesoMedioKg) * 10) / 10,
        yDe,
      },
    ];
  });
}

/** "+58,8 kg desde ago/2026" (do primeiro ao último ponto do painel). */
export function textoVariacao(p: Painel): string {
  if (p.pontos.length < 2) return "Só um mês com pesagens suficientes";
  const desde = `desde ${mesAno(p.primeiro.mes)}`;
  if (p.variacaoKg === 0) return `Sem variação ${desde}`;
  return `${p.variacaoKg > 0 ? "+" : ""}${kg(p.variacaoKg)} ${desde}`;
}

/** "Recria bovinos — nov/2026: 319,5 kg (25 pesagens)". */
export function tituloDoPonto(rotulo: string, p: PontoPeso): string {
  return `${rotulo} — ${mesAno(p.mes)}: ${kg(p.pesoMedioKg)} (${numero(p.pesagens)} ${p.pesagens === 1 ? "pesagem" : "pesagens"})`;
}

export function notaDoPeso(minimoPesagens: number): string {
  return `Uma linha por lote; meses com menos de ${numero(minimoPesagens)} pesagens não aparecem.`;
}

/** Subtítulo do bloco, com o tamanho da janela vindo da API. */
export function descricaoDoPeso(meses: number): string {
  const quando = meses === 1 ? "do último mês" : `dos últimos ${numero(meses)} meses`;
  return `Evolução ${quando} (não muda com o filtro de período).`;
}

// ---------- Peso de um animal só (ficha, Parte 3) ----------

export type PontoDoAnimal = { data: string; pesoKg: number; x: number; y: number };

export type GraficoAnimal = {
  escala: EscalaPainel;
  pontos: PontoDoAnimal[];
  /** Datas escritas no eixo x, sem se encostarem; a última sempre aparece. */
  rotulosX: { data: string; x: number }[];
  yDe: (kg: number) => number;
};

const diaDe = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/**
 * Pesagens de um animal (da mais antiga para a mais nova) no mesmo desenho dos painéis do
 * Dashboard: eixo de kg pela escalaDoPainel (não começa em 0) e x pela data, proporcional
 * aos dias entre as pesagens. Uma pesagem só fica no meio. `distanciaMinima` = espaço
 * mínimo (em unidades do viewBox) entre duas datas escritas no eixo.
 */
export function graficoDoAnimal(
  pesagens: readonly { data: string; pesoKg: number }[],
  a: Area,
  distanciaMinima: number,
): GraficoAnimal | null {
  if (pesagens.length === 0) return null;
  const escala = escalaDoPainel(pesagens.map((p) => p.pesoKg));
  const baseY = a.altura - a.base;
  const altura = baseY - a.topo;
  const faixa = escala.maximo - escala.minimo;
  const yDe = (v: number) => baseY - ((Math.min(escala.maximo, Math.max(escala.minimo, v)) - escala.minimo) / faixa) * altura;
  const largura = a.largura - a.esquerda - a.direita;
  const inicio = diaDe(pesagens[0].data);
  const total = diaDe(pesagens[pesagens.length - 1].data) - inicio;
  const xDe = (iso: string) => (total > 0 ? a.esquerda + ((diaDe(iso) - inicio) / total) * largura : a.esquerda + largura / 2);
  const pontos = pesagens.map((p) => ({ data: p.data, pesoKg: p.pesoKg, x: xDe(p.data), y: yDe(p.pesoKg) }));

  // Do último para o primeiro: cada data só entra se ficar longe da anterior escrita.
  const rotulosX: { data: string; x: number }[] = [];
  for (let i = pontos.length - 1; i >= 0; i--) {
    const p = pontos[i];
    const ultimoEscrito = rotulosX[0];
    if (ultimoEscrito && ultimoEscrito.x - p.x < distanciaMinima) continue;
    rotulosX.unshift({ data: p.data, x: p.x });
  }
  return { escala, pontos, rotulosX, yDe };
}
