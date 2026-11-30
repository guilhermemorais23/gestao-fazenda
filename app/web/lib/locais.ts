// Locais (Parte 4): ocupação, formulário -> JSON e rótulos. Funções puras.
import { numero } from "./formato.ts";
import { numeroBR, rotuloDe } from "./animais.ts";
import type { LocalDaLista } from "./tipos.ts";

/** Mesmos limites da API (LIMITES_LOCAL em app/api/src/regras.mjs). */
export const LIMITES_LOCAL = { nome: 60, observacoes: 500 } as const;

/** "32/30" (capacidade definida) ou "14" (sem capacidade). */
export function ocupacao(animais: number, capacidade: number | null): string {
  return capacidade === null ? numero(animais) : `${numero(animais)}/${numero(capacidade)}`;
}

/** A mesma ocupação por extenso, para o leitor de tela. */
export function ocupacaoLonga(animais: number, capacidade: number | null): string {
  const qtd = animais === 0 ? "Nenhum animal" : animais === 1 ? "1 animal" : `${numero(animais)} animais`;
  return `${qtd}, ${capacidade === null ? "sem capacidade definida" : `capacidade ${numero(capacidade)}`}`;
}

export const CAMPOS_FORM_LOCAL = ["nome", "tipo", "capacidade", "areaHa", "status", "observacoes"] as const;
export type CampoLocal = (typeof CAMPOS_FORM_LOCAL)[number];
export type ValoresLocal = Record<CampoLocal, string>;

export type LocalParaForm = Pick<LocalDaLista, "id" | "nome" | "tipo" | "capacidade" | "areaHa" | "status" | "observacoes">;

const texto = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));
const vazioNull = (v: string): string | null => (v.trim() === "" ? null : v.trim());

/** Inteiro de animais: "" -> null, "1.500" -> 1500; o que não for inteiro vai como texto (a API recusa). */
export function inteiroBR(v: string): number | string | null {
  const n = numeroBR(v);
  if (typeof n === "number" && !Number.isInteger(n)) return v.trim();
  return n;
}

export function valoresIniciaisLocal(l: LocalParaForm | null): ValoresLocal {
  return {
    nome: texto(l?.nome),
    tipo: texto(l?.tipo),
    capacidade: texto(l?.capacidade),
    areaHa: l?.areaHa === null || l?.areaHa === undefined ? "" : String(l.areaHa).replace(".", ","),
    status: l?.status ?? "ativo",
    observacoes: texto(l?.observacoes),
  };
}

/** Corpo do POST (sem status: nasce ativo) ou do PUT /api/locais/:id. */
export function corpoDoLocal(v: ValoresLocal, modo: "criar" | "editar"): Record<string, unknown> {
  const corpo: Record<string, unknown> = {
    nome: vazioNull(v.nome),
    tipo: vazioNull(v.tipo),
    capacidade: inteiroBR(v.capacidade),
    areaHa: numeroBR(v.areaHa),
    observacoes: vazioNull(v.observacoes),
  };
  if (modo === "editar") corpo.status = vazioNull(v.status);
  return corpo;
}

/** Mensagem que a lista de locais mostra depois de salvar (?salvo=criado|editado). */
export function avisoLocalSalvo(v: unknown): string | null {
  if (v === "criado") return "Local cadastrado.";
  if (v === "editado") return "Alterações salvas.";
  return null;
}

// ---------- Rótulos (os mesmos de app/api/src/regras.mjs) ----------

export const ROTULO_TIPO_LOCAL: Record<string, string> = {
  pasto: "Pasto",
  piquete: "Piquete",
  curral: "Curral",
  confinamento: "Confinamento",
  baia: "Baia",
  deposito: "Galpão/depósito",
};
export const ROTULO_STATUS_LOCAL: Record<string, string> = { ativo: "Ativo", inativo: "Inativo" };

export const rotuloTipoLocal = (v: string) => rotuloDe(ROTULO_TIPO_LOCAL, v, v);
export const rotuloStatusLocal = (v: string) => rotuloDe(ROTULO_STATUS_LOCAL, v, v);

/** Valor do "antes"/"depois" da auditoria do local em texto legível. */
export function valorAuditoriaLocal(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (campo === "capacidade" && typeof valor === "number") return `${numero(valor)} ${valor === 1 ? "animal" : "animais"}`;
  if (campo === "areaHa" && typeof valor === "number") return `${String(valor).replace(".", ",")} ha`;
  const t = String(valor);
  if (campo === "tipo") return rotuloTipoLocal(t);
  if (campo === "status") return rotuloStatusLocal(t);
  return t;
}
