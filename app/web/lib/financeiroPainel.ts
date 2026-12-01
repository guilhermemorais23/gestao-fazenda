// Financeiro no visual novo (imagem aprovada em 30/11): cards, barras dos 6 meses, rosca das
// despesas e contas a vencer. Funções puras, testadas no Node. Os números vêm da API como estão:
// aqui só se decide a forma de mostrar.
import { colunasDuplas, escala, marcas, partesDoEixo } from "./graficos.ts";
import type { Area, Coluna } from "./graficos.ts";
import { queryFinanceiro } from "./financeiro.ts";
import type { FiltrosFinanceiro } from "./financeiro.ts";
import { data, dataCurta, mesCurto, moeda, moedaCompacta } from "./formato.ts";
import { fatiasRosca, variacao } from "./painel.ts";
import type { FatiaRosca, Variacao } from "./painel.ts";
import type { ListaFinanceiro, PainelFinanceiro } from "./tipos.ts";

// ---------- Links para a lista completa (mesma tela, âncora #lancamentos) ----------

export const ANCORA_LISTA = "lancamentos";

/** "/financeiro?tipo=receita#lancamentos": filtros da lista + âncora (o período padrão não vai). */
export function hrefLista(f: FiltrosFinanceiro): string {
  return `/financeiro${queryFinanceiro(f)}#${ANCORA_LISTA}`;
}

const SEM_FILTRO = { tipo: null, categoria: null, status: null, origem: null } as const;

/** Nova receita/despesa: o formulário que já existe, com o tipo escolhido. */
export const hrefNovo = (tipo: "receita" | "despesa") => `/financeiro/novo?tipo=${tipo}`;

// ---------- Variação ----------

/**
 * Despesa que sobe é ruim: a seta e o texto continuam dizendo o sentido (↑ alta), mas a cor da
 * pílula inverte (alta vermelha, queda verde).
 */
export function variacaoDespesa(pct: number | null | undefined): Variacao | null {
  const v = variacao(pct);
  if (!v || v.sinal === "estavel") return v;
  return { ...v, sinal: v.sinal === "alta" ? "baixa" : "alta" };
}

// ---------- 5 cards ----------

export type IconeFinanceiro = "receita" | "despesa" | "resultado" | "a-pagar" | "a-receber" | "conta";
export type CardFinanceiro = {
  chave: "receitas" | "despesas" | "resultado" | "a-pagar" | "a-receber";
  titulo: string;
  valor: string;
  negativo: boolean;
  variacao: Variacao | null;
  /** Texto pequeno embaixo quando não há pílula (de onde vem o número). */
  nota: string | null;
  icone: IconeFinanceiro;
  tom: "verde" | "vermelho" | "amarelo" | "azul";
  href: string;
};

/**
 * Receitas, Despesas e Resultado do período (os números da lista, iguais à Visão geral) com a
 * variação contra o período anterior; A pagar e A receber = em aberto (previsto ou pendente), de
 * qualquer data. Sem o painel (API antiga), os cards saem sem pílula.
 */
export function cardsFinanceiro(lista: ListaFinanceiro, painel: PainelFinanceiro | null, f: FiltrosFinanceiro): CardFinanceiro[] {
  const r = lista.resumo;
  const v = painel?.variacao;
  const base = { ...f, ...SEM_FILTRO };
  const semPilula = (pct: number | null | undefined) => (lista.periodo.todos ? "todo o período" : pct === null || pct === undefined ? "sem base no período anterior" : null);
  return [
    {
      chave: "receitas",
      titulo: "Receitas",
      valor: moeda(r.receitasCentavos),
      negativo: false,
      variacao: variacao(v?.receitasPct),
      nota: semPilula(v?.receitasPct),
      icone: "receita",
      tom: "verde",
      href: hrefLista({ ...base, tipo: "receita" }),
    },
    {
      chave: "despesas",
      titulo: "Despesas",
      valor: moeda(r.despesasCentavos),
      negativo: false,
      variacao: variacaoDespesa(v?.despesasPct),
      nota: semPilula(v?.despesasPct),
      icone: "despesa",
      tom: "vermelho",
      href: hrefLista({ ...base, tipo: "despesa" }),
    },
    {
      chave: "resultado",
      titulo: "Resultado",
      valor: moeda(r.resultadoCentavos),
      negativo: r.resultadoCentavos < 0,
      variacao: variacao(v?.resultadoPct),
      nota: semPilula(v?.resultadoPct),
      icone: "resultado",
      tom: "verde",
      href: hrefLista(base),
    },
    {
      chave: "a-pagar",
      titulo: "A pagar",
      valor: moeda(r.aPagarCentavos),
      negativo: false,
      variacao: null,
      nota: "em aberto, qualquer data",
      icone: "a-pagar",
      tom: "amarelo",
      href: hrefLista({ ...base, periodo: "todos", tipo: "despesa", status: "em_aberto" }),
    },
    {
      chave: "a-receber",
      titulo: "A receber",
      valor: moeda(r.aReceberCentavos),
      negativo: false,
      variacao: null,
      nota: "em aberto, qualquer data",
      icone: "a-receber",
      tom: "azul",
      href: hrefLista({ ...base, periodo: "todos", tipo: "receita", status: "em_aberto" }),
    },
  ];
}

/** "Últimos 30 dias: 03/11 a 02/12/2026" ou "Todo o período". */
export function textoPeriodo(p: ListaFinanceiro["periodo"]): string {
  if (p.todos) return "Todo o período";
  return `Últimos ${p.dias} dias: ${dataCurta(p.inicio)} a ${data(p.fim)}`;
}

// ---------- Barras dos 6 meses ----------

/** "2026-07" -> "Jul". */
export function rotuloMes(mes: string): string {
  const c = mesCurto(mes);
  return c.charAt(0).toUpperCase() + c.slice(1);
}

export type DesenhoBarras = {
  grupos: { mes: string; rotulo: string; centro: number; receita: Coluna; despesa: Coluna; receitasCentavos: number; despesasCentavos: number }[];
  linhas: { valor: number; texto: string; y: number }[];
  baseY: number;
};

/** Colunas lado a lado (receita, despesa) por mês, com as linhas de grade do eixo em R$. */
export function desenhoBarras(pontos: PainelFinanceiro["meses"]["pontos"], area: Area): DesenhoBarras {
  const { grupos, teto } = colunasDuplas(
    pontos.map((p) => ({ a: p.receitasCentavos, b: p.despesasCentavos })),
    area,
  );
  const baseY = area.altura - area.base;
  const h = escala(teto, area.altura - area.topo - area.base);
  return {
    baseY,
    linhas: marcas(teto, partesDoEixo(teto)).map((v) => ({ valor: v, texto: moedaCompacta(v), y: baseY - h(v) })),
    grupos: grupos.map((g, i) => ({
      mes: pontos[i].mes,
      rotulo: rotuloMes(pontos[i].mes),
      centro: g.centro,
      receita: g.a,
      despesa: g.b,
      receitasCentavos: pontos[i].receitasCentavos,
      despesasCentavos: pontos[i].despesasCentavos,
    })),
  };
}

/** Texto do gráfico para leitor de tela: "Jul: receitas R$ 1,00, despesas R$ 2,00; ...". */
export function leituraBarras(pontos: PainelFinanceiro["meses"]["pontos"]): string {
  return pontos.map((p) => `${rotuloMes(p.mes)}: receitas ${moeda(p.receitasCentavos)}, despesas ${moeda(p.despesasCentavos)}`).join("; ");
}

// ---------- Rosca das despesas por categoria ----------

/**
 * Até `maximo` fatias: as maiores categorias e o resto somado em "Outros" (com uma categoria só
 * sobrando, ela aparece com o próprio nome). As % somam 100.
 */
export function fatiasDespesas(itens: readonly { categoria: string; valorCentavos: number }[], maximo = 5): { total: number; fatias: FatiaRosca[] } {
  const validos = itens.filter((i) => i.valorCentavos > 0).sort((a, b) => b.valorCentavos - a.valorCentavos || a.categoria.localeCompare(b.categoria));
  const cabem = validos.length <= maximo ? validos : validos.slice(0, maximo - 1);
  const resto = validos.slice(cabem.length);
  const grupos = cabem.map((i) => ({ rotulo: i.categoria, quantidade: i.valorCentavos }));
  if (resto.length) grupos.push({ rotulo: "Outros", quantidade: resto.reduce((t, i) => t + i.valorCentavos, 0) });
  return fatiasRosca(grupos);
}

// ---------- Contas a vencer ----------

/** Dias até a data (de competência, que faz as vezes de vencimento). */
export function textoVencimento(dias: number): string {
  if (dias <= 0) return "Vence hoje";
  if (dias === 1) return "Vence amanhã";
  return `Vence em ${dias} dias`;
}
