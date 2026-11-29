// Gráfico "Peso e evolução": um painel pequeno por série (lote ou espécie sem lote),
// todos no mesmo eixo de meses e cada um com o próprio eixo de kg começando em 0.
import { marcas, posicoesX, tetoRedondo } from "./graficos.ts";
import type { Area } from "./graficos.ts";
import { kg, mesAno, numero } from "./formato.ts";
import type { PontoPeso, SeriePeso } from "./tipos.ts";

/** Classe de cor (tokens --serie-N). Segue o lote, não a posição: tirar uma série com o filtro não repinta as outras. */
export type CorSerie = "serie-1" | "serie-2" | "serie-3" | "serie-4";

const CORES_DE_LOTE: CorSerie[] = ["serie-1", "serie-2", "serie-3"];

export function corDaSerie(chave: string): CorSerie {
  if (chave.startsWith("sem-lote-")) return "serie-4";
  const id = Number(/^lote-(\d+)$/.exec(chave)?.[1] ?? 1);
  // A demo tem 3 lotes. Um 4º lote repetiria a cor, mas cada painel tem o nome escrito.
  return CORES_DE_LOTE[(Math.max(1, id) - 1) % CORES_DE_LOTE.length];
}

/** "2026-08", "2026-09"... : todos os meses que aparecem em alguma série, em ordem. */
export function mesesDoEixo(series: readonly SeriePeso[]): string[] {
  return [...new Set(series.flatMap((s) => s.pontos.map((p) => p.mes)))].sort();
}

export type PontoNoPainel = PontoPeso & { x: number; y: number };

export type Painel = {
  chave: string;
  rotulo: string;
  cor: CorSerie;
  teto: number;
  marcas: number[];
  pontos: PontoNoPainel[];
  ultimo: PontoPeso;
};

/** Um painel por série. Mês sem ponto não ganha valor: a linha só liga os pontos que existem. */
export function paineisDePeso(series: readonly SeriePeso[], a: Area): Painel[] {
  const meses = mesesDoEixo(series);
  const xs = posicoesX(meses.length, a);
  const baseY = a.altura - a.base;
  const altura = baseY - a.topo;
  return series
    .filter((s) => s.pontos.length > 0)
    .map((s) => {
      const teto = tetoRedondo(Math.max(...s.pontos.map((p) => p.pesoMedioKg)));
      return {
        chave: s.chave,
        rotulo: s.rotulo,
        cor: corDaSerie(s.chave),
        teto,
        marcas: marcas(teto, 2),
        pontos: s.pontos.map((p) => ({
          ...p,
          x: xs[meses.indexOf(p.mes)],
          y: teto > 0 ? baseY - (Math.max(0, p.pesoMedioKg) / teto) * altura : baseY,
        })),
        ultimo: s.pontos[s.pontos.length - 1],
      };
    });
}

/** "Recria bovinos — nov/2026: 319,5 kg (25 pesagens)". */
export function tituloDoPonto(rotulo: string, p: PontoPeso): string {
  return `${rotulo} — ${mesAno(p.mes)}: ${kg(p.pesoMedioKg)} (${numero(p.pesagens)} ${p.pesagens === 1 ? "pesagem" : "pesagens"})`;
}

export function notaDoPeso(minimoPesagens: number): string {
  return `Uma linha por lote; meses com menos de ${numero(minimoPesagens)} pesagens não aparecem.`;
}
