// Agenda do Manejo (home do manejo): calendário do mês, eventos do dia e próximas atividades.
// Funções puras (testadas no Node). As datas são texto "AAAA-MM-DD" e as contas usam UTC, para
// o resultado ser o mesmo no servidor e nos testes, em qualquer fuso.
import type { ParametrosUrl } from "./filtros.ts";
import type { ListaAtividades, ListaManejos, ListaReproducao, Perfil } from "./tipos.ts";

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIAS_SEMANA_LONGOS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

const RE_MES = /^(\d{4})-(0[1-9]|1[0-2])$/;
const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_DIA = /^[1-9]\d?$/;

const umValor = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
const dois = (n: number) => String(n).padStart(2, "0");

function partes(iso: string): { ano: number; mes: number; dia: number } {
  const m = RE_DATA.exec(iso);
  if (!m) throw new Error(`Data inválida: ${iso}`);
  return { ano: Number(m[1]), mes: Number(m[2]), dia: Number(m[3]) };
}
const utc = (ano: number, mes: number, dia: number) => new Date(Date.UTC(ano, mes - 1, dia));
const isoDe = (d: Date) => `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}`;

/** Dias do mês "2026-02" -> 28. */
export function diasNoMes(mes: string): number {
  const [ano, m] = mes.split("-").map(Number);
  return utc(ano, m + 1, 0).getUTCDate();
}

/** "2026-11" + 1 -> "2026-12"; "2026-01" - 1 -> "2025-12". */
export function mesVizinho(mes: string, delta: number): string {
  const [ano, m] = mes.split("-").map(Number);
  const d = utc(ano, m + delta, 1);
  return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}`;
}

/** "2026-11" -> "Novembro 2026". */
export function rotuloMes(mes: string): string {
  const [ano, m] = mes.split("-").map(Number);
  return `${MESES[m - 1]} ${ano}`;
}

/** Soma dias a uma data ISO. */
export function somarDias(iso: string, dias: number): string {
  const { ano, mes, dia } = partes(iso);
  return isoDe(utc(ano, mes, dia + dias));
}

/** Diferença em dias (b - a). */
export function diferencaDias(a: string, b: string): number {
  const pa = partes(a);
  const pb = partes(b);
  return Math.round((utc(pb.ano, pb.mes, pb.dia).getTime() - utc(pa.ano, pa.mes, pa.dia).getTime()) / 86_400_000);
}

export type SelecaoAgenda = { mes: string; dia: string };

/**
 * ?mes=2026-11&dia=25 -> { mes: "2026-11", dia: "2026-11-25" }. Mês inválido (ou fora de
 * 2000–2100) volta para o mês de hoje; dia inválido ou fora do mês vira hoje (se o mês é o de
 * hoje) ou o dia 1.
 */
export function lerAgendaUrl(p: ParametrosUrl, hoje: string): SelecaoAgenda {
  const mesHoje = hoje.slice(0, 7);
  const m = RE_MES.exec(umValor(p.mes) ?? "");
  const mes = m && Number(m[1]) >= 2000 && Number(m[1]) <= 2100 ? m[0] : mesHoje;
  const d = umValor(p.dia) ?? "";
  if (RE_DIA.test(d) && Number(d) <= diasNoMes(mes)) return { mes, dia: `${mes}-${dois(Number(d))}` };
  return { mes, dia: mes === mesHoje ? hoje : `${mes}-01` };
}

/** Endereço da agenda para um dia (o mês vem da própria data). */
export function hrefDia(iso: string): string {
  return `/manejo?mes=${iso.slice(0, 7)}&dia=${Number(iso.slice(8, 10))}`;
}

/** Endereço da agenda de outro mês (sem dia: a página escolhe hoje ou o dia 1). */
export function hrefMes(mes: string): string {
  return `/manejo?mes=${mes}`;
}

export type CelulaCalendario = { data: string; dia: number; doMes: boolean };

/**
 * Grade do mês, de domingo a sábado, sempre com 6 semanas (42 dias: a altura do calendário não
 * pula ao trocar de mês). Começa no domingo da semana do dia 1; os dias de fora vêm com doMes false.
 */
export function gradeDoMes(mes: string): CelulaCalendario[][] {
  const primeiro = `${mes}-01`;
  const { ano, mes: m } = partes(primeiro);
  const inicio = somarDias(primeiro, -utc(ano, m, 1).getUTCDay());
  return Array.from({ length: 6 }, (_, s) =>
    Array.from({ length: 7 }, (_, i) => {
      const data = somarDias(inicio, s * 7 + i);
      return { data, dia: partes(data).dia, doMes: data.startsWith(`${mes}-`) };
    }),
  );
}

/**
 * Como dizer o dia perto de hoje: "Hoje", "Amanhã (26/11)", "Ontem (24/11)", "Sexta (28/11)"
 * nesta semana (até 6 dias), "Seg (01/12)" mais longe e "25/10/2026" no passado.
 */
export function rotuloQuando(iso: string, hoje: string): string {
  const { ano, mes, dia } = partes(iso);
  const curta = `${dois(dia)}/${dois(mes)}`;
  const n = diferencaDias(hoje, iso);
  const semana = utc(ano, mes, dia).getUTCDay();
  if (n === 0) return "Hoje";
  if (n === 1) return `Amanhã (${curta})`;
  if (n === -1) return `Ontem (${curta})`;
  if (n > 1 && n <= 6) return `${DIAS_SEMANA_LONGOS[semana]} (${curta})`;
  if (n > 6) return `${DIAS_SEMANA[semana]} (${curta})`;
  return `${curta}/${ano}`;
}

/** "25/11". */
export function diaMes(iso: string): string {
  const { mes, dia } = partes(iso);
  return `${dois(dia)}/${dois(mes)}`;
}

// ---------- Eventos ----------

export type OrigemEvento = "atividade" | "sanidade" | "reproducao";
export type StatusEvento = "pendente" | "atrasada" | "agendada" | "concluida";
export type IconeEvento = "vacina" | "pesagem" | "racao" | "reproducao" | "ferramenta" | "movimento" | "limpeza" | "tarefa";

export type EventoAgenda = {
  chave: string;
  origem: OrigemEvento;
  /** id do registro de origem (tarefa, manejo ou evento reprodutivo). */
  id: number;
  data: string;
  hora: string | null;
  titulo: string;
  /** "Lote: Recria" / "Animal: BOI-001" / "Fêmea: VAC-012" (sem R$). */
  alvo: string | null;
  responsavel: string | null;
  responsavelId: number | null;
  status: StatusEvento;
  icone: IconeEvento;
  /** Para o "Registrar aplicação": animal ou lote do manejo de origem. */
  animalCodigo: string | null;
  loteId: number | null;
};

export const ROTULO_STATUS: Record<StatusEvento, string> = { pendente: "Pendente", atrasada: "Atrasada", agendada: "Agendada", concluida: "Concluída" };

const ICONE_TAREFA: Record<string, IconeEvento> = {
  alimentacao: "racao",
  pesagem: "pesagem",
  sanidade: "vacina",
  manutencao: "ferramenta",
  movimentacao: "movimento",
  limpeza: "limpeza",
};

const ORDEM_STATUS: Record<StatusEvento, number> = { atrasada: 0, pendente: 1, agendada: 2, concluida: 3 };

/** Ordem do dia: com hora primeiro (pela hora), depois sem hora; empate pelo status e pelo título. */
function compararNoDia(a: EventoAgenda, b: EventoAgenda): number {
  if (a.data !== b.data) return a.data < b.data ? -1 : 1;
  if (a.hora !== b.hora) {
    if (a.hora === null) return 1;
    if (b.hora === null) return -1;
    return a.hora < b.hora ? -1 : 1;
  }
  return ORDEM_STATUS[a.status] - ORDEM_STATUS[b.status] || a.titulo.localeCompare(b.titulo, "pt-BR");
}

const comPrefixo = (rotulo: string, v: string | null) => (v ? `${rotulo}: ${v}` : null);

/**
 * Junta as 3 fontes da agenda, todas com dados reais da API:
 * - atividades da equipe (no dia marcado; pendente, atrasada ou concluída);
 * - sanidade: o manejo feito (concluído, no dia em que foi feito) e a próxima dose prevista
 *   (agendada; passou da data sem o alerta resolvido = atrasada). Manejo anulado fica de fora;
 * - reprodução: o evento registrado (concluído) e o parto previsto ainda em aberto (agendado).
 */
export function eventosDaAgenda(
  fontes: { atividades: ListaAtividades | null; sanidade: ListaManejos | null; reproducao: ListaReproducao | null },
  hoje: string,
): EventoAgenda[] {
  const eventos: EventoAgenda[] = [];
  for (const t of fontes.atividades?.atividades ?? []) {
    eventos.push({
      chave: `atividade-${t.id}`,
      origem: "atividade",
      id: t.id,
      data: t.data,
      hora: t.hora,
      titulo: t.titulo,
      alvo: comPrefixo("Lote", t.loteNome) ?? comPrefixo("Animal", t.animalCodigo) ?? comPrefixo("Local", t.localNome),
      responsavel: t.responsavelNome,
      responsavelId: t.responsavelId,
      status: t.status === "concluida" ? "concluida" : t.data < hoje ? "atrasada" : "pendente",
      icone: ICONE_TAREFA[t.tipo] ?? "tarefa",
      animalCodigo: t.animalCodigo,
      loteId: t.loteId,
    });
  }
  for (const e of fontes.sanidade?.manejos ?? []) {
    if (e.anulado) continue;
    const base = {
      origem: "sanidade" as const,
      id: e.id,
      hora: null,
      alvo: comPrefixo("Animal", e.animalCodigo) ?? comPrefixo("Lote", e.loteNome),
      responsavel: e.responsavel,
      responsavelId: null,
      icone: "vacina" as const,
      animalCodigo: e.animalCodigo,
      loteId: e.loteId,
    };
    const nome = e.produto ? `${e.tipoRotulo} - ${e.produto}` : e.tipoRotulo;
    eventos.push({ ...base, chave: `sanidade-${e.id}`, data: e.data, titulo: nome, status: "concluida" });
    if (e.proximaData) {
      const status: StatusEvento = e.proximaData >= hoje ? "agendada" : e.alerta?.status === "resolvido" ? "concluida" : "atrasada";
      eventos.push({ ...base, chave: `sanidade-proxima-${e.id}`, data: e.proximaData, titulo: `Próxima dose: ${nome}`, status });
    }
  }
  const previstos = new Set((fontes.reproducao?.previstos ?? []).map((p) => p.eventoId));
  for (const r of fontes.reproducao?.eventos ?? []) {
    const base = {
      origem: "reproducao" as const,
      id: r.id,
      hora: null,
      alvo: comPrefixo("Fêmea", r.femeaCodigo),
      responsavel: r.responsavel,
      responsavelId: null,
      icone: "reproducao" as const,
      animalCodigo: r.femeaCodigo,
      loteId: null,
    };
    eventos.push({ ...base, chave: `reproducao-${r.id}`, data: r.data, titulo: r.resultadoRotulo ? `${r.tipoRotulo} - ${r.resultadoRotulo}` : r.tipoRotulo, status: "concluida" });
    if (r.previsaoParto && previstos.has(r.id)) {
      eventos.push({ ...base, chave: `reproducao-parto-${r.id}`, data: r.previsaoParto, titulo: "Parto previsto", status: "agendada" });
    }
  }
  return eventos.sort(compararNoDia);
}

/** Dias que têm algum evento (para o pontinho do calendário). */
export function diasComEvento(eventos: EventoAgenda[]): Set<string> {
  return new Set(eventos.map((e) => e.data));
}

export function eventosDoDia(eventos: EventoAgenda[], dia: string): EventoAgenda[] {
  return eventos.filter((e) => e.data === dia);
}

/** As próximas `n` a fazer depois de hoje (concluídas ficam de fora). */
export function proximasAtividades(eventos: EventoAgenda[], hoje: string, n = 4): EventoAgenda[] {
  return eventos.filter((e) => e.data > hoje && e.status !== "concluida").slice(0, n);
}

/** "3 atividades", "1 atividade", "Nenhuma atividade". */
export function contagemAtividades(n: number): string {
  return n === 0 ? "Nenhuma atividade" : n === 1 ? "1 atividade" : `${n} atividades`;
}

// ---------- Ações do "⋯" ----------

export type AcaoEvento =
  | { chave: string; tipo: "link"; rotulo: string; href: string }
  | { chave: string; tipo: "patch"; rotulo: string; url: string; corpo: Record<string, unknown> };

/**
 * Só ações que existem e que o perfil pode fazer (a API confere de novo). O Campo registra
 * manejo e conclui atividade (podeAcessar libera), mas não abre a Equipe. Nenhuma edição: as
 * atividades e os manejos não têm tela de editar (o manejo errado é anulado na tela dele).
 */
export function acoesDoEvento(e: EventoAgenda, perfil: Perfil | null): AcaoEvento[] {
  const admin = perfil !== "campo";
  const acoes: AcaoEvento[] = [];
  if (e.origem === "atividade") {
    acoes.push({ chave: "ver", tipo: "link", rotulo: "Ver nas atividades", href: e.status === "concluida" ? "/manejo/atividades?status=concluida" : "/manejo/atividades?status=pendente" });
    acoes.push(
      e.status === "concluida"
        ? { chave: "reabrir", tipo: "patch", rotulo: "Reabrir", url: `/api/atividades/${e.id}`, corpo: { status: "pendente" } }
        : { chave: "concluir", tipo: "patch", rotulo: "Marcar como concluída", url: `/api/atividades/${e.id}`, corpo: { status: "concluida" } },
    );
    if (admin && e.responsavelId) acoes.push({ chave: "responsavel", tipo: "link", rotulo: "Ver responsável", href: `/equipe/${e.responsavelId}` });
  } else if (e.origem === "sanidade") {
    acoes.push({ chave: "ver", tipo: "link", rotulo: e.chave.startsWith("sanidade-proxima") ? "Ver manejo anterior" : "Ver manejo", href: `/manejo/sanidade/${e.id}` });
    if (e.status !== "concluida") {
      const alvo = e.animalCodigo ? `?animal=${encodeURIComponent(e.animalCodigo)}` : e.loteId ? `?lote=${e.loteId}` : "";
      acoes.push({ chave: "registrar", tipo: "link", rotulo: "Registrar aplicação", href: `/manejo/sanidade/novo${alvo}` });
    }
  } else {
    acoes.push({ chave: "ver", tipo: "link", rotulo: "Ver reprodução", href: "/manejo/reproducao" });
    if (e.animalCodigo) acoes.push({ chave: "animal", tipo: "link", rotulo: "Ver fêmea", href: `/animais/${encodeURIComponent(e.animalCodigo)}` });
    if (e.status !== "concluida" && e.animalCodigo) acoes.push({ chave: "registrar", tipo: "link", rotulo: "Registrar parto", href: `/manejo/reproducao/novo?animal=${encodeURIComponent(e.animalCodigo)}` });
  }
  return acoes;
}
