// Lotes (Parte 4): formulário -> JSON, textos e rótulos. Funções puras.
// A regra de verdade (o que é válido) fica na API: o formulário manda o que a pessoa
// escolheu e a API recusa com a mensagem por campo.
import { data, kg } from "./formato.ts";
import { rotuloDe } from "./animais.ts";
import type { Especie, LoteDaLista } from "./tipos.ts";

/** Mesmos limites da API (LIMITES_LOTE em app/api/src/regras.mjs). */
export const LIMITES_LOTE = { nome: 60, responsavel: 60, observacoes: 500 } as const;

const RE_ID = /^[1-9]\d{0,8}$/;

/** Id de lote ou local vindo da URL: "3" -> 3; qualquer outra coisa -> null. */
export function idValido(v: string): number | null {
  return RE_ID.test(v) ? Number(v) : null;
}

/** Campos do formulário, na ordem da tela (ordem do resumo de erros e do foco). */
export const CAMPOS_FORM_LOTE = [
  "nome",
  "especie",
  "objetivo",
  "dataFormacao",
  "localId",
  "dataMudancaLocal",
  "responsavel",
  "status",
  "observacoes",
] as const;
export type CampoLote = (typeof CAMPOS_FORM_LOTE)[number];
export type ValoresLote = Record<CampoLote, string>;

/** O que a edição precisa do lote (da API). */
export type LoteParaForm = Pick<LoteDaLista, "id" | "nome" | "especie" | "objetivo" | "dataFormacao" | "localId" | "responsavel" | "observacoes" | "status">;

const texto = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));
const vazioNull = (v: string): string | null => (v.trim() === "" ? null : v.trim());
/** Id de select: "" -> null, "3" -> 3; outra coisa vai como está (a API recusa). */
const idOuNull = (v: string): number | string | null => (v === "" ? null : RE_ID.test(v) ? Number(v) : v);

export function valoresIniciaisLote(l: LoteParaForm | null, hoje: string): ValoresLote {
  return {
    nome: texto(l?.nome),
    especie: texto(l?.especie),
    objetivo: texto(l?.objetivo),
    dataFormacao: l ? texto(l.dataFormacao) : hoje,
    localId: texto(l?.localId),
    // Só vai para a API quando o local muda; começa em hoje (o padrão da API).
    dataMudancaLocal: l ? hoje : "",
    responsavel: texto(l?.responsavel),
    status: l?.status ?? "ativo",
    observacoes: texto(l?.observacoes),
  };
}

/** Corpo do POST /api/lotes. Sem status: o lote nasce ativo. */
export function corpoDoLoteNovo(v: ValoresLote): Record<string, unknown> {
  return {
    nome: vazioNull(v.nome),
    especie: vazioNull(v.especie),
    objetivo: vazioNull(v.objetivo),
    dataFormacao: vazioNull(v.dataFormacao),
    localId: idOuNull(v.localId),
    responsavel: vazioNull(v.responsavel),
    observacoes: vazioNull(v.observacoes),
  };
}

export function mudaLocal(v: ValoresLote, original: Pick<LoteParaForm, "localId">): boolean {
  return v.localId !== texto(original.localId);
}

/**
 * Corpo do PUT /api/lotes/:id. A espécie nunca vai (não muda). A data da mudança de local só
 * vai quando o local muda (D2: os animais vão junto, nessa data); vazia = a API usa hoje.
 */
export function corpoDaEdicaoLote(v: ValoresLote, original: Pick<LoteParaForm, "localId">): Record<string, unknown> {
  const corpo: Record<string, unknown> = {
    nome: vazioNull(v.nome),
    objetivo: vazioNull(v.objetivo),
    dataFormacao: vazioNull(v.dataFormacao),
    localId: idOuNull(v.localId),
    responsavel: vazioNull(v.responsavel),
    observacoes: vazioNull(v.observacoes),
    status: vazioNull(v.status),
  };
  if (mudaLocal(v, original)) corpo.dataMudancaLocal = vazioNull(v.dataMudancaLocal);
  return corpo;
}

/** D2: aviso no formulário quando o local muda e o lote tem animais. */
export function avisoMudancaLocal(animais: number): string | null {
  if (animais <= 0) return null;
  if (animais === 1) return "O animal do lote será movido junto.";
  return `Os ${animais} animais do lote serão movidos junto.`;
}

/** Quantidade que veio na URL depois de salvar (?movidos=12); o resto é ignorado. */
export function lerMovidos(v: unknown): number | null {
  return typeof v === "string" && RE_ID.test(v) ? Number(v) : null;
}

const animaisTexto = (n: number) => (n === 1 ? "1 animal" : `${n} animais`);

/** Mensagem que o detalhe do lote mostra depois de salvar ou transferir. */
export function avisoLoteSalvo(salvo: unknown, n: number | null): string | null {
  if (salvo === "criado") return "Lote cadastrado.";
  if (salvo === "editado") {
    if (!n) return "Alterações salvas.";
    return `Alterações salvas. ${animaisTexto(n)} ${n === 1 ? "mudou" : "mudaram"} de local junto com o lote.`;
  }
  if (salvo === "transferido" && n) return `${animaisTexto(n)} ${n === 1 ? "transferido" : "transferidos"}.`;
  return null;
}

export function pesoMedioTexto(pesoKg: number | null, pesados: number): string {
  if (pesoKg === null || pesados === 0) return "Sem pesagem";
  return kg(pesoKg);
}

// ---------- Rótulos (os mesmos de app/api/src/regras.mjs) ----------

export const ROTULO_OBJETIVO: Record<string, string> = {
  cria: "Cria",
  recria: "Recria",
  engorda: "Engorda",
  confinamento: "Confinamento",
  reproducao: "Reprodução",
  outro: "Outro",
};
export const ROTULO_STATUS_LOTE: Record<string, string> = { ativo: "Ativo", encerrado: "Encerrado" };
export const ROTULO_ESPECIE_LOTE: Record<Especie, string> = { bovino: "Bovinos", ovino: "Ovinos", equino: "Equinos" };

export const rotuloObjetivo = (v: string) => rotuloDe(ROTULO_OBJETIVO, v, v);
export const rotuloStatusLote = (v: string) => rotuloDe(ROTULO_STATUS_LOTE, v, v);

/** "/lotes/3" (id sempre codificado). */
export const hrefLote = (id: number) => `/lotes/${encodeURIComponent(String(id))}`;

const ROTULO_ESPECIE_UM: Record<string, string> = { bovino: "Bovino", ovino: "Ovino", equino: "Equino" };

/** Valor do "antes"/"depois" da auditoria do lote em texto legível. locais = { id: nome }. */
export function valorAuditoriaLote(campo: string, valor: unknown, locais: Readonly<Record<number, string>>): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (campo === "localId" && typeof valor === "number") return rotuloDe(locais, valor, `Local ${valor}`);
  const t = String(valor);
  if (campo === "objetivo") return rotuloObjetivo(t);
  if (campo === "status") return rotuloStatusLote(t);
  if (campo === "especie") return rotuloDe(ROTULO_ESPECIE_UM, t, t);
  if (campo === "dataFormacao") return data(t);
  return t;
}
