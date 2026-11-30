// Acerto da demo (ponto fraco "listas longas no celular"): paginação simples na tela,
// com ?pagina=N na URL. Funções puras, testadas no Node.
import type { ParametrosUrl } from "./filtros.ts";

export const POR_PAGINA = 20;

export type Pagina<T> = { itens: T[]; pagina: number; paginas: number; inicio: number; fim: number; total: number };

/** Corta a lista na página pedida. Página inválida ou fora do intervalo vira a mais próxima. */
export function paginar<T>(lista: readonly T[], paginaUrl: unknown, porPagina = POR_PAGINA): Pagina<T> {
  const total = lista.length;
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const bruto = typeof paginaUrl === "string" && /^\d{1,4}$/.test(paginaUrl) ? Number(paginaUrl) : 1;
  const pagina = Math.min(Math.max(1, bruto), paginas);
  const inicio = (pagina - 1) * porPagina;
  const itens = lista.slice(inicio, inicio + porPagina);
  return { itens, pagina, paginas, inicio: total ? inicio + 1 : 0, fim: inicio + itens.length, total };
}

/** ?pagina=N da URL -> N (1 se ausente ou inválido). A API corrige página além da última. */
export function lerPaginaUrl(v: unknown): number {
  return typeof v === "string" && /^[1-9]\d{0,3}$/.test(v) ? Number(v) : 1;
}

/** Endereço da página `n` mantendo os outros parâmetros (a página 1 não vai na URL). */
export function hrefDaPagina(base: string, params: ParametrosUrl, n: number): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (k === "pagina" || v === undefined) continue;
    for (const um of Array.isArray(v) ? v : [v]) q.append(k, um);
  }
  if (n > 1) q.set("pagina", String(n));
  const t = q.toString();
  return t ? `${base}?${t}` : base;
}
