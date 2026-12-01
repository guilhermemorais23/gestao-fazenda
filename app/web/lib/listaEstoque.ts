// Lista do Estoque (visual da imagem aprovada): abas por categoria, busca, situação
// Normal/Atenção/Crítico, cobertura em dias, cards, ações por perfil e CSV. Funções puras,
// testadas no Node. Os números (saldo, custo médio móvel, valor, consumo) vêm prontos da API.
import { ROTULO_CATEGORIA_PRODUTO, custoPorUnidade, hrefConsumo, hrefEntradaEstoque, hrefProduto, qtd } from "./estoque.ts";
import { celulaCsv, normalizarTexto } from "./listaAnimais.ts";
import type { Perfil } from "./listaAnimais.ts";
import type { ParametrosUrl } from "./filtros.ts";
import type { ProdutoDaListaEstoque } from "./tipos.ts";

// ---------- Situação e cobertura ----------

export type Situacao = "normal" | "atencao" | "critico" | "inativo";

export const ROTULO_SITUACAO: Readonly<Record<Situacao, string>> = { normal: "Normal", atencao: "Atenção", critico: "Crítico", inativo: "Inativo" };

/** Até 7 dias de cobertura é crítico; até 15, atenção. */
export const COBERTURA_CRITICA = 7;
export const COBERTURA_ATENCAO = 15;

type BaseSituacao = Pick<ProdutoDaListaEstoque, "status" | "saldo" | "estoqueMinimo" | "abaixoMinimo" | "coberturaDias">;

/**
 * Crítico: abaixo do mínimo com metade ou menos do mínimo, ou cobertura de até 7 dias.
 * Atenção: abaixo do mínimo (o mesmo alerta automático da API) ou cobertura de até 15 dias.
 */
export function situacaoProduto(p: BaseSituacao): Situacao {
  if (p.status === "inativo") return "inativo";
  const c = p.coberturaDias;
  if ((p.abaixoMinimo && p.saldo * 2 <= p.estoqueMinimo) || (c !== null && c <= COBERTURA_CRITICA)) return "critico";
  if (p.abaixoMinimo || (c !== null && c <= COBERTURA_ATENCAO)) return "atencao";
  return "normal";
}

/** Cor da cobertura: vermelho até 7 dias, laranja até 15, verde acima; null = sem consumo. */
export function tomCobertura(dias: number | null): "vermelho" | "laranja" | "verde" | null {
  if (dias === null) return null;
  if (dias <= COBERTURA_CRITICA) return "vermelho";
  if (dias <= COBERTURA_ATENCAO) return "laranja";
  return "verde";
}

/** "30 dias", "1 dia", "—". */
export function textoCobertura(dias: number | null): string {
  if (dias === null) return "—";
  return dias === 1 ? "1 dia" : `${dias.toLocaleString("pt-BR")} dias`;
}

/** Dica da cobertura: de onde sai o número. */
export function dicaCobertura(p: Pick<ProdutoDaListaEstoque, "consumoMedioDia" | "unidade" | "status">): string {
  if (p.status === "inativo") return "Produto inativo: sem cobertura.";
  if (p.consumoMedioDia === null) return "Sem consumo nos últimos 30 dias: não dá para calcular a cobertura.";
  return `Consumo médio de ${qtd(p.consumoMedioDia, p.unidade)} por dia nos últimos 30 dias.`;
}

/** Ícone do produto pela categoria: frasco (medicamento/vacina), saco (rações e insumos) ou caixa. */
export type IconeProduto = "saco" | "frasco" | "caixa";
const SACO = new Set(["racao", "suplemento", "sal_mineral", "milho", "silagem", "ingrediente"]);
export function iconeProduto(categoria: string): IconeProduto {
  if (categoria === "medicamento_vacina") return "frasco";
  return SACO.has(categoria) ? "saco" : "caixa";
}

// ---------- Filtros da URL ----------

export const POR_PAGINA_ESTOQUE = [5, 10, 20, 50] as const;
export const POR_PAGINA_PADRAO = 10;
export const LIMITE_BUSCA_ESTOQUE = 60;

/** Filtro dos cards: só os críticos ou só os abaixo do mínimo. */
export type FiltroSituacao = "critico" | "abaixo" | null;

export type FiltrosEstoque = { cat: string | null; q: string; sit: FiltroSituacao; por: number };

export const FILTROS_ESTOQUE_PADRAO: FiltrosEstoque = { cat: null, q: "", sit: null, por: POR_PAGINA_PADRAO };

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** ?cat=&q=&sit=&por= -> filtros. Categoria fora da lista, busca longa e por-página estranho são ignorados. */
export function lerFiltrosEstoque(params: ParametrosUrl, categorias: readonly string[]): FiltrosEstoque {
  const cat = um(params.cat);
  const q = (um(params.q) ?? "").replace(/\s+/g, " ").trim().slice(0, LIMITE_BUSCA_ESTOQUE);
  const sit = um(params.sit);
  const por = Number(um(params.por));
  return {
    cat: cat !== undefined && categorias.includes(cat) ? cat : null,
    q,
    sit: sit === "critico" || sit === "abaixo" ? sit : null,
    por: (POR_PAGINA_ESTOQUE as readonly number[]).includes(por) ? por : POR_PAGINA_PADRAO,
  };
}

/** Endereço da lista com os filtros (o padrão não vai na URL; a página volta para a 1ª). */
export function hrefEstoque(f: FiltrosEstoque): string {
  const p = new URLSearchParams();
  if (f.cat) p.set("cat", f.cat);
  if (f.q) p.set("q", f.q);
  if (f.sit) p.set("sit", f.sit);
  if (f.por !== POR_PAGINA_PADRAO) p.set("por", String(f.por));
  const t = p.toString();
  return t ? `/estoque?${t}` : "/estoque";
}

/** Busca no nome e na categoria, sem acento e sem diferença de maiúsculas. */
export function filtrarEstoque<T extends ProdutoDaListaEstoque>(itens: readonly T[], f: FiltrosEstoque, comCategoria = true): T[] {
  const q = normalizarTexto(f.q);
  return itens.filter((p) => {
    if (comCategoria && f.cat !== null && p.categoria !== f.cat) return false;
    if (f.sit === "critico" && situacaoProduto(p) !== "critico") return false;
    if (f.sit === "abaixo" && !p.abaixoMinimo) return false;
    return !q || normalizarTexto(`${p.nome} ${p.categoriaRotulo}`).includes(q);
  });
}

// ---------- Abas e cards ----------

export type AbaEstoque = { valor: string; rotulo: string; n: number };

/**
 * Abas: "Todos os itens" e as categorias que têm produto (as fixas na ordem do cadastro e as
 * criadas pelo usuário depois, em ordem alfabética). Contagem com a busca e o filtro de situação.
 */
export function abasEstoque(todos: readonly ProdutoDaListaEstoque[], f: FiltrosEstoque): AbaEstoque[] {
  const fixas = Object.keys(ROTULO_CATEGORIA_PRODUTO);
  const rotulos = new Map<string, string>();
  for (const p of todos) if (!rotulos.has(p.categoria)) rotulos.set(p.categoria, p.categoriaRotulo);
  const ordem = [...rotulos.keys()].sort((a, b) => {
    const ia = fixas.indexOf(a);
    const ib = fixas.indexOf(b);
    if (ia >= 0 || ib >= 0) return (ia < 0 ? Infinity : ia) - (ib < 0 ? Infinity : ib);
    return (rotulos.get(a) ?? a).localeCompare(rotulos.get(b) ?? b, "pt-BR");
  });
  const visiveis = filtrarEstoque(todos, f, false);
  const conta = (cat: string | null) => visiveis.filter((p) => cat === null || p.categoria === cat).length;
  return [{ valor: "", rotulo: "Todos os itens", n: conta(null) }, ...ordem.map((c) => ({ valor: c, rotulo: rotulos.get(c) ?? c, n: conta(c) }))];
}

export type ResumoEstoque = { emEstoque: number; criticos: number; abaixoMinimo: number; valorCentavos: number | null };

/** Cards: produtos ativos, críticos, abaixo do mínimo (o alerta da API) e o valor (null para o Campo). */
export function resumoEstoque(todos: readonly ProdutoDaListaEstoque[], valorCentavos: number | null): ResumoEstoque {
  const ativos = todos.filter((p) => p.status === "ativo");
  return {
    emEstoque: ativos.length,
    criticos: ativos.filter((p) => situacaoProduto(p) === "critico").length,
    abaixoMinimo: ativos.filter((p) => p.abaixoMinimo).length,
    valorCentavos,
  };
}

// ---------- Ações por perfil ----------

export type ChaveAcaoProduto = "ficha" | "consumo" | "entrada" | "editar";
export type AcaoProduto = { chave: ChaveAcaoProduto; rotulo: string; href: string };

export const hrefEditarProduto = (id: number) => `${hrefProduto(id)}/editar`;

/** "⋯" do produto. O Campo vê a ficha e lança consumo; entrada e edição são do administrador. Inativo: só a ficha (e editar). */
export function acoesDoProduto(p: Pick<ProdutoDaListaEstoque, "id" | "status">, perfil: Perfil): AcaoProduto[] {
  const admin = perfil === "administrador";
  const ativo = p.status === "ativo";
  const acoes: AcaoProduto[] = [{ chave: "ficha", rotulo: "Ver ficha e histórico", href: hrefProduto(p.id) }];
  if (ativo) acoes.push({ chave: "consumo", rotulo: "Registrar saída (consumo)", href: hrefConsumo(p.id) });
  if (ativo && admin) acoes.push({ chave: "entrada", rotulo: "Registrar entrada (compra)", href: hrefEntradaEstoque(p.id) });
  if (admin) acoes.push({ chave: "editar", rotulo: "Editar produto", href: hrefEditarProduto(p.id) });
  return acoes;
}

/** Unidade embaixo do nome: "Unidade: kg". */
export const subtituloProduto = (p: Pick<ProdutoDaListaEstoque, "unidade">) => `Unidade: ${p.unidade}`;

/** Custo médio na coluna (null para o Campo ou sem saldo). */
export const valorUnitario = (p: Pick<ProdutoDaListaEstoque, "custoMedioCentavos" | "unidade">) => custoPorUnidade(p.custoMedioCentavos, p.unidade);

// ---------- CSV ----------

const reais = (c: number | null) => (c === null ? null : c / 100);

/** CSV da lista (UTF-8 com BOM, ";"). Colunas de R$ só para quem vê dinheiro. */
export function csvEstoque(itens: readonly ProdutoDaListaEstoque[], comValores: boolean): string {
  const colunas = [
    "Produto", "Categoria", "Unidade", "Estoque atual", "Estoque mínimo", "Consumo médio por dia", "Cobertura (dias)",
    ...(comValores ? ["Valor unitário (R$)", "Valor total (R$)"] : []),
    "Situação",
  ];
  const linhas = itens.map((p) =>
    [
      p.nome, p.categoriaRotulo, p.unidade, p.saldo, p.estoqueMinimo, p.consumoMedioDia, p.coberturaDias,
      ...(comValores ? [reais(p.custoMedioCentavos), reais(p.valorEstimadoCentavos)] : []),
      ROTULO_SITUACAO[situacaoProduto(p)],
    ]
      .map(celulaCsv)
      .join(";"),
  );
  return `﻿${[colunas.map(celulaCsv).join(";"), ...linhas].join("\r\n")}\r\n`;
}

export const nomeArquivoCsvEstoque = (hoje: string) => `estoque-${hoje}.csv`;
