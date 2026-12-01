// Sanidade no visual novo (mesmo princípio de Pesagens e Estoque): filtros na URL, cards do
// período, abas por tipo, situação da próxima dose e ações de cada manejo. Funções puras,
// testadas no Node. Os dados vêm da API (/api/manejo/sanidade); nada aqui inventa número.
import type { ParametrosUrl } from "./filtros.ts";
import { data, moeda, numero } from "./formato.ts";
import type { Manejo, Opcao } from "./tipos.ts";

const umValor = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

export const BASE_SANIDADE = "/manejo/sanidade";
export const POR_PAGINA_SANIDADE = 10;
export const LIMITE_BUSCA_SANIDADE = 60;

export const PERIODOS_SANIDADE = [
  { valor: "todos", rotulo: "Todo o histórico" },
  { valor: "30", rotulo: "Últimos 30 dias" },
  { valor: "90", rotulo: "Últimos 90 dias" },
  { valor: "365", rotulo: "Últimos 12 meses" },
] as const;

export const SITUACOES_SANIDADE = [
  { valor: "", rotulo: "Todas" },
  { valor: "validos", rotulo: "Válidos" },
  { valor: "anulados", rotulo: "Anulados" },
  { valor: "a-vencer", rotulo: "Próxima dose a vencer" },
  { valor: "atrasados", rotulo: "Próxima dose atrasada" },
] as const;

export type FiltrosSanidade = {
  /** "" = todos os tipos. */
  tipo: string;
  periodo: (typeof PERIODOS_SANIDADE)[number]["valor"];
  situacao: (typeof SITUACOES_SANIDADE)[number]["valor"];
  q: string;
};

export const FILTROS_PADRAO: FiltrosSanidade = { tipo: "", periodo: "todos", situacao: "", q: "" };

/** URL -> filtros válidos (valor fora da lista vira o padrão). O tipo só vale se a API conhece. */
export function lerFiltrosSanidade(p: ParametrosUrl, tipos: readonly string[]): FiltrosSanidade {
  const tipo = umValor(p.tipo) ?? "";
  const periodo = umValor(p.periodo) ?? "";
  const situacao = umValor(p.situacao) ?? "";
  return {
    tipo: tipos.includes(tipo) ? tipo : "",
    periodo: PERIODOS_SANIDADE.find((x) => x.valor === periodo)?.valor ?? "todos",
    situacao: SITUACOES_SANIDADE.find((x) => x.valor === situacao)?.valor ?? "",
    q: (umValor(p.q) ?? "").trim().slice(0, LIMITE_BUSCA_SANIDADE),
  };
}

/** Endereço da lista com esses filtros (o padrão não vai para a URL; a página volta à 1). */
export function hrefSanidade(f: FiltrosSanidade): string {
  const q = new URLSearchParams();
  if (f.tipo) q.set("tipo", f.tipo);
  if (f.periodo !== "todos") q.set("periodo", f.periodo);
  if (f.situacao) q.set("situacao", f.situacao);
  if (f.q) q.set("q", f.q);
  const t = q.toString();
  return t ? `${BASE_SANIDADE}?${t}` : BASE_SANIDADE;
}

export const temFiltroSanidade = (f: FiltrosSanidade) => f.tipo !== "" || f.periodo !== "todos" || f.situacao !== "" || f.q !== "";

// ---------- Datas ----------

const RE_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
function diaUtc(iso: string): number | null {
  const m = RE_ISO.exec(iso);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000 : null;
}

/** Dias de `de` até `ate` (positivo = `ate` depois). Data inválida -> null. */
export function diasEntre(de: string, ate: string): number | null {
  const a = diaUtc(de);
  const b = diaUtc(ate);
  return a === null || b === null ? null : Math.round(b - a);
}

/** Primeiro dia do período (contando hoje): "30" com hoje 30/11 -> 01/11. "todos" -> null. */
export function inicioDoPeriodo(periodo: FiltrosSanidade["periodo"], hoje: string): string | null {
  if (periodo === "todos") return null;
  const d = diaUtc(hoje);
  if (d === null) return null;
  return new Date((d - (Number(periodo) - 1)) * 86_400_000).toISOString().slice(0, 10);
}

// ---------- Próxima dose ----------

export type SituacaoDose = "sem" | "a-vencer" | "atrasada" | "feita" | "anulado";

/**
 * Mesma regra da Agenda: data marcada a partir de hoje = a vencer; passou da data com o alerta
 * resolvido = feita; passou sem resolver = atrasada. Manejo anulado não cobra dose.
 */
export function situacaoDose(m: Pick<Manejo, "anulado" | "proximaData" | "alerta">, hoje: string): SituacaoDose {
  if (!m.proximaData) return "sem";
  if (m.anulado) return "anulado";
  if (m.proximaData >= hoje) return "a-vencer";
  return m.alerta?.status === "resolvido" ? "feita" : "atrasada";
}

/** Texto curto embaixo da data: "em 5 dias", "hoje", "atrasada há 3 dias", "resolvida". */
export function notaDose(m: Pick<Manejo, "anulado" | "proximaData" | "alerta">, hoje: string): string | null {
  const s = situacaoDose(m, hoje);
  if (s === "sem") return null;
  if (s === "anulado") return "manejo anulado";
  if (s === "feita") return "alerta resolvido";
  const d = diasEntre(hoje, m.proximaData ?? "") ?? 0;
  if (s === "atrasada") return d === -1 ? "atrasada há 1 dia" : `atrasada há ${-d} dias`;
  return d === 0 ? "hoje" : d === 1 ? "amanhã" : `em ${d} dias`;
}

// ---------- Filtro da lista ----------

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Produto, tipo, animal, lote, responsável ou veterinário contêm o texto (sem acento/caixa). */
export function casaBusca(m: Manejo, q: string): boolean {
  if (!q) return true;
  const alvo = semAcento(q);
  return [m.produto, m.tipoRotulo, m.animalCodigo, m.loteNome, m.alvo, m.responsavel, m.veterinario].some((x) => x !== null && semAcento(x).includes(alvo));
}

/** Tipo e período (base dos cards e das abas). */
export function noPeriodo(manejos: readonly Manejo[], periodo: FiltrosSanidade["periodo"], hoje: string): Manejo[] {
  const inicio = inicioDoPeriodo(periodo, hoje);
  return inicio === null ? [...manejos] : manejos.filter((m) => m.data >= inicio && m.data <= hoje);
}

/** Lista da tabela: tipo, período, situação e busca, na ordem da API (mais novo primeiro). */
export function filtrarManejos(manejos: readonly Manejo[], f: FiltrosSanidade, hoje: string): Manejo[] {
  return noPeriodo(manejos, f.periodo, hoje).filter((m) => {
    if (f.tipo && m.tipo !== f.tipo) return false;
    if (f.situacao === "validos" && m.anulado) return false;
    if (f.situacao === "anulados" && !m.anulado) return false;
    if (f.situacao === "a-vencer" && situacaoDose(m, hoje) !== "a-vencer") return false;
    if (f.situacao === "atrasados" && situacaoDose(m, hoje) !== "atrasada") return false;
    return casaBusca(m, f.q);
  });
}

// ---------- Abas por tipo ----------

export const ROTULO_CURTO_TIPO: Readonly<Record<string, string>> = {
  vacinacao: "Vacinas",
  vermifugacao: "Vermífugos",
  medicamento: "Tratamentos",
  exame: "Exames",
  ocorrencia: "Ocorrências",
  consulta: "Consultas",
  procedimento: "Procedimentos",
  outro: "Outros",
};

export type AbaTipo = { valor: string; rotulo: string; n: number };

/** "Todos" + os tipos que têm registro no período (e o escolhido, mesmo com zero). */
export function abasTipo(base: readonly Manejo[], tipos: readonly Opcao[], atual: string): AbaTipo[] {
  const conta = new Map<string, number>();
  for (const m of base) conta.set(m.tipo, (conta.get(m.tipo) ?? 0) + 1);
  const abas: AbaTipo[] = [{ valor: "", rotulo: "Todos", n: base.length }];
  for (const t of tipos) {
    const n = conta.get(t.valor) ?? 0;
    if (n > 0 || t.valor === atual) abas.push({ valor: t.valor, rotulo: ROTULO_CURTO_TIPO[t.valor] ?? t.rotulo, n });
  }
  return abas;
}

// ---------- Cards ----------

export type TomSanidade = "verde" | "azul" | "laranja" | "amarelo";
export type CardSanidade = { chave: "aplicacoes" | "proximas" | "atrasadas" | "custo" | "alvos"; titulo: string; valor: string; aux: string; tom: TomSanidade; href: string | null };

const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

/**
 * 4 cards com dados reais. Aplicações e custo seguem tipo + período; próximas e atrasadas
 * seguem só o tipo (a dose marcada não depende de quando foi a aplicação). O custo (R$) é só do
 * administrador: o Campo vê, no lugar, quantos animais/lotes foram atendidos.
 */
export function cardsSanidade(manejos: readonly Manejo[], f: FiltrosSanidade, hoje: string, admin: boolean): CardSanidade[] {
  const doTipo = f.tipo ? manejos.filter((m) => m.tipo === f.tipo) : [...manejos];
  const periodo = noPeriodo(doTipo, f.periodo, hoje);
  const validos = periodo.filter((m) => !m.anulado);
  const anulados = periodo.length - validos.length;
  const rotuloPeriodo = PERIODOS_SANIDADE.find((p) => p.valor === f.periodo)?.rotulo ?? "";
  const aVencer = doTipo.filter((m) => situacaoDose(m, hoje) === "a-vencer").sort((a, b) => ((a.proximaData ?? "") < (b.proximaData ?? "") ? -1 : 1));
  const atrasadas = doTipo.filter((m) => situacaoDose(m, hoje) === "atrasada");
  const comFiltro = (situacao: FiltrosSanidade["situacao"]) => hrefSanidade({ ...f, situacao, periodo: "todos", q: "" });
  const cards: CardSanidade[] = [
    {
      chave: "aplicacoes",
      titulo: "Aplicações no período",
      valor: numero(validos.length),
      aux: anulados ? `${rotuloPeriodo} · ${plural(anulados, "anulado fora das contas", "anulados fora das contas")}` : rotuloPeriodo,
      tom: "verde",
      href: null,
    },
    {
      chave: "proximas",
      titulo: "Próximas doses",
      valor: numero(aVencer.length),
      aux: aVencer.length ? `a primeira em ${data(aVencer[0].proximaData ?? "")}` : "nenhuma dose marcada",
      tom: "azul",
      href: aVencer.length ? comFiltro("a-vencer") : null,
    },
    {
      chave: "atrasadas",
      titulo: "Doses atrasadas",
      valor: numero(atrasadas.length),
      aux: atrasadas.length ? "passaram da data sem baixa no alerta" : "nenhuma em atraso",
      tom: atrasadas.length ? "laranja" : "verde",
      href: atrasadas.length ? comFiltro("atrasados") : null,
    },
  ];
  if (admin) {
    const custo = validos.reduce((s, m) => s + (m.custoCentavos ?? 0), 0);
    cards.push({ chave: "custo", titulo: "Custo de sanidade", valor: moeda(custo), aux: "no custo dos animais e lotes, sem despesa nova", tom: "amarelo", href: null });
  } else {
    const alvos = new Set(validos.map((m) => (m.animalCodigo ? `a:${m.animalCodigo}` : `l:${m.loteId}`)));
    cards.push({ chave: "alvos", titulo: "Animais e lotes atendidos", valor: numero(alvos.size), aux: rotuloPeriodo, tom: "amarelo", href: null });
  }
  return cards;
}

/** Próximas doses do quadro: atrasadas primeiro (mais antiga antes), depois as a vencer. */
export function dosesMarcadas(manejos: readonly Manejo[], tipo: string, hoje: string, n = 6): Manejo[] {
  const ordem = { atrasada: 0, "a-vencer": 1 } as const;
  return manejos
    .filter((m) => (!tipo || m.tipo === tipo) && (situacaoDose(m, hoje) === "atrasada" || situacaoDose(m, hoje) === "a-vencer"))
    .sort((a, b) => {
      const sa = ordem[situacaoDose(a, hoje) as "atrasada" | "a-vencer"];
      const sb = ordem[situacaoDose(b, hoje) as "atrasada" | "a-vencer"];
      return sa - sb || ((a.proximaData ?? "") < (b.proximaData ?? "") ? -1 : 1);
    })
    .slice(0, n);
}

// ---------- Textos e links de cada manejo ----------

/** "Vacinação - Vacina contra aftosa" / "Exame/diagnóstico". */
export const nomeManejo = (m: Pick<Manejo, "tipoRotulo" | "produto">) => (m.produto ? `${m.tipoRotulo} - ${m.produto}` : m.tipoRotulo);

/** "5 ml", "2,5 ml"; sem dose -> "—". */
export function textoDose(m: Pick<Manejo, "dose" | "unidadeDose">): string {
  if (m.dose === null) return "—";
  return `${m.dose.toLocaleString("pt-BR")}${m.unidadeDose ? ` ${m.unidadeDose}` : ""}`;
}

/** Animal -> aba Manejo da ficha; lote -> ficha do lote; sem alvo -> null. */
export function hrefAlvo(m: Pick<Manejo, "animalCodigo" | "loteId">): string | null {
  if (m.animalCodigo) return `/animais/${encodeURIComponent(m.animalCodigo)}?aba=manejo`;
  if (m.loteId) return `/lotes/${encodeURIComponent(String(m.loteId))}`;
  return null;
}

/** "Registrar manejo" com o mesmo animal/lote já escolhido. */
export function hrefNovoNoAlvo(m: Pick<Manejo, "animalCodigo" | "loteId">): string {
  if (m.animalCodigo) return `${BASE_SANIDADE}/novo?animal=${encodeURIComponent(m.animalCodigo)}`;
  if (m.loteId) return `${BASE_SANIDADE}/novo?lote=${encodeURIComponent(String(m.loteId))}`;
  return `${BASE_SANIDADE}/novo`;
}

export type AcaoManejo = { chave: string; tipo: "link"; rotulo: string; href: string };

/**
 * Itens do "⋯" (só links para telas que existem; a API confere o perfil de novo). Registrar
 * manejo o Campo também faz. Nada de editar: o manejo errado é anulado com motivo.
 */
export function acoesDoManejo(m: Manejo, hoje: string): AcaoManejo[] {
  const acoes: AcaoManejo[] = [{ chave: "ver", tipo: "link", rotulo: "Ver manejo", href: `${BASE_SANIDADE}/${encodeURIComponent(String(m.id))}` }];
  const alvo = hrefAlvo(m);
  if (alvo) acoes.push({ chave: "alvo", tipo: "link", rotulo: m.animalCodigo ? "Ver animal" : "Ver lote", href: alvo });
  const s = situacaoDose(m, hoje);
  if (s === "a-vencer" || s === "atrasada") acoes.push({ chave: "dose", tipo: "link", rotulo: "Registrar próxima dose", href: hrefNovoNoAlvo(m) });
  else if (!m.anulado) acoes.push({ chave: "novo", tipo: "link", rotulo: m.animalCodigo ? "Novo manejo neste animal" : "Novo manejo neste lote", href: hrefNovoNoAlvo(m) });
  if (m.alerta && !m.anulado) acoes.push({ chave: "alerta", tipo: "link", rotulo: "Ver alerta", href: "/alertas?status=todos" });
  return acoes;
}

// ---------- Ícone e tom de cada tipo ----------

export type IconeTipoSanidade = "vacina" | "vermifugo" | "remedio" | "exame" | "ocorrencia" | "consulta" | "procedimento" | "prancheta";

export const ICONE_TIPO: Readonly<Record<string, IconeTipoSanidade>> = {
  vacinacao: "vacina",
  vermifugacao: "vermifugo",
  medicamento: "remedio",
  exame: "exame",
  ocorrencia: "ocorrencia",
  consulta: "consulta",
  procedimento: "procedimento",
  outro: "prancheta",
};

export const TOM_TIPO: Readonly<Record<string, TomSanidade>> = {
  vacinacao: "verde",
  vermifugacao: "azul",
  medicamento: "amarelo",
  exame: "azul",
  ocorrencia: "laranja",
  consulta: "verde",
  procedimento: "amarelo",
  outro: "verde",
};

export const iconeDoTipo = (tipo: string): IconeTipoSanidade => ICONE_TIPO[tipo] ?? "prancheta";
export const tomDoTipo = (tipo: string): TomSanidade => TOM_TIPO[tipo] ?? "verde";
