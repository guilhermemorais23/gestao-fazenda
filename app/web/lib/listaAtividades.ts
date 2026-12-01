// Manejo › Atividades no visual novo: filtros da URL, cards do resumo, status, prazo e ações de
// cada atividade. Funções puras (testadas no Node). A API manda a lista inteira de tarefas (é
// curta) e a tela filtra e pagina aqui; nada de R$ (o Campo também usa a tela).
import { diasNoMes, diferencaDias, hrefDia, rotuloQuando, somarDias } from "./agenda.ts";
import type { AcaoEvento, IconeEvento } from "./agenda.ts";
import type { ParametrosUrl } from "./filtros.ts";
import type { Perfil, Tarefa } from "./tipos.ts";

export const BASE_ATIVIDADES = "/manejo/atividades";
export const LIMITE_BUSCA_ATIVIDADES = 80;
export const POR_PAGINA_ATIVIDADES = 10;

export type StatusFiltroAtividade = "" | "pendente" | "atrasada" | "concluida";
export type PeriodoAtividades = "" | "hoje" | "proximos7" | "ultimos7" | "ultimos30" | "mes";
export type FiltrosAtividades = {
  status: StatusFiltroAtividade;
  /** "" = todos; "sem" = sem responsável; senão o id do funcionário. */
  resp: string;
  /** "" = todos; "lote-3" ou "local-2". */
  onde: string;
  periodo: PeriodoAtividades;
  q: string;
};

export const FILTROS_VAZIOS: FiltrosAtividades = { status: "", resp: "", onde: "", periodo: "", q: "" };

export const OPCOES_STATUS: { valor: StatusFiltroAtividade; rotulo: string }[] = [
  { valor: "", rotulo: "Todas" },
  { valor: "pendente", rotulo: "Pendentes" },
  { valor: "atrasada", rotulo: "Atrasadas" },
  { valor: "concluida", rotulo: "Concluídas" },
];

export const OPCOES_PERIODO: { valor: PeriodoAtividades; rotulo: string }[] = [
  { valor: "", rotulo: "Todo o período" },
  { valor: "hoje", rotulo: "Hoje" },
  { valor: "proximos7", rotulo: "Próximos 7 dias" },
  { valor: "ultimos7", rotulo: "Últimos 7 dias" },
  { valor: "ultimos30", rotulo: "Últimos 30 dias" },
  { valor: "mes", rotulo: "Este mês" },
];

const umValor = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? "") : (v ?? ""));

/** Lê os filtros da URL; valor fora do formato vira "todos" (a URL é do usuário, não confiável). */
export function lerFiltrosAtividades(p: ParametrosUrl): FiltrosAtividades {
  const status = umValor(p.status);
  const resp = umValor(p.resp);
  const onde = umValor(p.onde);
  const periodo = umValor(p.periodo);
  return {
    status: OPCOES_STATUS.some((o) => o.valor === status) ? (status as StatusFiltroAtividade) : "",
    resp: resp === "sem" || /^[1-9]\d{0,8}$/.test(resp) ? resp : "",
    onde: /^(lote|local)-[1-9]\d{0,8}$/.test(onde) ? onde : "",
    periodo: OPCOES_PERIODO.some((o) => o.valor === periodo) ? (periodo as PeriodoAtividades) : "",
    q: umValor(p.q).trim().slice(0, LIMITE_BUSCA_ATIVIDADES),
  };
}

/** Endereço da lista com estes filtros (vazios ficam fora da URL; a página volta para a 1ª). */
export function hrefAtividades(f: FiltrosAtividades): string {
  const q = new URLSearchParams();
  for (const k of ["status", "resp", "onde", "periodo", "q"] as const) if (f[k]) q.set(k, f[k]);
  const t = q.toString();
  return t ? `${BASE_ATIVIDADES}?${t}` : BASE_ATIVIDADES;
}

export const temFiltro = (f: FiltrosAtividades) => Object.values(f).some((v) => v !== "");

/** Intervalo de datas do período (inclusivo); null = sem corte. */
export function intervaloPeriodo(periodo: PeriodoAtividades, hoje: string): { inicio: string; fim: string } | null {
  if (periodo === "hoje") return { inicio: hoje, fim: hoje };
  if (periodo === "proximos7") return { inicio: hoje, fim: somarDias(hoje, 7) };
  if (periodo === "ultimos7") return { inicio: somarDias(hoje, -7), fim: hoje };
  if (periodo === "ultimos30") return { inicio: somarDias(hoje, -30), fim: hoje };
  if (periodo === "mes") {
    const mes = hoje.slice(0, 7);
    return { inicio: `${mes}-01`, fim: `${mes}-${String(diasNoMes(mes)).padStart(2, "0")}` };
  }
  return null;
}

export type StatusAtividade = "pendente" | "atrasada" | "concluida";
export const ROTULO_STATUS_ATIVIDADE: Record<StatusAtividade, string> = { pendente: "Pendente", atrasada: "Atrasada", concluida: "Concluída" };

export const statusDaAtividade = (t: Tarefa): StatusAtividade => (t.status === "concluida" ? "concluida" : t.atrasada ? "atrasada" : "pendente");

/** Sem acento e em minúsculas, para a busca. */
const normal = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function casaBusca(t: Tarefa, q: string): boolean {
  if (!q) return true;
  const texto = [t.titulo, t.tipoRotulo, t.descricao, t.responsavelNome, t.loteNome, t.localNome, t.animalCodigo].filter(Boolean).join(" ");
  return normal(texto).includes(normal(q));
}

/** Aplica os filtros. `comStatus: false` ignora o status (os cards contam pendentes e concluídas juntos). */
export function filtrarAtividades(lista: readonly Tarefa[], f: FiltrosAtividades, hoje: string, comStatus = true): Tarefa[] {
  const intervalo = intervaloPeriodo(f.periodo, hoje);
  return lista.filter((t) => {
    if (comStatus && f.status) {
      const s = statusDaAtividade(t);
      if (f.status === "pendente" ? s === "concluida" : s !== f.status) return false;
    }
    if (f.resp === "sem" ? t.responsavelId !== null : f.resp && String(t.responsavelId) !== f.resp) return false;
    if (f.onde) {
      const [tipo, id] = f.onde.split("-");
      if (String(tipo === "lote" ? t.loteId : t.localId) !== id) return false;
    }
    if (intervalo && (t.data < intervalo.inicio || t.data > intervalo.fim)) return false;
    return casaBusca(t, f.q);
  });
}

export type ResumoAtividades = { pendentes: number; paraHoje: number; atrasadas: number; concluidas: number; responsaveis: number };

/** Números dos cards, sobre a lista já filtrada (sem o filtro de status). */
export function resumoAtividades(lista: readonly Tarefa[], hoje: string): ResumoAtividades {
  const pendentes = lista.filter((t) => t.status === "pendente");
  return {
    pendentes: pendentes.length,
    paraHoje: pendentes.filter((t) => t.data === hoje).length,
    atrasadas: pendentes.filter((t) => t.atrasada).length,
    concluidas: lista.length - pendentes.length,
    responsaveis: new Set(pendentes.filter((t) => t.responsavelId !== null).map((t) => t.responsavelId)).size,
  };
}

export type CardAtividades = {
  chave: "pendentes" | "atrasadas" | "concluidas" | "responsaveis";
  titulo: string;
  valor: number;
  aux: string;
  tom: "azul" | "laranja" | "verde" | "amarelo";
  /** Link que liga (ou desliga) o filtro de status; null = card só informa. */
  href: string | null;
  ativo: boolean;
};

const vezes = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function cardsAtividades(r: ResumoAtividades, f: FiltrosAtividades): CardAtividades[] {
  const alterna = (s: StatusFiltroAtividade) => hrefAtividades({ ...f, status: f.status === s ? "" : s });
  const periodo = OPCOES_PERIODO.find((o) => o.valor === f.periodo)?.rotulo ?? "Todo o período";
  return [
    { chave: "pendentes", titulo: "Pendentes", valor: r.pendentes, aux: vezes(r.paraHoje, "para hoje", "para hoje"), tom: "azul", href: alterna("pendente"), ativo: f.status === "pendente" },
    {
      chave: "atrasadas",
      titulo: "Atrasadas",
      valor: r.atrasadas,
      aux: "pendentes com data passada",
      tom: r.atrasadas > 0 ? "laranja" : "verde",
      href: alterna("atrasada"),
      ativo: f.status === "atrasada",
    },
    { chave: "concluidas", titulo: "Concluídas no período", valor: r.concluidas, aux: periodo, tom: "verde", href: alterna("concluida"), ativo: f.status === "concluida" },
    { chave: "responsaveis", titulo: "Responsáveis", valor: r.responsaveis, aux: "com atividade pendente", tom: "amarelo", href: null, ativo: false },
  ];
}

export type OpcoesFiltroAtividades = {
  responsaveis: { valor: string; rotulo: string }[];
  lotes: { valor: string; rotulo: string }[];
  locais: { valor: string; rotulo: string }[];
};

const porRotulo = (a: { rotulo: string }, b: { rotulo: string }) => a.rotulo.localeCompare(b.rotulo, "pt-BR");

/** Opções dos selects tiradas das próprias atividades (só aparece quem tem atividade). */
export function opcoesDosFiltros(lista: readonly Tarefa[]): OpcoesFiltroAtividades {
  const resp = new Map<string, string>();
  const lotes = new Map<string, string>();
  const locais = new Map<string, string>();
  let semResp = false;
  for (const t of lista) {
    if (t.responsavelId !== null) resp.set(String(t.responsavelId), t.responsavelNome ?? `Funcionário ${t.responsavelId}`);
    else semResp = true;
    if (t.loteId !== null) lotes.set(`lote-${t.loteId}`, t.loteNome ?? `Lote ${t.loteId}`);
    if (t.localId !== null) locais.set(`local-${t.localId}`, t.localNome ?? `Local ${t.localId}`);
  }
  const lista_ = (m: Map<string, string>) => [...m].map(([valor, rotulo]) => ({ valor, rotulo })).sort(porRotulo);
  return {
    responsaveis: [...lista_(resp), ...(semResp ? [{ valor: "sem", rotulo: "Sem responsável" }] : [])],
    lotes: lista_(lotes),
    locais: lista_(locais),
  };
}

/** "Lote: Recria" / "Animal: BOI-001" / "Local: Pasto 1" (todos os que a atividade tiver). */
export function alvosDaAtividade(t: Tarefa): { rotulo: string; nome: string }[] {
  return [
    t.loteNome ? { rotulo: "Lote", nome: t.loteNome } : null,
    t.animalCodigo ? { rotulo: "Animal", nome: t.animalCodigo } : null,
    t.localNome ? { rotulo: "Local", nome: t.localNome } : null,
  ].filter((a): a is { rotulo: string; nome: string } => a !== null);
}

const ICONE_TIPO: Record<string, IconeEvento> = {
  alimentacao: "racao",
  pesagem: "pesagem",
  sanidade: "vacina",
  manutencao: "ferramenta",
  movimentacao: "movimento",
  limpeza: "limpeza",
};

/** Ícone do tipo (os mesmos da Agenda). */
export const iconeDaAtividade = (tipo: string): IconeEvento => ICONE_TIPO[tipo] ?? "tarefa";

/**
 * Prazo da atividade: a data (com a hora) e uma linha de apoio. Atrasada: "Atrasada há 2 dias";
 * pendente: "Hoje", "Amanhã (02/12)", "Sexta (04/12)"; concluída: quando foi concluída.
 */
export function prazoDaAtividade(t: Tarefa, hoje: string): { apoio: string; atrasada: boolean } {
  if (t.status === "concluida") {
    const quando = t.concluidaEm && /^\d{4}-\d{2}-\d{2}/.test(t.concluidaEm) ? t.concluidaEm.slice(0, 10) : null;
    const em = quando ? `Concluída em ${quando.slice(8, 10)}/${quando.slice(5, 7)}` : "Concluída";
    return { apoio: t.concluidaPor ? `${em} por ${t.concluidaPor}` : em, atrasada: false };
  }
  if (t.atrasada) {
    const n = Math.max(1, diferencaDias(t.data, hoje));
    return { apoio: n === 1 ? "Atrasada há 1 dia" : `Atrasada há ${n} dias`, atrasada: true };
  }
  return { apoio: rotuloQuando(t.data, hoje), atrasada: false };
}

/** Endereço do olho ("ver"): o dia da atividade na Agenda do Manejo (não há ficha da atividade). */
export const hrefVerAtividade = (t: Tarefa) => hrefDia(t.data);

/**
 * Ações do "⋯": só links que existem e que o perfil pode abrir. O Campo lê lote, animal e local,
 * mas não abre a Equipe (a API barra /api/equipe para ele). Concluir/reabrir fica no botão da linha
 * e "ver na agenda" no olho. Lista vazia = a linha não mostra o "⋯".
 */
export function acoesDaAtividade(t: Tarefa, perfil: Perfil): AcaoEvento[] {
  const acoes: AcaoEvento[] = [];
  if (t.loteId !== null) acoes.push({ chave: "lote", tipo: "link", rotulo: "Ver lote", href: `/lotes/${encodeURIComponent(String(t.loteId))}` });
  if (t.animalCodigo) acoes.push({ chave: "animal", tipo: "link", rotulo: "Ver animal", href: `/animais/${encodeURIComponent(t.animalCodigo)}` });
  if (t.localId !== null) acoes.push({ chave: "local", tipo: "link", rotulo: "Ver local", href: `/locais/${encodeURIComponent(String(t.localId))}` });
  if (perfil === "administrador" && t.responsavelId !== null)
    acoes.push({ chave: "responsavel", tipo: "link", rotulo: "Ver responsável", href: `/equipe/${encodeURIComponent(String(t.responsavelId))}` });
  return acoes;
}
