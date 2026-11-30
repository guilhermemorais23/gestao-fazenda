// Estoque e alimentação (Parte 6): formulários -> JSON, quantidade e dinheiro sem ponto flutuante,
// prévia da entrada e do consumo, links e rótulos. Funções puras. A regra de verdade fica na API
// (app/api/src/regras.mjs e estoque.mjs): saldo no tempo, custo médio móvel (D1) e rateio (D3).
import { centavosBR } from "./entradas.ts";
import { moeda, numero } from "./formato.ts";
import { rotuloDe } from "./animais.ts";
import type { ProdutoDoEstoque, UnidadeEstoque } from "./tipos.ts";

/** Mesmos limites da API (LIMITES_ESTOQUE). */
export const LIMITES_TEXTO_ESTOQUE = { nome: 60, observacoes: 500, fornecedor: 100, documento: 40, responsavel: 60, observacao: 500 } as const;
export const QUANTIDADE_MAX = 1_000_000;
export const VALOR_MAX_CENTAVOS = 100_000_000_000;

const RE_ID = /^[1-9]\d{0,8}$/;
const vazioNull = (v: string): string | null => (v.trim() === "" ? null : v.trim());
/** Id de select: "" -> null, "3" -> 3; outra coisa vai como está (a API recusa). */
const idOuNull = (v: string): number | string | null => (v === "" ? null : RE_ID.test(v) ? Number(v) : v);

// ---------- Quantidade e dinheiro ----------

/** "1234,5" -> "1.234,5"; inteiro sem ",0". Uma casa, como a API. */
function decimal1(n: number): string {
  const d = Math.round(Math.abs(n) * 10);
  const inteiro = String(Math.floor(d / 10)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (n < 0 && d > 0 ? "−" : "") + inteiro + (d % 10 ? `,${d % 10}` : "");
}

/** "150 kg", "1 unidade", "3 unidades", "12,5 litros" (igual a qtdBR da API). */
export function qtd(n: number, unidade: string): string {
  const t = decimal1(n);
  if (unidade === "kg") return `${t} kg`;
  return `${t} ${n === 1 ? unidade : `${unidade}s`}`;
}

/** Custo médio por unidade: "R$ 1,85/kg". */
export function custoPorUnidade(centavos: number | null, unidade: string): string {
  return centavos === null ? "—" : `${moeda(centavos)}/${unidade}`;
}

type OpcoesQuantidade = { oque?: string; zeroPode?: boolean };

/**
 * Texto de quantidade -> número com uma casa, sem ponto flutuante na conta: "412,5" -> 412,5,
 * "1.234,5" -> 1234,5, "1.500" -> 1500 (ponto de milhar), "412.5" -> 412,5. Vazio -> null.
 * `inteira` (unidade): só números inteiros. Também devolve em décimos (as contas da prévia).
 */
export function quantidadeBR(entrada: string, inteira: boolean, { oque = "A quantidade", zeroPode = false }: OpcoesQuantidade = {}): { valor: number; decimos: number } | { erro: string } | null {
  const t = entrada.trim();
  if (t === "") return null;
  if (t.length > 16) return { erro: "Use números, por exemplo 412,5." };
  let m: RegExpExecArray | null;
  let inteiro: string;
  let fracao: string;
  if ((m = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d+))?$/.exec(t))) {
    inteiro = m[1].replace(/\./g, "");
    fracao = m[2] ?? "";
  } else if ((m = /^(\d+)(?:[,.](\d+))?$/.exec(t))) {
    inteiro = m[1];
    fracao = m[2] ?? "";
  } else {
    return { erro: "Use números, por exemplo 412,5." };
  }
  fracao = fracao.replace(/0+$/, "");
  if (fracao.length > 1) return { erro: "Use no máximo 1 casa depois da vírgula." };
  if (inteira && fracao !== "") return { erro: `${oque} é um número inteiro de unidades.` };
  if (inteiro.length > 8) return { erro: `${oque} pode ser no máximo ${numero(QUANTIDADE_MAX)}.` };
  const decimos = Number(inteiro) * 10 + Number(fracao || "0");
  if (decimos === 0 && !zeroPode) return { erro: `${oque} precisa ser maior que 0.` };
  if (decimos > QUANTIDADE_MAX * 10) return { erro: `${oque} pode ser no máximo ${numero(QUANTIDADE_MAX)}.` };
  return { valor: decimos / 10, decimos };
}

/** round(a × b ÷ c), meio para cima, sem perder precisão (igual a multDiv da API). */
export function multDiv(a: number, b: number, c: number): number {
  return Number((BigInt(a) * BigInt(b) * BigInt(2) + BigInt(c)) / (BigInt(2) * BigInt(c)));
}

/** Número da API para o campo de texto: 412.5 -> "412,5". */
const quantidadeParaCampo = (n: number) => String(n).replace(".", ",");

// ---------- Prévias ----------

/** Entrada: custo unitário (por kg, litro ou unidade) ou custo total da compra. */
export type ModoCusto = "unitario" | "total";
export type PreviaEntrada = { totalCentavos: number; unitarioCentavos: number };

/** Do unitário sai o total (meio centavo para cima); do total sai o unitário (só informativo). Igual à API. */
export function previaEntrada(modo: ModoCusto, centavos: number, decimos: number): PreviaEntrada | { erro: string } {
  const total = modo === "unitario" ? multDiv(centavos, decimos, 10) : centavos;
  if (total > VALOR_MAX_CENTAVOS) return { erro: "Valor acima do limite aceito (R$ 1 bilhão no total)." };
  return { totalCentavos: total, unitarioCentavos: modo === "unitario" ? centavos : multDiv(total, 10, decimos) };
}

export function textoPreviaEntrada(modo: ModoCusto, p: PreviaEntrada, quantidade: number, unidade: string): string {
  if (modo === "unitario") return `${qtd(quantidade, unidade)} × ${custoPorUnidade(p.unitarioCentavos, unidade)} = ${moeda(p.totalCentavos)}.`;
  return `${moeda(p.totalCentavos)} por ${qtd(quantidade, unidade)}: cerca de ${custoPorUnidade(p.unitarioCentavos, unidade)}.`;
}

export type PreviaConsumo = { custoCentavos: number; porCabecaCentavos: number | null };

/** Consumo: custo estimado = quantidade × custo médio de hoje (a API calcula o exato na data). */
export function previaConsumo(decimos: number, custoMedioCentavos: number | null, animais: number): PreviaConsumo | null {
  if (custoMedioCentavos === null) return null;
  const custo = multDiv(custoMedioCentavos, decimos, 10);
  return { custoCentavos: custo, porCabecaCentavos: animais > 0 ? multDiv(custo, 1, animais) : null };
}

export function textoPreviaConsumo(p: PreviaConsumo, animais: number): string {
  const base = `Custo estimado: ${moeda(p.custoCentavos)} (pelo custo médio de hoje)`;
  if (p.porCabecaCentavos === null) return `${base}.`;
  return `${base}, cerca de ${moeda(p.porCabecaCentavos)} por cabeça para ${animais === 1 ? "1 animal" : `${animais} animais`}.`;
}

/** Consumo maior que o saldo de hoje nunca passa (nem com data passada): a mesma frase da API. */
export function saldoInsuficiente(saldo: number, decimos: number, unidade: string): string | null {
  return decimos > Math.round(saldo * 10) ? `Saldo de ${qtd(saldo, unidade)}; consumo de ${qtd(decimos / 10, unidade)}.` : null;
}

// ---------- Produto ----------

export const CAMPOS_FORM_PRODUTO = ["nome", "categoria", "unidade", "estoqueMinimo", "status", "observacoes"] as const;
export type CampoProduto = (typeof CAMPOS_FORM_PRODUTO)[number];
export type ValoresProduto = Record<CampoProduto, string>;
export type ProdutoParaForm = Pick<ProdutoDoEstoque, "nome" | "categoria" | "unidade" | "estoqueMinimo" | "observacoes" | "status">;

export function valoresIniciaisProduto(p: ProdutoParaForm | null): ValoresProduto {
  return {
    nome: p?.nome ?? "",
    categoria: p?.categoria ?? "",
    unidade: p?.unidade ?? "kg",
    estoqueMinimo: p ? quantidadeParaCampo(p.estoqueMinimo) : "",
    observacoes: p?.observacoes ?? "",
    status: p?.status ?? "ativo",
  };
}

/** Corpo do POST (sem status: nasce ativo) ou do PUT /api/estoque/produtos. Mínimo vazio = 0. */
export function corpoDoProduto(v: ValoresProduto, modo: "criar" | "editar"): { corpo: Record<string, unknown>; erros: Record<string, string> } {
  const erros: Record<string, string> = Object.create(null);
  const min = quantidadeBR(v.estoqueMinimo, v.unidade === "unidade", { oque: "O estoque mínimo", zeroPode: true });
  if (min && "erro" in min) erros.estoqueMinimo = min.erro;
  const corpo: Record<string, unknown> = {
    nome: vazioNull(v.nome),
    categoria: vazioNull(v.categoria),
    unidade: vazioNull(v.unidade),
    estoqueMinimo: min === null ? 0 : "valor" in min ? min.valor : null,
    observacoes: vazioNull(v.observacoes),
  };
  if (modo === "editar") corpo.status = vazioNull(v.status);
  return { corpo, erros };
}

// ---------- Entrada por compra ----------

export const CAMPOS_FORM_ENTRADA_ESTOQUE = ["produtoId", "quantidade", "custo", "data", "fornecedor", "documento", "responsavel", "observacao"] as const;
export type ValoresEntradaEstoque = {
  produtoId: string;
  quantidade: string;
  modoCusto: ModoCusto;
  custo: string;
  data: string;
  fornecedor: string;
  documento: string;
  responsavel: string;
  observacao: string;
};

/** Corpo do POST /api/estoque/entradas: custo unitário OU total, em centavos inteiros. */
export function corpoDaEntradaEstoque(v: ValoresEntradaEstoque, inteira: boolean): { corpo: Record<string, unknown>; erros: Record<string, string> } {
  const erros: Record<string, string> = Object.create(null);
  const q = quantidadeBR(v.quantidade, inteira);
  if (q && "erro" in q) erros.quantidade = q.erro;
  const c = centavosBR(v.custo);
  if (c && "erro" in c) erros.custo = c.erro;
  const corpo: Record<string, unknown> = {
    produtoId: idOuNull(v.produtoId),
    quantidade: q && "valor" in q ? q.valor : null,
    data: vazioNull(v.data),
    fornecedor: vazioNull(v.fornecedor),
    documento: vazioNull(v.documento),
    responsavel: vazioNull(v.responsavel),
    observacao: vazioNull(v.observacao),
  };
  corpo[v.modoCusto === "unitario" ? "custoUnitarioCentavos" : "custoTotalCentavos"] = c && "centavos" in c ? c.centavos : null;
  return { corpo, erros };
}

/** Erros da API -> campos da tela: custo unitário e custo total são o mesmo campo "custo". */
export function camposDaApiEstoque(campos: Record<string, string>): Record<string, string> {
  const saida: Record<string, string> = Object.create(null);
  for (const [k, msg] of Object.entries(campos)) saida[k === "custoUnitarioCentavos" || k === "custoTotalCentavos" ? "custo" : k] = msg;
  return saida;
}

// ---------- Consumo por lote (D4) ----------

export const CAMPOS_FORM_CONSUMO = ["produtoId", "loteId", "quantidade", "data", "responsavel", "observacao"] as const;
export type ValoresConsumo = Record<(typeof CAMPOS_FORM_CONSUMO)[number], string>;

/** Corpo do POST /api/estoque/consumos. */
export function corpoDoConsumo(v: ValoresConsumo, inteira: boolean): { corpo: Record<string, unknown>; erros: Record<string, string> } {
  const erros: Record<string, string> = Object.create(null);
  const q = quantidadeBR(v.quantidade, inteira);
  if (q && "erro" in q) erros.quantidade = q.erro;
  return {
    corpo: {
      produtoId: idOuNull(v.produtoId),
      loteId: idOuNull(v.loteId),
      quantidade: q && "valor" in q ? q.valor : null,
      data: vazioNull(v.data),
      responsavel: vazioNull(v.responsavel),
      observacao: vazioNull(v.observacao),
    },
    erros,
  };
}

// ---------- Links, URL e rótulos ----------

/** "/estoque/produtos/3" (id sempre codificado). */
export const hrefProduto = (id: number) => `/estoque/produtos/${encodeURIComponent(String(id))}`;

function comQuery(base: string, pares: [string, number | null | undefined][]): string {
  const p = new URLSearchParams();
  for (const [k, v] of pares) if (v !== null && v !== undefined) p.set(k, String(v));
  const q = p.toString();
  return q ? `${base}?${q}` : base;
}

/** Entrada já com o produto escolhido: "/estoque/entrada?produto=3". */
export const hrefEntradaEstoque = (produtoId?: number | null) => comQuery("/estoque/entrada", [["produto", produtoId]]);

/** Consumo já com produto e/ou lote escolhidos: "/estoque/consumo?produto=1&lote=2". */
export const hrefConsumo = (produtoId?: number | null, loteId?: number | null) =>
  comQuery("/estoque/consumo", [
    ["produto", produtoId],
    ["lote", loteId],
  ]);

/** Id vindo da URL (?produto=3): só número positivo; o resto é ignorado. */
export function lerIdDaUrl(v: unknown): number | null {
  return typeof v === "string" && RE_ID.test(v) ? Number(v) : null;
}

/** Aviso depois de salvar (?salvo=...). */
export function avisoEstoqueSalvo(v: unknown): string | null {
  if (v === "criado") return "Produto cadastrado.";
  if (v === "editado") return "Alterações salvas.";
  if (v === "entrada") return "Entrada registrada. A despesa da compra foi lançada no financeiro.";
  if (v === "consumo") return "Consumo registrado. O custo foi para o lote; nenhuma despesa nova.";
  return null;
}

// Mesmos rótulos de app/api/src/regras.mjs (CATEGORIAS_PRODUTO e STATUS_PRODUTO).
export const ROTULO_CATEGORIA_PRODUTO: Readonly<Record<string, string>> = {
  racao: "Ração",
  suplemento: "Suplemento",
  sal_mineral: "Sal mineral",
  milho: "Milho",
  silagem: "Silagem",
  ingrediente: "Ingrediente",
  medicamento_vacina: "Medicamento/vacina",
  outro: "Outro",
};
export const ROTULO_STATUS_PRODUTO: Readonly<Record<string, string>> = { ativo: "Ativo", inativo: "Inativo" };

export const rotuloCategoriaProduto = (v: string) => rotuloDe(ROTULO_CATEGORIA_PRODUTO, v, v);
export const rotuloStatusProduto = (v: string) => rotuloDe(ROTULO_STATUS_PRODUTO, v, v);

/** Unidade sem conversão (D2): rótulo para a tela. */
export const ROTULO_UNIDADE: Readonly<Record<UnidadeEstoque, string>> = { kg: "kg", litro: "litro", unidade: "unidade" };

/** Valor do antes/depois da auditoria do produto em texto. */
export function valorAuditoriaProduto(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (campo === "estoqueMinimo" && typeof valor === "number") return decimal1(valor);
  const t = String(valor);
  if (campo === "categoria") return rotuloCategoriaProduto(t);
  if (campo === "status") return rotuloStatusProduto(t);
  return t;
}
