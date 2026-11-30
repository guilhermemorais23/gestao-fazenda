// Cards e blocos do Dashboard "Visão geral" (spec seção 4).
// Os títulos ficam aqui; os números vêm da API (GET /api/dashboard) e só são formatados.
import { kg, moeda, numero } from "./formato.ts";
import type { Filtros } from "./filtros.ts";
import type { Dashboard } from "./tipos.ts";

export type ChaveCard =
  | "animaisAtivos"
  | "especies"
  | "confinamento"
  | "pesoMedio"
  | "estoque"
  | "despesas"
  | "receitas"
  | "resultado";

export type Card = { chave: ChaveCard; titulo: string; dica: string };
export type Bloco = { titulo: string; descricao: string };

export const CARDS: Card[] = [
  { chave: "animaisAtivos", titulo: "Animais ativos", dica: "Total de animais ativos na fazenda." },
  { chave: "especies", titulo: "Bovinos · Ovinos · Equinos", dica: "Quantidade de animais de cada espécie." },
  { chave: "confinamento", titulo: "Em confinamento", dica: "Animais que estão no confinamento agora." },
  { chave: "pesoMedio", titulo: "Peso médio atual", dica: "Média da última pesagem de cada animal." },
  { chave: "estoque", titulo: "Estoque de ração", dica: "Quantidade de ração e suplemento e o valor estimado." },
  { chave: "despesas", titulo: "Despesas do período", dica: "Soma das despesas lançadas no período." },
  { chave: "receitas", titulo: "Receitas do período", dica: "Soma das receitas lançadas no período." },
  { chave: "resultado", titulo: "Resultado simplificado", dica: "Receitas menos despesas do período." },
];

/**
 * Dashboard simples: estes cards aparecem de cara; os outros ficam em "Ver mais números".
 * Visual novo (D2): Rebanho, Estoque e Resultado; o 4º card de cara é "Pendências", que vem dos
 * alertas (lib/painel.ts, cardsDoTopo) e não é um destes. O Peso médio foi para "Ver mais números".
 */
export const CARDS_PRINCIPAIS: readonly Card["chave"][] = ["animaisAtivos", "estoque", "resultado"];

export const BLOCOS: Bloco[] = [
  { titulo: "Rebanho por espécie", descricao: "Animais ativos de cada espécie." },
  { titulo: "Peso e evolução", descricao: "Evolução do peso médio mês a mês (não muda com o filtro de período)." },
  { titulo: "Movimentação financeira", descricao: "Receitas e despesas de cada semana (ou mês) do período, em linha." },
  { titulo: "Estoque crítico", descricao: "Produtos abaixo do estoque mínimo." },
  { titulo: "Agenda e alertas", descricao: "Vacinação, vermifugação, pesagem pendente, estoque e previsão de parto." },
  { titulo: "Atividades recentes", descricao: "Últimas movimentações de animais, pesagens, estoque e lançamentos." },
];

/** Dica do card. Com filtro de espécie ou lote, "Animais ativos" deixa de ser a fazenda toda. */
export function dicaDoCard(card: Card, filtros: Pick<Filtros, "especie" | "lote">): string {
  const filtrado = filtros.especie !== null || filtros.lote !== null;
  if (card.chave === "animaisAtivos" && filtrado) return "Animais ativos com os filtros escolhidos.";
  return card.dica;
}

export type ValorCard = {
  /** null = sem dado (API fora do ar ou nenhum animal pesado): a tela mostra o traço. */
  valor: string | null;
  aux?: string;
  negativo?: boolean;
  /** O número é da fazenda toda: não muda com o filtro de espécie/lote que está ligado. */
  fazendaToda: boolean;
};

const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

/** Texto de cada card a partir da resposta da API (null = API fora do ar). */
export function valoresDosCards(d: Dashboard | null): Record<ChaveCard, ValorCard> {
  if (!d) {
    const vazio: ValorCard = { valor: null, fazendaToda: false };
    return Object.fromEntries(CARDS.map((c) => [c.chave, vazio])) as Record<ChaveCard, ValorCard>;
  }
  const c = d.cards;
  const r = c.resultado.valorCentavos;
  return {
    animaisAtivos: { valor: numero(c.animaisAtivos.total), fazendaToda: false },
    especies: {
      valor: [c.especies.bovinos, c.especies.ovinos, c.especies.equinos].map(numero).join(" · "),
      fazendaToda: false,
    },
    confinamento: { valor: numero(c.confinamento.total), fazendaToda: false },
    pesoMedio: {
      valor: c.pesoMedio.kg === null ? null : kg(c.pesoMedio.kg),
      aux: c.pesoMedio.kg === null ? "Nenhum animal pesado" : plural(c.pesoMedio.animaisPesados, "animal pesado", "animais pesados"),
      fazendaToda: false,
    },
    estoque: {
      valor: kg(c.estoque.saldoKg),
      aux: d.semDinheiro ? undefined : `Valor estimado ${moeda(c.estoque.valorEstimadoCentavos)}`,
      fazendaToda: c.estoque.fazendaToda,
    },
    despesas: { valor: moeda(c.despesas.valorCentavos), fazendaToda: c.despesas.fazendaToda },
    receitas: { valor: moeda(c.receitas.valorCentavos), fazendaToda: c.receitas.fazendaToda },
    resultado: {
      valor: r > 0 ? `+${moeda(r)}` : moeda(r),
      aux: c.resultado.rotulo,
      negativo: c.resultado.negativo,
      fazendaToda: c.resultado.fazendaToda,
    },
  };
}

/** "Ver mais" no fim de cada painel do Dashboard: a página com todas as informações do assunto. */
export const VER_MAIS_DOS_BLOCOS: Record<string, { href: string; rotulo: string }> = {
  "Rebanho por espécie": { href: "/animais", rotulo: "Ver mais em Animais" },
  "Peso e evolução": { href: "/pesagens", rotulo: "Ver mais em Pesagens" },
  "Movimentação financeira": { href: "/financeiro", rotulo: "Ver mais no Financeiro" },
  "Estoque crítico": { href: "/estoque", rotulo: "Ver mais no Estoque" },
  "Agenda e alertas": { href: "/alertas", rotulo: "Ver mais em Alertas" },
  "Atividades recentes": { href: "/manejo/atividades", rotulo: "Ver mais em Atividades" },
};

/** Cards com dinheiro: escondidos de quem não é administrador. */
export const CARDS_DE_DINHEIRO: readonly ChaveCard[] = ["despesas", "receitas", "resultado"];

/** Os cards de cara (fora Pendências). Sem dinheiro (perfil Campo), "Resultado" dá lugar a "Em confinamento". */
export function cardsPrincipais(semDinheiro: boolean): readonly ChaveCard[] {
  return semDinheiro ? ["animaisAtivos", "estoque", "confinamento"] : CARDS_PRINCIPAIS;
}
