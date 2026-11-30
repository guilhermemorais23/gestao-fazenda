// Parte 8: sanidade, reprodução, atividades, equipe, ponto, alertas e relatórios. Formulário -> JSON,
// rótulos e links. Funções puras (testadas no Node). A API confere tudo de novo.
import { centavosBR } from "./entradas.ts";
import { numeroBR } from "./animais.ts";
import type { ParametrosUrl } from "./filtros.ts";
import type { ColunaRelatorio, StatusAlerta } from "./tipos.ts";
import { data, moeda } from "./formato.ts";

const vazioNull = (v: string): string | null => (v.trim() === "" ? null : v.trim());
const umValor = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
const RE_ID = /^[1-9]\d{0,8}$/;
const RE_CODIGO = /^[A-Z]{3}-\d{3,6}$/;

export const hrefManejo = (id: number) => `/manejo/sanidade/${encodeURIComponent(String(id))}`;
export const hrefFuncionario = (id: number) => `/equipe/${encodeURIComponent(String(id))}`;
export const hrefRelatorio = (chave: string, periodo: string | null = null) => `/relatorios/${encodeURIComponent(chave)}${periodo ? `?periodo=${encodeURIComponent(periodo)}` : ""}`;
export const hrefCsv = (chave: string, periodo: string | null = null) => `/api/relatorios/${encodeURIComponent(chave)}.csv${periodo ? `?periodo=${encodeURIComponent(periodo)}` : ""}`;

/** "?animal=BOI-001" ou "?lote=2" vindo da ficha/lote: já escolhe o alvo do manejo. */
export function alvoDaUrl(p: ParametrosUrl): { animalCodigo: string; loteId: string } {
  const a = (umValor(p.animal) ?? "").toUpperCase();
  const l = umValor(p.lote) ?? "";
  return { animalCodigo: RE_CODIGO.test(a) ? a : "", loteId: RE_ID.test(l) ? l : "" };
}

export function hrefNovoManejo(alvo: { animal?: string; lote?: number } = {}): string {
  if (alvo.animal) return `/manejo/sanidade/novo?animal=${encodeURIComponent(alvo.animal)}`;
  if (alvo.lote) return `/manejo/sanidade/novo?lote=${encodeURIComponent(String(alvo.lote))}`;
  return "/manejo/sanidade/novo";
}

export function avisoManejoSalvo(v: unknown): string | null {
  if (v === "manejo") return "Manejo registrado. O custo entra no custo do animal/lote, sem lançar despesa nova.";
  if (v === "anulado") return "Manejo anulado: saiu do custo, mas continua no histórico.";
  if (v === "reproducao") return "Evento reprodutivo registrado.";
  if (v === "atividade") return "Atividade criada.";
  if (v === "funcionario") return "Funcionário cadastrado.";
  if (v === "editado") return "Alterações salvas.";
  return null;
}

// ---------- Sanidade ----------

export const CAMPOS_FORM_MANEJO = ["tipo", "data", "alvo", "animalCodigo", "loteId", "produto", "dose", "unidadeDose", "responsavel", "veterinario", "custo", "proximaData", "observacao"] as const;
export type ValoresManejo = {
  tipo: string;
  data: string;
  alvo: "animal" | "lote";
  animalCodigo: string;
  loteId: string;
  produto: string;
  dose: string;
  unidadeDose: string;
  responsavel: string;
  veterinario: string;
  custo: string;
  proximaData: string;
  observacao: string;
};

export function valoresIniciaisManejo(hoje: string, alvo: { animalCodigo: string; loteId: string }): ValoresManejo {
  return {
    tipo: "vacinacao",
    data: hoje,
    alvo: alvo.loteId && !alvo.animalCodigo ? "lote" : "animal",
    animalCodigo: alvo.animalCodigo,
    loteId: alvo.loteId,
    produto: "",
    dose: "",
    unidadeDose: "",
    responsavel: "",
    veterinario: "",
    custo: "",
    proximaData: "",
    observacao: "",
  };
}

export function corpoDoManejo(v: ValoresManejo): { corpo: Record<string, unknown>; erros: Record<string, string> } {
  const erros: Record<string, string> = Object.create(null);
  const custo = v.custo.trim() === "" ? null : centavosBR(v.custo);
  if (custo && "erro" in custo) erros.custo = custo.erro;
  const dose = numeroBR(v.dose);
  if (typeof dose === "string") erros.dose = "Dose inválida: use números, ex.: 2,5.";
  return {
    corpo: {
      tipo: v.tipo,
      data: vazioNull(v.data),
      animalCodigo: v.alvo === "animal" ? vazioNull(v.animalCodigo.toUpperCase()) : null,
      loteId: v.alvo === "lote" && RE_ID.test(v.loteId) ? Number(v.loteId) : null,
      produto: vazioNull(v.produto),
      dose: typeof dose === "number" ? dose : null,
      unidadeDose: vazioNull(v.unidadeDose),
      responsavel: vazioNull(v.responsavel),
      veterinario: vazioNull(v.veterinario),
      custoCentavos: custo && "centavos" in custo ? custo.centavos : 0,
      proximaData: vazioNull(v.proximaData),
      observacao: vazioNull(v.observacao),
    },
    erros,
  };
}

/** Erros da API -> campos da tela. */
export function camposDaApiManejo(campos: Record<string, string>): Record<string, string> {
  const nome: Record<string, string> = { custoCentavos: "custo", femeaCodigo: "femea", machoCodigo: "macho", filhoteCodigo: "filhote" };
  const saida: Record<string, string> = Object.create(null);
  for (const [k, msg] of Object.entries(campos)) saida[nome[k] ?? k] = msg;
  return saida;
}

// ---------- Reprodução ----------

export const CAMPOS_FORM_REPRODUCAO = ["femea", "tipo", "data", "macho", "resultado", "previsaoParto", "filhote", "responsavel", "observacao"] as const;
export type ValoresReproducao = Record<(typeof CAMPOS_FORM_REPRODUCAO)[number], string>;

export function valoresIniciaisReproducao(hoje: string, femea = ""): ValoresReproducao {
  return { femea, tipo: "cobertura", data: hoje, macho: "", resultado: "", previsaoParto: "", filhote: "", responsavel: "", observacao: "" };
}

export function corpoDaReproducao(v: ValoresReproducao): Record<string, unknown> {
  const temMacho = v.tipo === "cobertura" || v.tipo === "inseminacao";
  return {
    femeaCodigo: vazioNull(v.femea.toUpperCase()),
    machoCodigo: temMacho ? vazioNull(v.macho.toUpperCase()) : null,
    tipo: v.tipo,
    data: vazioNull(v.data),
    resultado: vazioNull(v.resultado),
    previsaoParto: vazioNull(v.previsaoParto),
    filhoteCodigo: v.tipo === "parto" ? vazioNull(v.filhote.toUpperCase()) : null,
    responsavel: vazioNull(v.responsavel),
    observacao: vazioNull(v.observacao),
  };
}

// ---------- Atividades ----------

export const CAMPOS_FORM_ATIVIDADE = ["titulo", "tipo", "data", "hora", "responsavelId", "loteId", "localId", "animalCodigo", "descricao"] as const;
export type ValoresAtividade = Record<(typeof CAMPOS_FORM_ATIVIDADE)[number], string>;

export function valoresIniciaisAtividade(hoje: string): ValoresAtividade {
  return { titulo: "", tipo: "alimentacao", data: hoje, hora: "", responsavelId: "", loteId: "", localId: "", animalCodigo: "", descricao: "" };
}

export function corpoDaAtividade(v: ValoresAtividade): Record<string, unknown> {
  const id = (t: string) => (RE_ID.test(t) ? Number(t) : null);
  return {
    titulo: vazioNull(v.titulo),
    tipo: v.tipo,
    data: vazioNull(v.data),
    hora: vazioNull(v.hora),
    responsavelId: id(v.responsavelId),
    loteId: id(v.loteId),
    localId: id(v.localId),
    animalCodigo: vazioNull(v.animalCodigo.toUpperCase()),
    descricao: vazioNull(v.descricao),
  };
}

export function lerStatusAtividade(v: unknown): "pendente" | "concluida" | null {
  const t = umValor(v as string | string[] | undefined);
  return t === "pendente" || t === "concluida" ? t : null;
}

// ---------- Equipe e ponto ----------

export const CAMPOS_FORM_FUNCIONARIO = ["nome", "funcao", "telefone", "email", "perfil", "admissao", "status", "observacoes"] as const;
export type ValoresFuncionario = Record<(typeof CAMPOS_FORM_FUNCIONARIO)[number], string>;

export function valoresIniciaisFuncionario(f: Partial<Record<keyof ValoresFuncionario, string | null>> | null): ValoresFuncionario {
  return {
    nome: f?.nome ?? "",
    funcao: f?.funcao ?? "",
    telefone: f?.telefone ?? "",
    email: f?.email ?? "",
    perfil: f?.perfil ?? "nenhum",
    admissao: f?.admissao ?? "",
    status: f?.status ?? "ativo",
    observacoes: f?.observacoes ?? "",
  };
}

export function corpoDoFuncionario(v: ValoresFuncionario, modo: "criar" | "editar"): Record<string, unknown> {
  const c: Record<string, unknown> = {
    nome: vazioNull(v.nome),
    funcao: vazioNull(v.funcao),
    telefone: vazioNull(v.telefone),
    email: vazioNull(v.email),
    perfil: v.perfil,
    admissao: vazioNull(v.admissao),
    observacoes: vazioNull(v.observacoes),
  };
  if (modo === "editar") c.status = v.status;
  return c;
}

/** 570 -> "9h30"; 0 -> "0h"; null -> "em aberto". */
export function horas(minutos: number | null): string {
  if (minutos === null) return "em aberto";
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

// ---------- Alertas ----------

export const ROTULO_STATUS_ALERTA: Record<StatusAlerta, string> = { novo: "Novo", visto: "Visto", resolvido: "Resolvido" };

/** Próximas ações do alerta: novo -> visto/resolvido; visto -> resolvido; resolvido -> reabrir. Estoque só "visto". */
export function acoesDoAlerta(a: { status: StatusAlerta; automatico: boolean }): { status: StatusAlerta; rotulo: string }[] {
  if (a.automatico) return a.status === "novo" ? [{ status: "visto", rotulo: "Marcar como visto" }] : [];
  if (a.status === "novo") return [{ status: "visto", rotulo: "Marcar como visto" }, { status: "resolvido", rotulo: "Resolver" }];
  if (a.status === "visto") return [{ status: "resolvido", rotulo: "Resolver" }];
  return [{ status: "novo", rotulo: "Reabrir" }];
}

export function lerFiltrosAlertas(p: ParametrosUrl, tipos: readonly string[]): { status: string; tipo: string | null } {
  const s = umValor(p.status);
  const t = umValor(p.tipo);
  return {
    status: s === "todos" || s === "novo" || s === "visto" || s === "resolvido" ? s : "abertos",
    tipo: t && tipos.includes(t) ? t : null,
  };
}

// ---------- Relatórios ----------

export const PERIODOS_RELATORIO = [
  { valor: "30", rotulo: "30 dias" },
  { valor: "90", rotulo: "90 dias" },
  { valor: "365", rotulo: "12 meses" },
  { valor: "todos", rotulo: "Tudo" },
];

export function lerPeriodoRelatorio(v: unknown): string {
  const t = umValor(v as string | string[] | undefined);
  return PERIODOS_RELATORIO.some((p) => p.valor === t) ? (t as string) : "90";
}

/** Célula do relatório na tela. */
export function celulaRelatorio(valor: string | number | null | undefined, tipo: ColunaRelatorio["tipo"]): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (tipo === "moeda") return moeda(Number(valor));
  if (tipo === "numero") return Number(valor).toLocaleString("pt-BR");
  if (tipo === "data") return data(String(valor));
  return String(valor);
}
