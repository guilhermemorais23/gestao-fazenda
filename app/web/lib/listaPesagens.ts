// Tela de Pesagens no visual novo: busca na URL, abas por espécie, cards, peso anterior, status
// e quem pode anular. Funções puras: a API já manda o GMD (só intervalo positivo), o resumo do
// período e a contagem de cada espécie; aqui só se lê a URL e se monta o texto.
import { kg, numero } from "./formato.ts";
import { textoGmd } from "./animais.ts";
import { montarQueryEm } from "./filtros.ts";
import type { Filtros, ParametrosUrl } from "./filtros.ts";
import { rotuloTipoPesagem } from "./pesagens.ts";
import type { Especie, ListaPesagens, PesagemDaLista } from "./tipos.ts";

/** Mesmo teto da API (LIMITES.busca). */
export const LIMITE_BUSCA_PESAGENS = 60;

/** ?q= da URL: texto aparado e cortado no teto; qualquer outra coisa vira "". */
export function lerBuscaPesagens(params: ParametrosUrl): string {
  const v = params.q;
  return typeof v === "string" ? v.trim().slice(0, LIMITE_BUSCA_PESAGENS) : "";
}

/** "/pesagens?periodo=90&lote=2&q=BOI" (sem página: trocar filtro volta à 1ª). */
export function hrefListaPesagens(f: Filtros, q: string): string {
  const base = montarQueryEm("/pesagens", f);
  const busca = q.trim();
  if (!busca) return base;
  return `${base}${base.includes("?") ? "&" : "?"}q=${encodeURIComponent(busca)}`;
}

export type AbaPesagens = { valor: Especie | ""; rotulo: string; n: number | null };

/** Todas, Bovinos, Equinos e Ovinos (a ordem da lista de Animais), com a contagem da API. */
export function abasPesagens(porEspecie: Partial<Record<Especie, number>> | undefined): AbaPesagens[] {
  const n = (e: Especie) => (porEspecie && typeof porEspecie[e] === "number" ? porEspecie[e] : null);
  const especies: { valor: Especie; rotulo: string }[] = [
    { valor: "bovino", rotulo: "Bovinos" },
    { valor: "equino", rotulo: "Equinos" },
    { valor: "ovino", rotulo: "Ovinos" },
  ];
  const todas = porEspecie ? especies.reduce((s, e) => s + (n(e.valor) ?? 0), 0) : null;
  return [{ valor: "", rotulo: "Todas", n: todas }, ...especies.map((e) => ({ ...e, n: n(e.valor) }))];
}

/** Filtros ao clicar numa aba: troca a espécie e larga o lote que for de outra espécie. */
export function filtrosDaAba(f: Filtros, especie: Especie | "", lotes: readonly { id: number; especie: Especie }[]): Filtros {
  const nova = especie === "" ? null : especie;
  const lote = f.lote === null || nova === null ? f.lote : lotes.some((l) => l.id === f.lote && l.especie === nova) ? f.lote : null;
  return { ...f, especie: nova, lote };
}

export type CardPesagens = {
  chave: "pesagens" | "peso" | "gmd" | "sem";
  titulo: string;
  valor: string;
  aux: string;
  tom: "verde" | "laranja" | "azul" | "amarelo";
  /** Só o "sem pesagem" com animais leva a algum lugar: os alertas desse tipo. */
  href: string | null;
};

/** Os 4 cards do topo, do resumo do período (anuladas fora das contas). */
export function cardsPesagens(l: Pick<ListaPesagens, "resumo">): CardPesagens[] {
  const r = l.resumo;
  const anuladas = r.anuladas === 1 ? "1 anulada fora das contas" : `${numero(r.anuladas)} anuladas fora das contas`;
  const gmd = typeof r.gmdMedioKgDia === "number" ? textoGmd(r.gmdMedioKgDia).texto : "—";
  const comGmd = r.pesagensComGmd ?? 0;
  const sem = r.semPesagem;
  return [
    { chave: "pesagens", titulo: "Pesagens no período", valor: numero(r.pesagens), aux: r.anuladas ? anuladas : `${animaisTexto(r.animais)} pesados`, tom: "verde", href: null },
    { chave: "peso", titulo: "Peso médio", valor: r.pesoMedioKg === null ? "—" : kg(r.pesoMedioKg), aux: "das pesagens válidas", tom: "azul", href: null },
    {
      chave: "gmd",
      titulo: "GMD médio",
      valor: gmd,
      aux: comGmd ? `de ${numero(comGmd)} ${comGmd === 1 ? "pesagem com base" : "pesagens com base"}` : "sem pesagem anterior para comparar",
      tom: "verde",
      href: null,
    },
    {
      chave: "sem",
      titulo: sem ? `Sem pesagem há +${sem.dias} dias` : "Sem pesagem recente",
      valor: sem ? animaisTexto(sem.animais) : "—",
      aux: "animais ativos",
      tom: sem && sem.animais > 0 ? "laranja" : "amarelo",
      href: sem && sem.animais > 0 ? "/alertas?tipo=sem_pesagem" : null,
    },
  ];
}

function animaisTexto(n: number): string {
  return `${numero(n)} ${n === 1 ? "animal" : "animais"}`;
}

/** "Válida", "Anulada" ou "Discrepância confirmada" (a etiqueta diz o texto, não só a cor). */
export function statusPesagem(p: Pick<PesagemDaLista, "anulada" | "discrepanciaConfirmada">): { chave: "valida" | "anulada" | "discrepancia"; rotulo: string } {
  if (p.anulada) return { chave: "anulada", rotulo: "Anulada" };
  if (p.discrepanciaConfirmada) return { chave: "discrepancia", rotulo: "Discrepância confirmada" };
  return { chave: "valida", rotulo: "Válida" };
}

/** Anular (D3) só a válida de animal ativo: a API recusa as outras (a do animal vendido é histórico). */
export function podeAnular(p: Pick<PesagemDaLista, "anulada" | "animalStatus">): boolean {
  return !p.anulada && (p.animalStatus === undefined || p.animalStatus === "ativo");
}

export function textoPesoAnterior(p: Pick<PesagemDaLista, "pesoAnteriorKg">): string {
  return typeof p.pesoAnteriorKg === "number" ? kg(p.pesoAnteriorKg) : "—";
}

/** Tipo da pesagem e, embaixo, o método: "Manual · Balança do curral". */
export function origemPesagem(p: Pick<PesagemDaLista, "tipo" | "tipoRotulo" | "origemDado" | "equipamento">): { tipo: string; metodo: string } {
  const metodo = p.origemDado === "manual" || p.origemDado === undefined ? "Manual" : p.origemDado;
  return { tipo: p.tipoRotulo ?? rotuloTipoPesagem(p.tipo), metodo: p.equipamento ? `${metodo} · ${p.equipamento}` : metodo };
}

/** "BOI-012 (Trovão)" para os rótulos de leitor de tela. */
export function quemPesou(p: Pick<PesagemDaLista, "codigo" | "animalNome">): string {
  return p.animalNome ? `${p.codigo} (${p.animalNome})` : p.codigo;
}
