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

/**
 * Números da paginação: a 1ª, a atual ±1 e a última; "…" no buraco (um buraco de uma página só
 * mostra o número, que ocupa o mesmo espaço do "…").
 */
export function paginasVisiveis(atual: number, total: number): (number | "…")[] {
  if (total <= 1) return [1];
  const a = Math.min(Math.max(1, atual), total);
  const marcadas = [...new Set([1, a - 1, a, a + 1, total])].filter((n) => n >= 1 && n <= total).sort((x, y) => x - y);
  const saida: (number | "…")[] = [];
  for (const n of marcadas) {
    const anterior = saida[saida.length - 1];
    if (typeof anterior === "number" && n - anterior === 2) saida.push(anterior + 1);
    else if (typeof anterior === "number" && n - anterior > 2) saida.push("…");
    saida.push(n);
  }
  return saida;
}
