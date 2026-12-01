// Relatórios no visual novo: assunto (abas-pílula), ícone, etiquetas do que cada relatório traz,
// cards a partir do `resumo` da API e etiquetas nas células. Funções puras, testadas no Node.
import type { ParametrosUrl } from "./filtros.ts";
import type { NomeIcone } from "./painel.ts";
import type { ColunaRelatorio, InfoRelatorio } from "./tipos.ts";

export type AssuntoRelatorio = "rebanho" | "estoque" | "manejo" | "financeiro" | "outros";
export type TomRelatorio = "verde" | "laranja" | "azul" | "amarelo";

export const ROTULO_ASSUNTO: Record<AssuntoRelatorio, string> = {
  rebanho: "Rebanho",
  estoque: "Estoque",
  manejo: "Manejo",
  financeiro: "Financeiro",
  outros: "Outros",
};
const ORDEM_ASSUNTO: AssuntoRelatorio[] = ["rebanho", "estoque", "manejo", "financeiro", "outros"];

/** Etiqueta do que o relatório traz; `dinheiro` = só o Administrador vê (a coluna é em R$). */
type Etiqueta = { texto: string; dinheiro?: boolean };
type Extra = { assunto: AssuntoRelatorio; icone: NomeIcone; tom: TomRelatorio; etiquetas: Etiqueta[] };

const EXTRAS: Record<string, Extra> = {
  inventario: { assunto: "rebanho", icone: "rebanho", tom: "verde", etiquetas: [{ texto: "Espécie e categoria" }, { texto: "Lote e local" }, { texto: "Status" }, { texto: "Último peso" }] },
  pesagens: { assunto: "rebanho", icone: "pesagem", tom: "azul", etiquetas: [{ texto: "Peso (kg)" }, { texto: "Responsável" }, { texto: "Anuladas marcadas" }] },
  movimentacoes: { assunto: "rebanho", icone: "lote", tom: "verde", etiquetas: [{ texto: "Lote de origem e destino" }, { texto: "Local" }, { texto: "Motivo" }] },
  estoque: { assunto: "estoque", icone: "estoque", tom: "laranja", etiquetas: [{ texto: "Entradas e consumos" }, { texto: "Lote" }, { texto: "Fornecedor" }, { texto: "Valor em R$", dinheiro: true }] },
  consumo: { assunto: "estoque", icone: "consumo", tom: "laranja", etiquetas: [{ texto: "Por lote" }, { texto: "Quantidade" }, { texto: "Fornecimentos" }, { texto: "Custo atribuído", dinheiro: true }] },
  manejos: { assunto: "manejo", icone: "seringa", tom: "azul", etiquetas: [{ texto: "Vacinas e tratamentos" }, { texto: "Animal ou lote" }, { texto: "Próxima data" }, { texto: "Custo", dinheiro: true }] },
  financeiro: { assunto: "financeiro", icone: "dinheiro", tom: "amarelo", etiquetas: [{ texto: "Receitas e despesas" }, { texto: "Categoria" }, { texto: "Status" }, { texto: "Resultado", dinheiro: true }] },
  custos: { assunto: "financeiro", icone: "dinheiro", tom: "amarelo", etiquetas: [{ texto: "Por lote e por animal" }, { texto: "Aquisição" }, { texto: "Alimentação" }, { texto: "Sanidade", dinheiro: true }] },
};
const EXTRA_PADRAO: Extra = { assunto: "outros", icone: "relatorio", tom: "verde", etiquetas: [] };

export const extraDoRelatorio = (chave: string): Extra => (Object.hasOwn(EXTRAS, chave) ? EXTRAS[chave] : EXTRA_PADRAO);

/** Etiquetas do cartão: o período (ou "posição de hoje") e o que o relatório traz; sem R$ para o Campo. */
export function etiquetasDoRelatorio(r: Pick<InfoRelatorio, "chave" | "periodo">, admin: boolean): string[] {
  const base = extraDoRelatorio(r.chave)
    .etiquetas.filter((e) => admin || !e.dinheiro)
    .map((e) => e.texto);
  return [r.periodo ? "Por período" : "Posição de hoje", ...base];
}

export type AbaRelatorio = { valor: AssuntoRelatorio | ""; rotulo: string; n: number };

/** "Todos" e um assunto por grupo que existe na lista (o Campo não vê o Financeiro). */
export function abasRelatorios(lista: readonly Pick<InfoRelatorio, "chave">[]): AbaRelatorio[] {
  const abas: AbaRelatorio[] = [{ valor: "", rotulo: "Todos", n: lista.length }];
  for (const a of ORDEM_ASSUNTO) {
    const n = lista.filter((r) => extraDoRelatorio(r.chave).assunto === a).length;
    if (n > 0) abas.push({ valor: a, rotulo: ROTULO_ASSUNTO[a], n });
  }
  return abas;
}

/** ?assunto= da URL; só vale se for um assunto com relatório na lista. */
export function lerAssunto(v: ParametrosUrl[string], abas: readonly AbaRelatorio[]): AssuntoRelatorio | null {
  const t = Array.isArray(v) ? v[0] : v;
  const achada = abas.find((a) => a.valor !== "" && a.valor === t);
  return achada && achada.valor !== "" ? achada.valor : null;
}

export const filtrarPorAssunto = <T extends Pick<InfoRelatorio, "chave">>(lista: readonly T[], assunto: AssuntoRelatorio | null): T[] =>
  assunto ? lista.filter((r) => extraDoRelatorio(r.chave).assunto === assunto) : [...lista];

export const hrefRelatorios = (assunto: AssuntoRelatorio | null) => (assunto ? `/relatorios?assunto=${encodeURIComponent(assunto)}` : "/relatorios");

// ---------- Relatório aberto ----------

export type CardRelatorio = { titulo: string; valor: string; tom: TomRelatorio | "vermelho"; negativo: boolean };

const RE_MOEDA = /^(.+?):?\s+(-?R\$\s?[\d.,]+)$/u;
const RE_CONTAGEM = /^(\d[\d.]*)\s+(.+)$/u;
const maiuscula = (t: string) => t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1);
const plural = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

/**
 * Cards do resumo que a API já devolve ("68 animais", "Receitas R$ 1.200,00", "Custo atribuído: R$ …").
 * Texto que não é número nem R$ vira nota. O card "Linhas" só entra se nenhum card já disser o mesmo total.
 */
export function cardsDoResumo(resumo: readonly string[], totalLinhas: number): { cards: CardRelatorio[]; notas: string[] } {
  const cards: CardRelatorio[] = [];
  const notas: string[] = [];
  for (const bruto of resumo) {
    const t = bruto.trim();
    const m = RE_MOEDA.exec(t);
    if (m) {
      const negativo = m[2].startsWith("-");
      const titulo = maiuscula(m[1].trim());
      const tom = /despesa/i.test(titulo) || negativo ? "vermelho" : "verde";
      cards.push({ titulo, valor: m[2], tom, negativo });
      continue;
    }
    const c = RE_CONTAGEM.exec(t);
    if (c) {
      cards.push({ titulo: maiuscula(c[2]), valor: c[1], tom: "verde", negativo: false });
      continue;
    }
    if (t) notas.push(t);
  }
  const total = totalLinhas.toLocaleString("pt-BR");
  if (!cards.some((c) => c.valor === total)) cards.unshift({ titulo: totalLinhas === 1 ? "Linha no relatório" : "Linhas no relatório", valor: total, tom: "azul", negativo: false });
  return { cards, notas };
}

export const textoLinhas = (n: number) => plural(n, "linha", "linhas");

/** Classe da etiqueta de uma célula (status, tipo, anulada, nível); null = texto simples. */
export function etiquetaDaCelula(coluna: string, valor: unknown): string | null {
  if (typeof valor !== "string" || valor === "") return null;
  switch (coluna) {
    case "status":
      if (valor === "Ativo" || valor === "Pago/recebido") return "verde";
      if (valor === "Vendido" || valor === "Pendente" || valor === "Previsto") return "laranja";
      return "cinza";
    case "tipo":
      if (valor === "Entrada" || valor === "Receita") return "verde";
      if (valor === "Despesa") return "vermelho";
      if (valor === "Consumo") return "laranja";
      return "neutra";
    case "anulada":
    case "anulado":
      return valor === "Sim" ? "vermelho" : null;
    case "nivel":
      return valor === "Lote" ? "azul" : "neutra";
    default:
      return null;
  }
}

/** Coluna numérica (alinhada à direita). */
export const colunaNumerica = (c: Pick<ColunaRelatorio, "tipo">) => c.tipo === "moeda" || c.tipo === "numero";

/** Tabela com muitas colunas só aparece em conteúdo bem largo; antes disso, cartões. */
export const larguraDaTabela = (colunas: number): "curta" | "larga" => (colunas >= 9 ? "larga" : "curta");

export const POR_PAGINA_RELATORIO = 20;
