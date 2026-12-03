// Equipe no visual novo (Parte 12): filtro por status, busca, abas e resumo da lista.
// Funções puras, testadas no Node. Os números vêm prontos da API; aqui só filtro, soma e texto.
import type { ParametrosUrl } from "./filtros.ts";
import type { FuncionarioDaLista } from "./tipos.ts";

export const LIMITE_BUSCA_EQUIPE = 60;
export const POR_PAGINA_EQUIPE = 20;

/** Aba da lista. "ativo" é o padrão (sem ?status= na URL). */
export type StatusEquipe = "ativo" | "inativo" | "todos";
const STATUS: readonly StatusEquipe[] = ["ativo", "inativo", "todos"];

export type FiltrosEquipe = { status: StatusEquipe; q: string };

const um = (v: unknown): string | null => (typeof v === "string" ? v : Array.isArray(v) && typeof v[0] === "string" ? v[0] : null);

/** Filtros da URL (?status=&q=). Status fora da lista fechada = Ativos; busca aparada e limitada. */
export function lerFiltrosEquipe(p: ParametrosUrl): FiltrosEquipe {
  const status = um(p.status);
  return {
    status: STATUS.includes(status as StatusEquipe) ? (status as StatusEquipe) : "ativo",
    q: (um(p.q) ?? "").trim().slice(0, LIMITE_BUSCA_EQUIPE),
  };
}

/** "/equipe?status=todos&q=..." (Ativos e página 1 não vão na URL). */
export function hrefEquipe(f: FiltrosEquipe): string {
  const q = new URLSearchParams();
  if (f.status !== "ativo") q.set("status", f.status);
  if (f.q) q.set("q", f.q);
  const t = q.toString();
  return t ? `/equipe?${t}` : "/equipe";
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Filtravel = Pick<FuncionarioDaLista, "nome" | "funcao" | "status">;

/** Busca por nome ou função (sem acento, sem maiúscula). */
export function casaBuscaEquipe(f: Pick<FuncionarioDaLista, "nome" | "funcao">, q: string): boolean {
  if (!q) return true;
  const alvo = semAcento(q);
  return semAcento(f.nome).includes(alvo) || semAcento(f.funcao).includes(alvo);
}

export function filtrarEquipe<T extends Filtravel>(itens: readonly T[], f: FiltrosEquipe): T[] {
  return itens.filter((x) => (f.status === "todos" || x.status === f.status) && casaBuscaEquipe(x, f.q));
}

export type AbaEquipe = { valor: StatusEquipe; rotulo: string; n: number };

/** Abas Ativos / Inativos / Todos, contando com a busca atual. */
export function abasEquipe(itens: readonly Filtravel[], f: FiltrosEquipe): AbaEquipe[] {
  const base = itens.filter((x) => casaBuscaEquipe(x, f.q));
  return [
    { valor: "ativo", rotulo: "Ativos", n: base.filter((x) => x.status === "ativo").length },
    { valor: "inativo", rotulo: "Inativos", n: base.filter((x) => x.status === "inativo").length },
    { valor: "todos", rotulo: "Todos", n: base.length },
  ];
}

export type ResumoEquipe = { ativos: number; noTrabalho: number; minutosSemana: number };

/** Cards do topo: ativos, no trabalho agora (entrada sem saída hoje) e horas da semana de todos. */
export function resumoEquipe(itens: readonly Pick<FuncionarioDaLista, "status" | "pontoHoje" | "minutosSemana">[]): ResumoEquipe {
  return {
    ativos: itens.filter((x) => x.status === "ativo").length,
    noTrabalho: itens.filter((x) => x.pontoHoje !== null && !x.pontoHoje.saida).length,
    minutosSemana: itens.reduce((s, x) => s + x.minutosSemana, 0),
  };
}

/** "Entrou 07:00", "07:00–16:00" ou "Sem ponto". */
export function textoPontoHoje(p: FuncionarioDaLista["pontoHoje"]): string {
  if (!p) return "Sem ponto";
  return p.saida ? `${p.entrada}–${p.saida}` : `Entrou ${p.entrada}`;
}

/** "Nenhuma", "1 pendente", "3 pendentes". */
export function textoPendencias(n: number): string {
  if (n <= 0) return "Nenhuma";
  return n === 1 ? "1 pendente" : `${n} pendentes`;
}

// ---------- Ficha ----------

/** Registro de ponto do dia (o de hoje na ficha); null se não houver. */
export function pontoDoDia<T extends { data: string }>(registros: readonly T[], dia: string): T | null {
  return registros.find((r) => r.data === dia) ?? null;
}

/** Quantas atividades ainda pendentes (atrasadas entram). */
export function atividadesPendentes(atividades: readonly { status: "pendente" | "concluida" }[]): number {
  return atividades.filter((a) => a.status === "pendente").length;
}
