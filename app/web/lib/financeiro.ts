// Financeiro, vendas e fornecedores (Parte 7): formulário -> JSON, filtros da URL, prévia da venda e
// links. Funções puras (testadas no Node). A API confere tudo de novo e grava tudo ou nada.
import { centavosBR, ratear } from "./entradas.ts";
import { multDiv } from "./estoque.ts";
import { moeda } from "./formato.ts";
import { numeroBR } from "./animais.ts";
import type { ParametrosUrl } from "./filtros.ts";
import type { Lancamento, StatusLancamento } from "./tipos.ts";

const RE_ID = /^[1-9]\d{0,8}$/;
const vazioNull = (v: string): string | null => (v.trim() === "" ? null : v.trim());
const umValor = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

// ---------- Filtros (?periodo=90&tipo=despesa&categoria=...&status=em_aberto&origem=manual) ----------

export type PeriodoFinanceiro = 30 | 90 | 365 | "todos";
export type FiltrosFinanceiro = { periodo: PeriodoFinanceiro; tipo: string | null; categoria: string | null; status: string | null; origem: string | null };
export const FILTROS_FINANCEIRO_PADRAO: FiltrosFinanceiro = { periodo: 30, tipo: null, categoria: null, status: null, origem: null };

export const PERIODOS_FINANCEIRO: { valor: PeriodoFinanceiro; rotulo: string }[] = [
  { valor: 30, rotulo: "Últimos 30 dias" },
  { valor: 90, rotulo: "Últimos 90 dias" },
  { valor: 365, rotulo: "Últimos 12 meses" },
  { valor: "todos", rotulo: "Todo o período" },
];
const TIPOS = ["receita", "despesa"];
const STATUS_FILTRO = ["previsto", "pendente", "pago", "cancelado", "em_aberto"];
const ORIGENS = ["manual", "compra_animais", "compra_estoque", "venda_animal", "despesa_venda"];
const TEXTO_SEGURO = /^[\p{L}\p{N} ./()-]{1,60}$/u;

/** Lê os filtros da URL; o que não for válido volta ao padrão (a categoria a API confere). */
export function lerFiltrosFinanceiro(params: ParametrosUrl, padrao: PeriodoFinanceiro = 30): FiltrosFinanceiro {
  const p = umValor(params.periodo);
  const periodo = PERIODOS_FINANCEIRO.find((x) => String(x.valor) === p)?.valor ?? padrao;
  const tipo = umValor(params.tipo);
  const status = umValor(params.status);
  const origem = umValor(params.origem);
  const categoria = umValor(params.categoria);
  return {
    periodo,
    tipo: tipo && TIPOS.includes(tipo) ? tipo : null,
    categoria: categoria && TEXTO_SEGURO.test(categoria) ? categoria : null,
    status: status && STATUS_FILTRO.includes(status) ? status : null,
    origem: origem && ORIGENS.includes(origem) ? origem : null,
  };
}

/** "?periodo=90&tipo=despesa" só com o que difere do padrão ("" se nada). */
export function queryFinanceiro(f: FiltrosFinanceiro, padrao: PeriodoFinanceiro = 30): string {
  const q = new URLSearchParams();
  if (f.periodo !== padrao) q.set("periodo", String(f.periodo));
  for (const k of ["tipo", "categoria", "status", "origem"] as const) if (f[k]) q.set(k, f[k] as string);
  const t = q.toString();
  return t ? `?${t}` : "";
}

/** Mesma query para a API, sempre com o período (a API usa 30 por padrão). */
export function queryApiFinanceiro(f: FiltrosFinanceiro): string {
  const q = new URLSearchParams({ periodo: String(f.periodo) });
  for (const k of ["tipo", "categoria", "status", "origem"] as const) if (f[k]) q.set(k, f[k] as string);
  return `?${q.toString()}`;
}

// ---------- Rótulos e links ----------

export const ROTULO_STATUS_LANCAMENTO: Record<StatusLancamento, string> = { previsto: "Previsto", pendente: "Pendente", pago: "Pago/recebido", cancelado: "Cancelado" };
export const ROTULO_RECEBIMENTO = { recebido: "Recebido", pendente: "A receber" } as const;

/** "Pago" numa despesa, "Recebido" numa receita. */
export function rotuloStatus(l: Pick<Lancamento, "status" | "tipo">): string {
  if (l.status === "pago") return l.tipo === "receita" ? "Recebido" : "Pago";
  return ROTULO_STATUS_LANCAMENTO[l.status] ?? l.status;
}

/** Valor com sinal: receita "+R$ 10,00", despesa "−R$ 10,00". */
export function valorComSinal(tipo: "receita" | "despesa", centavos: number): string {
  return `${tipo === "receita" ? "+" : "−"}${moeda(centavos)}`;
}

export const hrefLancamento = (id: number) => `/financeiro/${encodeURIComponent(String(id))}`;
export const hrefVenda = (id: number) => `/vendas/${encodeURIComponent(String(id))}`;
export const hrefFornecedor = (id: number) => `/compras/fornecedores/${encodeURIComponent(String(id))}`;
/** Nova venda já com animais marcados: "/vendas/nova?animais=BOI-001,BOI-002". */
export function hrefNovaVenda(codigos: string[] = []): string {
  return codigos.length ? `/vendas/nova?animais=${codigos.map(encodeURIComponent).join(",")}` : "/vendas/nova";
}

const RE_CODIGO = /^[A-Z]{3}-\d{3,6}$/;
/** ?animais=BOI-001,BOI-002 -> códigos válidos, sem repetir, no máximo 200. */
export function lerCodigosVenda(v: unknown): string[] {
  const t = Array.isArray(v) ? v.join(",") : typeof v === "string" ? v : "";
  return [...new Set(t.split(",").map((x) => x.trim().toUpperCase()).filter((x) => RE_CODIGO.test(x)))].slice(0, 200);
}

export function avisoFinanceiroSalvo(v: unknown): string | null {
  if (v === "criado") return "Lançamento registrado. Ele já entra no resumo do período e no Dashboard.";
  if (v === "editado") return "Alterações salvas.";
  if (v === "cancelado") return "Lançamento cancelado: saiu das contas, mas continua no histórico.";
  if (v === "venda") return "Venda registrada: a receita foi lançada uma vez só e os animais saíram do rebanho ativo (as fichas continuam).";
  if (v === "fornecedor") return "Fornecedor cadastrado.";
  return null;
}

/** Centavos -> texto do campo: 125000 -> "1250,00". */
export function centavosParaCampo(c: number | null): string {
  if (c === null) return "";
  return `${Math.floor(c / 100)},${String(c % 100).padStart(2, "0")}`;
}

// ---------- Lançamento manual ----------

export const CAMPOS_FORM_LANCAMENTO = [
  "tipo",
  "categoria",
  "descricao",
  "valor",
  "dataCompetencia",
  "status",
  "dataPagamento",
  "formaPagamento",
  "contraparte",
  "vinculo",
  "loteId",
  "animalCodigo",
  "observacao",
] as const;
export type Vinculo = "nenhum" | "lote" | "animal";
export type ValoresLancamento = {
  tipo: string;
  categoria: string;
  descricao: string;
  valor: string;
  dataCompetencia: string;
  status: string;
  dataPagamento: string;
  formaPagamento: string;
  contraparte: string;
  vinculo: Vinculo;
  loteId: string;
  animalCodigo: string;
  observacao: string;
};

export function valoresIniciaisLancamento(l: Lancamento | null, hoje: string, tipo: string | null = null): ValoresLancamento {
  return {
    tipo: l?.tipo ?? (tipo === "receita" ? "receita" : "despesa"),
    categoria: l?.categoria ?? "",
    descricao: l?.descricao ?? "",
    valor: l ? centavosParaCampo(l.valorCentavos) : "",
    dataCompetencia: l?.dataCompetencia ?? hoje,
    status: l?.status ?? "pago",
    dataPagamento: l?.dataPagamento ?? "",
    formaPagamento: l?.formaPagamento ?? "",
    contraparte: l?.contraparte ?? "",
    vinculo: l?.animalCodigo ? "animal" : l?.loteId ? "lote" : "nenhum",
    loteId: l?.loteId ? String(l.loteId) : "",
    animalCodigo: l?.animalCodigo ?? "",
    observacao: l?.observacao ?? "",
  };
}

/**
 * Corpo do POST/PUT /api/financeiro/lancamentos. No automático só vão status, pagamento e
 * observação (o resto a API não deixa mudar). Valor "1.250,00" -> 125000 centavos.
 */
export function corpoDoLancamento(v: ValoresLancamento, automatico = false): { corpo: Record<string, unknown>; erros: Record<string, string> } {
  const erros: Record<string, string> = Object.create(null);
  const pagamento = v.status === "pago" ? vazioNull(v.dataPagamento) : null;
  const base = { status: vazioNull(v.status), dataPagamento: pagamento, formaPagamento: vazioNull(v.formaPagamento), observacao: vazioNull(v.observacao) };
  if (automatico) return { corpo: base, erros };
  const c = centavosBR(v.valor);
  if (c && "erro" in c) erros.valor = c.erro;
  return {
    corpo: {
      tipo: vazioNull(v.tipo),
      categoria: vazioNull(v.categoria),
      descricao: vazioNull(v.descricao),
      valorCentavos: c && "centavos" in c ? c.centavos : null,
      dataCompetencia: vazioNull(v.dataCompetencia),
      contraparte: vazioNull(v.contraparte),
      loteId: v.vinculo === "lote" && RE_ID.test(v.loteId) ? Number(v.loteId) : null,
      animalCodigo: v.vinculo === "animal" ? vazioNull(v.animalCodigo.toUpperCase()) : null,
      ...base,
    },
    erros,
  };
}

/** Erros da API -> campos da tela (valorCentavos é o campo "valor"). */
export function camposDaApiFinanceiro(campos: Record<string, string>): Record<string, string> {
  const saida: Record<string, string> = Object.create(null);
  const nome: Record<string, string> = { valorCentavos: "valor", precoCentavos: "preco", despesasCentavos: "despesas" };
  for (const [k, msg] of Object.entries(campos)) saida[nome[k] ?? k] = msg;
  return saida;
}

// ---------- Venda ----------

export type ModoPreco = "total" | "cabeca" | "kg";
export const CAMPOS_FORM_VENDA = ["animais", "data", "comprador", "modoPreco", "preco", "pesos", "despesas", "despesasDescricao", "recebimento", "formaPagamento", "documento", "responsavel", "observacoes"] as const;
export type ValoresVenda = {
  animais: string[];
  pesos: Record<string, string>;
  data: string;
  comprador: string;
  modoPreco: ModoPreco;
  preco: string;
  despesas: string;
  despesasDescricao: string;
  recebimento: "recebido" | "pendente";
  formaPagamento: string;
  documento: string;
  responsavel: string;
  observacoes: string;
};

/** Peso "520,5" -> 520.5; vazio -> null; texto inválido vai como está (a API recusa). */
function pesoDoCampo(t: string | undefined): number | string | null {
  return numeroBR(t ?? "");
}

export function corpoDaVenda(v: ValoresVenda): { corpo: Record<string, unknown>; erros: Record<string, string> } {
  const erros: Record<string, string> = Object.create(null);
  const preco = centavosBR(v.preco);
  if (preco && "erro" in preco) erros.preco = preco.erro;
  const desp = v.despesas.trim() === "" ? null : centavosBR(v.despesas);
  if (desp && "erro" in desp) erros.despesas = desp.erro;
  const pesos: Record<string, unknown> = {};
  for (const c of v.animais) {
    const p = pesoDoCampo(v.pesos[c]);
    if (p !== null) pesos[c] = p;
  }
  return {
    corpo: {
      animais: v.animais,
      pesos,
      data: vazioNull(v.data),
      comprador: vazioNull(v.comprador),
      modoPreco: v.modoPreco,
      precoCentavos: preco && "centavos" in preco ? preco.centavos : null,
      despesasCentavos: desp && "centavos" in desp ? desp.centavos : 0,
      despesasDescricao: vazioNull(v.despesasDescricao),
      recebimento: v.recebimento,
      formaPagamento: vazioNull(v.formaPagamento),
      documento: vazioNull(v.documento),
      responsavel: vazioNull(v.responsavel),
      observacoes: vazioNull(v.observacoes),
    },
    erros,
  };
}

export type PreviaVenda = { totalCentavos: number; partes: number[]; pesoTotalKg: number; despesasCentavos: number; liquidoCentavos: number };

/**
 * Prévia da venda (mesma conta da API): total e por cabeça rateiam igual; por kg cada animal vale
 * preço × peso. null = falta dado; { erro } = a API vai recusar.
 */
export function previaVenda(v: ValoresVenda): PreviaVenda | { erro: string } | null {
  if (v.animais.length === 0) return null;
  const preco = centavosBR(v.preco);
  if (!preco) return null;
  if ("erro" in preco) return { erro: preco.erro };
  const desp = v.despesas.trim() === "" ? { centavos: 0 } : centavosBR(v.despesas);
  if (desp && "erro" in desp) return { erro: desp.erro };
  const despesas = desp && "centavos" in desp ? desp.centavos : 0;
  const decimos: number[] = [];
  for (const c of v.animais) {
    const p = pesoDoCampo(v.pesos[c]);
    if (typeof p === "string") return { erro: `Peso do ${c} inválido.` };
    if (p === null && v.modoPreco === "kg") return null;
    decimos.push(p === null ? 0 : Math.round(p * 10));
  }
  let partes: number[];
  if (v.modoPreco === "kg") partes = decimos.map((d) => multDiv(preco.centavos, d, 10));
  else {
    const total = v.modoPreco === "cabeca" ? preco.centavos * v.animais.length : preco.centavos;
    if (total < v.animais.length) return { erro: "O valor total precisa ter pelo menos 1 centavo por animal." };
    partes = ratear(total, v.animais.length);
  }
  const total = partes.reduce((t, x) => t + x, 0);
  return { totalCentavos: total, partes, pesoTotalKg: decimos.reduce((t, d) => t + d, 0) / 10, despesasCentavos: despesas, liquidoCentavos: total - despesas };
}

export function textoPreviaVenda(p: PreviaVenda, n: number): string {
  const animais = n === 1 ? "1 animal" : `${n} animais`;
  const desp = p.despesasCentavos > 0 ? ` − despesas ${moeda(p.despesasCentavos)} = líquido ${moeda(p.liquidoCentavos)}` : "";
  return `${animais}: receita de ${moeda(p.totalCentavos)}${desp}.`;
}

// ---------- Fornecedor ----------

export const CAMPOS_FORM_FORNECEDOR = ["nome", "categoria", "documento", "contato", "telefone", "email", "status", "observacoes"] as const;
export type ValoresFornecedor = Record<(typeof CAMPOS_FORM_FORNECEDOR)[number], string>;

export function valoresIniciaisFornecedor(f: Partial<Record<keyof ValoresFornecedor, string | null>> | null): ValoresFornecedor {
  return {
    nome: f?.nome ?? "",
    categoria: f?.categoria ?? "",
    documento: f?.documento ?? "",
    contato: f?.contato ?? "",
    telefone: f?.telefone ?? "",
    email: f?.email ?? "",
    status: f?.status ?? "ativo",
    observacoes: f?.observacoes ?? "",
  };
}

export function corpoDoFornecedor(v: ValoresFornecedor, modo: "criar" | "editar"): Record<string, unknown> {
  const corpo: Record<string, unknown> = {
    nome: vazioNull(v.nome),
    categoria: vazioNull(v.categoria),
    documento: vazioNull(v.documento),
    contato: vazioNull(v.contato),
    telefone: vazioNull(v.telefone),
    email: vazioNull(v.email),
    observacoes: vazioNull(v.observacoes),
  };
  if (modo === "editar") corpo.status = vazioNull(v.status);
  return corpo;
}

/** Barras de categoria: largura de 0 a 100 (a maior = 100). */
export function larguras(valores: number[]): number[] {
  const max = Math.max(0, ...valores);
  return valores.map((v) => (max > 0 ? Math.round((v / max) * 1000) / 10 : 0));
}
