// Busca do cabeçalho (GET /api/busca?q=): funções puras, testadas no Node.
import type { ResultadoBusca, TipoResultadoBusca } from "./tipos.ts";

export const MINIMO_BUSCA = 2;
export const MAXIMO_BUSCA = 80;

export const ROTULO_TIPO_BUSCA: Record<TipoResultadoBusca, string> = {
  animal: "Animais",
  lote: "Lotes",
  produto: "Produtos",
  lancamento: "Lançamentos",
};

const ORDEM: readonly TipoResultadoBusca[] = ["animal", "lote", "produto", "lancamento"];

/** Texto que vale a pena mandar para a API (aparado e cortado); null = curto demais. */
export function termoDaBusca(texto: string): string | null {
  const t = texto.trim().slice(0, MAXIMO_BUSCA);
  return t.length >= MINIMO_BUSCA ? t : null;
}

/** Só caminho interno ("/x"), nunca "//site", "javascript:" nem URL completa. */
export function hrefSeguro(v: unknown): string | null {
  return typeof v === "string" && /^\/(?!\/)[\w\-/?=&.%,]*$/.test(v) && v.length <= 200 ? v : null;
}

/** Confere a resposta da API: descarta o que não tiver tipo conhecido, título ou href interno. */
export function lerResultados(json: unknown): ResultadoBusca[] {
  const lista = (json as { resultados?: unknown } | null)?.resultados;
  if (!Array.isArray(lista)) return [];
  return lista.flatMap((r: unknown) => {
    const o = r as Partial<Record<keyof ResultadoBusca, unknown>> | null;
    const href = hrefSeguro(o?.href);
    if (!o || !href || typeof o.titulo !== "string" || !o.titulo || !ORDEM.includes(o.tipo as TipoResultadoBusca)) return [];
    return [{ tipo: o.tipo as TipoResultadoBusca, titulo: o.titulo, subtitulo: typeof o.subtitulo === "string" ? o.subtitulo : "", href }];
  });
}

export type GrupoBusca = { tipo: TipoResultadoBusca; rotulo: string; itens: (ResultadoBusca & { indice: number })[] };

/** Agrupa na ordem Animais, Lotes, Produtos, Lançamentos; `indice` é a posição para o teclado. */
export function agruparResultados(resultados: readonly ResultadoBusca[]): GrupoBusca[] {
  let indice = 0;
  return ORDEM.flatMap((tipo) => {
    const itens = resultados.filter((r) => r.tipo === tipo);
    if (!itens.length) return [];
    return [{ tipo, rotulo: ROTULO_TIPO_BUSCA[tipo], itens: itens.map((r) => ({ ...r, indice: indice++ })) }];
  });
}

/** Seta para cima/baixo, dando a volta. -1 = nenhum escolhido. */
export function moverSelecao(atual: number, passo: 1 | -1, total: number): number {
  if (total <= 0) return -1;
  if (atual < 0) return passo === 1 ? 0 : total - 1;
  return (atual + passo + total) % total;
}
