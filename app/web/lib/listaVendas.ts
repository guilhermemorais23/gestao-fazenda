// Vendas no visual novo (Parte 12): busca, abas de recebimento, resumo e paginação só no front,
// sobre a lista que a API já entrega (D2). Funções puras, testadas no Node.
import type { ParametrosUrl } from "./filtros.ts";
import type { Venda } from "./tipos.ts";

export const LIMITE_BUSCA_VENDAS = 60;
export const POR_PAGINA_VENDAS = 20;

export type Recebimento = Venda["recebimento"];
const RECEBIMENTOS: readonly Recebimento[] = ["recebido", "pendente"];

/** ?rec=recebido|pendente e ?q= (comprador, código ou nome do animal, documento). */
export type FiltrosVendas = { rec: Recebimento | null; q: string };

const um = (v: unknown): string | null => (typeof v === "string" ? v : Array.isArray(v) && typeof v[0] === "string" ? v[0] : null);

/** Filtros da URL. Valor fora da lista fechada = sem filtro; busca cortada no limite. */
export function lerFiltrosVendas(p: ParametrosUrl): FiltrosVendas {
  const rec = um(p.rec);
  return {
    rec: RECEBIMENTOS.includes(rec as Recebimento) ? (rec as Recebimento) : null,
    q: (um(p.q) ?? "").trim().slice(0, LIMITE_BUSCA_VENDAS),
  };
}

/** "/vendas?rec=pendente&q=..." (página 1: sem ?pagina). */
export function hrefVendas(f: FiltrosVendas): string {
  const q = new URLSearchParams();
  if (f.rec) q.set("rec", f.rec);
  if (f.q) q.set("q", f.q);
  const t = q.toString();
  return t ? `/vendas?${t}` : "/vendas";
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type Buscavel = Pick<Venda, "comprador" | "documento"> & { animais: Pick<Venda["animais"][number], "codigo" | "nome">[] };

/** Busca por comprador, documento, código ou nome dos animais (sem acento, sem maiúscula). */
export function casaBuscaVenda(v: Buscavel, q: string): boolean {
  if (!q) return true;
  const alvo = semAcento(q);
  const textos = [v.comprador, v.documento, ...v.animais.flatMap((a) => [a.codigo, a.nome])];
  return textos.some((t) => t !== null && semAcento(t).includes(alvo));
}

type Filtravel = Buscavel & Pick<Venda, "recebimento">;

export function filtrarVendas<T extends Filtravel>(itens: readonly T[], f: FiltrosVendas): T[] {
  return itens.filter((v) => (!f.rec || v.recebimento === f.rec) && casaBuscaVenda(v, f.q));
}

export type AbaVendas = { valor: Recebimento | ""; rotulo: string; n: number };

/** Abas Todas / Recebidas / A receber, com a contagem da busca atual. */
export function abasVendas(itens: readonly Filtravel[], f: FiltrosVendas): AbaVendas[] {
  const base = filtrarVendas(itens, { ...f, rec: null });
  return [
    { valor: "", rotulo: "Todas", n: base.length },
    { valor: "recebido", rotulo: "Recebidas", n: base.filter((v) => v.recebimento === "recebido").length },
    { valor: "pendente", rotulo: "A receber", n: base.filter((v) => v.recebimento === "pendente").length },
  ];
}

export type ResumoVendas = { vendas: number; animais: number; receitaCentavos: number; despesasCentavos: number; aReceberCentavos: number; vendasAReceber: number };

/** Cards do topo (mesma conta dos totais da API: GET /api/vendas). */
export function resumoVendas(itens: readonly Pick<Venda, "quantidade" | "valorTotalCentavos" | "despesasCentavos" | "recebimento">[]): ResumoVendas {
  const pendentes = itens.filter((v) => v.recebimento === "pendente");
  return {
    vendas: itens.length,
    animais: itens.reduce((t, v) => t + v.quantidade, 0),
    receitaCentavos: itens.reduce((t, v) => t + v.valorTotalCentavos, 0),
    despesasCentavos: itens.reduce((t, v) => t + v.despesasCentavos, 0),
    aReceberCentavos: pendentes.reduce((t, v) => t + v.valorTotalCentavos, 0),
    vendasAReceber: pendentes.length,
  };
}

/** "BOI-001" para um animal; "3 animais" para vários. */
export function animaisDaVenda(v: Pick<Venda, "quantidade"> & { animais: Pick<Venda["animais"][number], "codigo">[] }): string {
  if (v.quantidade === 1 && v.animais[0]) return v.animais[0].codigo;
  return `${v.quantidade} animais`;
}
