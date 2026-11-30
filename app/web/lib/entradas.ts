// Entrada de animal (Parte 5): formulário -> JSON, valor em centavos e prévia do rateio.
// Funções puras. A API confere tudo e grava tudo ou nada; o rateio aqui é o mesmo da API
// (app/api/src/regras.mjs, ratear) só para mostrar a conta antes de salvar.
import { moeda } from "./formato.ts";
import { numeroBR } from "./animais.ts";
import type { CategoriaOpcao, Sexo } from "./tipos.ts";

/** Mesmos limites da API (LIMITES_ENTRADA). */
export const LIMITE_LINHAS = 200;
export const VALOR_MAX_CENTAVOS = 100_000_000_000;
export const LIMITES_TEXTO_ENTRADA = { fornecedor: 100, responsavel: 60, documento: 40, observacoes: 500, raca: 40, nome: 60, brinco: 30 } as const;

export type TipoEntrada = "compra" | "nascimento" | "transferencia";
/** D1: o preço da compra é o total ou o valor por cabeça; o sistema faz a outra conta. */
export type ModoValor = "total" | "cabeca";

const MSG_VALOR = "Valor inválido: use números, por exemplo 3.200,00.";

/**
 * Texto de dinheiro -> centavos inteiros, sem ponto flutuante: "1.234,56" -> 123456,
 * "3200" -> 320000, "3.200" -> 320000, "1234.56" -> 123456. Vazio -> null.
 */
export function centavosBR(entrada: string): { centavos: number } | { erro: string } | null {
  const t = entrada.replace(/^\s*R\$\s*/i, "").trim();
  if (t === "") return null;
  if (t.length > 20) return { erro: MSG_VALOR };
  let inteiro: string;
  let fracao = "";
  let m: RegExpExecArray | null;
  if ((m = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d+))?$/.exec(t))) {
    inteiro = m[1].replace(/\./g, "");
    fracao = m[2] ?? "";
  } else if ((m = /^(\d+)(?:[,.](\d+))?$/.exec(t))) {
    inteiro = m[1];
    fracao = m[2] ?? "";
  } else {
    return { erro: MSG_VALOR };
  }
  if (fracao.length > 2) return { erro: "Use no máximo 2 casas depois da vírgula (centavos)." };
  if (inteiro.length > 13) return { erro: "Valor acima do limite aceito (R$ 1 bilhão no total)." };
  const centavos = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  if (centavos <= 0) return { erro: "O valor precisa ser maior que R$ 0,00." };
  if (centavos > VALOR_MAX_CENTAVOS) return { erro: "Valor acima do limite aceito (R$ 1 bilhão no total)." };
  return { centavos };
}

/** Rateio exato (igual à API): a soma é o total e os primeiros (total % n) ganham 1 centavo a mais. */
export function ratear(totalCentavos: number, n: number): number[] {
  if (!Number.isSafeInteger(totalCentavos) || totalCentavos < 0 || !Number.isInteger(n) || n < 1) {
    throw new Error(`ratear: total ${totalCentavos} ou quantidade ${n} inválidos`);
  }
  const base = Math.floor(totalCentavos / n);
  const resto = totalCentavos - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < resto ? 1 : 0));
}

export type Previa = { totalCentavos: number; quantidade: number; grupos: { valorCentavos: number; animais: number }[] };

/** Prévia do rateio para a tela. null = ainda sem animais; { erro } = a API vai recusar. */
export function previaRateio(modo: ModoValor, centavos: number, n: number): Previa | { erro: string } | null {
  if (n < 1) return null;
  const total = modo === "total" ? centavos : centavos * n;
  if (total > VALOR_MAX_CENTAVOS) return { erro: "Valor acima do limite aceito (R$ 1 bilhão no total)." };
  if (total < n) return { erro: "O valor total precisa ter pelo menos 1 centavo por animal." };
  const partes = ratear(total, n);
  const grupos: Previa["grupos"] = [];
  for (const p of partes) {
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.valorCentavos === p) ultimo.animais++;
    else grupos.push({ valorCentavos: p, animais: 1 });
  }
  return { totalCentavos: total, quantidade: n, grupos };
}

const animais = (n: number) => (n === 1 ? "1 animal" : `${n} animais`);

export function textoPrevia(p: Previa): string {
  if (p.quantidade === 1) return `1 animal: ${moeda(p.totalCentavos)}.`;
  if (p.grupos.length === 1) return `${animais(p.quantidade)} × ${moeda(p.grupos[0].valorCentavos)} = ${moeda(p.totalCentavos)}.`;
  const [a, b] = p.grupos;
  return `Total ${moeda(p.totalCentavos)} para ${animais(p.quantidade)}: ${a.animais} com ${moeda(a.valorCentavos)} e ${b.animais} com ${moeda(
    b.valorCentavos,
  )} (o centavo que sobra vai para os primeiros).`;
}

// ---------- Formulário ----------

/** Uma linha de animal na tela. `chave` só serve ao React (não vai para a API). */
export type LinhaEntrada = { chave: number; sexo: string; categoria: string; brinco: string; nome: string; peso: string; nascimento: string };

/** Linha nova; com modelo, repete sexo e categoria (grupo costuma ser parecido). */
export function novaLinha(chave: number, modelo?: LinhaEntrada): LinhaEntrada {
  return { chave, sexo: modelo?.sexo ?? "", categoria: modelo?.categoria ?? "", brinco: "", nome: "", peso: "", nascimento: "" };
}

export type ValoresEntrada = {
  tipo: string;
  data: string;
  especie: string;
  raca: string;
  loteId: string;
  localId: string;
  fornecedor: string;
  responsavel: string;
  documento: string;
  observacoes: string;
  modoValor: ModoValor;
  valor: string;
};

/** Campos na ordem da tela (ordem do resumo de erros e do foco). */
export const CAMPOS_FORM_ENTRADA = [
  "tipo",
  "data",
  "especie",
  "raca",
  "loteId",
  "localId",
  "fornecedor",
  "responsavel",
  "documento",
  "valor",
  "observacoes",
  "animais",
] as const;

const RE_ID = /^[1-9]\d{0,8}$/;
const vazioNull = (v: string): string | null => (v.trim() === "" ? null : v.trim());
const idOuNull = (v: string): number | string | null => (v === "" ? null : RE_ID.test(v) ? Number(v) : v);

/**
 * Corpo do POST /api/entradas. Valor só na compra (total OU por cabeça, em centavos).
 * Valor que não é número vira erro local em "valor" (a tela mostra sem enviar).
 */
export function corpoDaEntrada(v: ValoresEntrada, linhas: readonly LinhaEntrada[]): { corpo: Record<string, unknown>; erros: Record<string, string> } {
  const erros: Record<string, string> = Object.create(null);
  const nascido = v.tipo === "nascimento";
  const corpo: Record<string, unknown> = {
    tipo: vazioNull(v.tipo),
    data: vazioNull(v.data),
    especie: vazioNull(v.especie),
    raca: vazioNull(v.raca),
    loteId: idOuNull(v.loteId),
    localId: idOuNull(v.localId),
    fornecedor: vazioNull(v.fornecedor),
    responsavel: vazioNull(v.responsavel),
    documento: vazioNull(v.documento),
    observacoes: vazioNull(v.observacoes),
  };
  if (v.tipo === "compra") {
    const lido = centavosBR(v.valor);
    if (lido && "erro" in lido) erros.valor = lido.erro;
    corpo[v.modoValor === "total" ? "valorTotalCentavos" : "valorCabecaCentavos"] = lido && "centavos" in lido ? lido.centavos : null;
  }
  corpo.animais = linhas.map((l) => ({
    sexo: vazioNull(l.sexo),
    categoria: vazioNull(l.categoria),
    brinco: vazioNull(l.brinco),
    nome: vazioNull(l.nome),
    pesoKg: numeroBR(l.peso),
    // Nascido na fazenda: a API usa a data da entrada.
    nascimento: nascido ? null : vazioNull(l.nascimento),
  }));
  return { corpo, erros };
}

/** Erros da API -> campos da tela: valor total e valor por cabeça são o mesmo campo "valor". */
export function camposDaApi(campos: Record<string, string>): Record<string, string> {
  const saida: Record<string, string> = Object.create(null);
  for (const [k, msg] of Object.entries(campos)) {
    saida[k === "valorTotalCentavos" || k === "valorCabecaCentavos" ? "valor" : k] = msg;
  }
  return saida;
}

export function categoriasDoSexo(categorias: readonly CategoriaOpcao[], sexo: Sexo | ""): CategoriaOpcao[] {
  return sexo ? categorias.filter((c) => c.sexo === null || c.sexo === sexo) : [...categorias];
}

export function hrefEntrada(id: number): string {
  return `/entradas/${encodeURIComponent(String(id))}`;
}

/** Aviso do resumo depois de salvar (?salvo=criada). */
export function avisoEntradaSalva(v: unknown): string | null {
  return v === "criada" ? "Entrada registrada." : null;
}

export function textoAnimaisCriados(codigos: readonly string[]): string {
  if (codigos.length === 1) return `1 animal criado: ${codigos[0]}.`;
  return `${codigos.length} animais criados: ${codigos[0]} a ${codigos.at(-1)}.`;
}
