// Compras e fornecedores no visual novo (Parte 12): abas de período e de tipo, busca e paginação
// só no front, sobre a lista que a API já entrega (D2). O período continua no mesmo ?periodo=
// que a página já lia (padrão 90 dias). Funções puras, testadas no Node.
import { PERIODOS_FINANCEIRO } from "./financeiro.ts";
import type { PeriodoFinanceiro } from "./financeiro.ts";
import type { ParametrosUrl } from "./filtros.ts";
import type { Compra, FornecedorDaLista } from "./tipos.ts";

export const LIMITE_BUSCA_COMPRAS = 60;
export const POR_PAGINA_COMPRAS = 20;
export const PERIODO_PADRAO_COMPRAS: PeriodoFinanceiro = 90;

export type TipoCompra = Compra["tipo"];
const TIPOS: readonly TipoCompra[] = ["animais", "estoque"];

export type FiltrosCompras = { periodo: PeriodoFinanceiro; tipo: TipoCompra | null; q: string };

const um = (v: unknown): string | null => (typeof v === "string" ? v : Array.isArray(v) && typeof v[0] === "string" ? v[0] : null);

/** ?periodo= (lista fechada, padrão 90), ?tipo=animais|estoque e ?q= (cortada no limite). */
export function lerFiltrosCompras(p: ParametrosUrl): FiltrosCompras {
  const periodo = um(p.periodo);
  const tipo = um(p.tipo);
  return {
    periodo: PERIODOS_FINANCEIRO.find((x) => String(x.valor) === periodo)?.valor ?? PERIODO_PADRAO_COMPRAS,
    tipo: TIPOS.includes(tipo as TipoCompra) ? (tipo as TipoCompra) : null,
    q: (um(p.q) ?? "").trim().slice(0, LIMITE_BUSCA_COMPRAS),
  };
}

/** "/compras?periodo=30&tipo=estoque&q=..." (período padrão e página 1 ficam fora da URL). */
export function hrefCompras(f: FiltrosCompras): string {
  const q = new URLSearchParams();
  if (f.periodo !== PERIODO_PADRAO_COMPRAS) q.set("periodo", String(f.periodo));
  if (f.tipo) q.set("tipo", f.tipo);
  if (f.q) q.set("q", f.q);
  const t = q.toString();
  return t ? `/compras?${t}` : "/compras";
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type Filtravel = Pick<Compra, "tipo" | "descricao" | "fornecedor" | "documento">;

/** Busca pelo que foi comprado, pelo fornecedor ou pelo documento (sem acento, sem maiúscula). */
export function casaBuscaCompra(c: Filtravel, q: string): boolean {
  if (!q) return true;
  const alvo = semAcento(q);
  return [c.descricao, c.fornecedor, c.documento].some((t) => t !== null && semAcento(t).includes(alvo));
}

export function filtrarCompras<T extends Filtravel>(itens: readonly T[], f: Pick<FiltrosCompras, "tipo" | "q">): T[] {
  return itens.filter((c) => (!f.tipo || c.tipo === f.tipo) && casaBuscaCompra(c, f.q));
}

export const ROTULO_TIPO_COMPRA: Record<TipoCompra, string> = { animais: "Animais", estoque: "Ração e insumos" };

export type AbaCompras = { valor: TipoCompra | ""; rotulo: string; n: number };

/** Abas Todas / Animais / Ração e insumos, com a contagem da busca atual. */
export function abasCompras(itens: readonly Filtravel[], f: Pick<FiltrosCompras, "tipo" | "q">): AbaCompras[] {
  const base = filtrarCompras(itens, { ...f, tipo: null });
  return [
    { valor: "", rotulo: "Todas", n: base.length },
    ...TIPOS.map((t) => ({ valor: t, rotulo: ROTULO_TIPO_COMPRA[t], n: base.filter((c) => c.tipo === t).length })),
  ];
}

export type ResumoFornecedores = { total: number; ativos: number; comCompra: number };

/** Contagem do painel de fornecedores. */
export function resumoFornecedores(itens: readonly Pick<FornecedorDaLista, "status" | "compras">[]): ResumoFornecedores {
  return { total: itens.length, ativos: itens.filter((x) => x.status === "ativo").length, comCompra: itens.filter((x) => x.compras > 0).length };
}

/** Fornecedores ativos primeiro, depois quem comprou mais (valor), depois o nome. Não muda a lista original. */
export function ordenarFornecedores<T extends Pick<FornecedorDaLista, "status" | "comprasCentavos" | "nome">>(itens: readonly T[]): T[] {
  return [...itens].sort(
    (a, b) => Number(a.status === "inativo") - Number(b.status === "inativo") || b.comprasCentavos - a.comprasCentavos || a.nome.localeCompare(b.nome, "pt-BR"),
  );
}
