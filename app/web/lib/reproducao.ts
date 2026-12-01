// Manejo › Reprodução no visual novo: filtros da URL, cards, prazo do parto previsto, etiquetas
// e as ações de cada evento. Funções puras (testadas no Node). Só registro: nada de cálculo
// reprodutivo; a previsão de parto é a informada por quem registrou. Não há R$ nesta tela.
import { hrefAba, ROTULO_ESPECIE } from "./animais.ts";
import { diferencaDias, somarDias } from "./agenda.ts";
import type { AcaoEvento } from "./agenda.ts";
import type { ParametrosUrl } from "./filtros.ts";
import { numero } from "./formato.ts";
import type { AnimalSimples, Especie, EventoReprodutivo, ListaReproducao } from "./tipos.ts";

export const BASE_REPRODUCAO = "/manejo/reproducao";
export const JANELA_PARTOS_DIAS = 30;
export const JANELA_NASCIMENTOS_DIAS = 365;

const ESPECIES: readonly Especie[] = ["bovino", "ovino", "equino"];
export const TIPOS_REPRODUCAO = ["cobertura", "inseminacao", "diagnostico", "parto", "outro"] as const;
export type TipoReproducao = (typeof TIPOS_REPRODUCAO)[number];

/** Rótulo curto da etiqueta (o rótulo completo da API vai no title). */
export const ROTULO_TIPO: Record<TipoReproducao, string> = {
  cobertura: "Cobertura",
  inseminacao: "Inseminação",
  diagnostico: "Diagnóstico",
  parto: "Parto",
  outro: "Outro",
};

export type FiltrosReproducao = { especie: Especie | null; tipo: TipoReproducao | null };

const umValor = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

export function especieValida(v: unknown): Especie | null {
  return ESPECIES.find((e) => e === v) ?? null;
}

export function tipoValido(v: unknown): TipoReproducao | null {
  return TIPOS_REPRODUCAO.find((t) => t === v) ?? null;
}

/** ?especie=ovino&tipo=parto -> filtros; valor desconhecido vira "todos". */
export function lerFiltrosReproducao(p: ParametrosUrl): FiltrosReproducao {
  return { especie: especieValida(umValor(p.especie)), tipo: tipoValido(umValor(p.tipo)) };
}

/** Endereço da lista com os filtros (a página volta para a 1). */
export function hrefReproducao(f: FiltrosReproducao): string {
  const q = new URLSearchParams();
  if (f.especie) q.set("especie", f.especie);
  if (f.tipo) q.set("tipo", f.tipo);
  const t = q.toString();
  return t ? `${BASE_REPRODUCAO}?${t}` : BASE_REPRODUCAO;
}

export const temFiltroReproducao = (f: FiltrosReproducao) => f.especie !== null || f.tipo !== null;

export function filtrarEventos(eventos: readonly EventoReprodutivo[], f: FiltrosReproducao): EventoReprodutivo[] {
  return eventos.filter((e) => (f.especie === null || e.especie === f.especie) && (f.tipo === null || e.tipo === f.tipo));
}

export type AbaReproducao = { valor: Especie | ""; rotulo: string; n: number };

/** Abas por espécie com a contagem de eventos (respeitando o tipo escolhido). */
export function abasReproducao(eventos: readonly EventoReprodutivo[], tipo: TipoReproducao | null): AbaReproducao[] {
  const doTipo = eventos.filter((e) => tipo === null || e.tipo === tipo);
  const rotulos: Record<Especie, string> = { bovino: "Bovinos", ovino: "Ovinos", equino: "Equinos" };
  return [{ valor: "", rotulo: "Todos", n: doTipo.length }, ...ESPECIES.map((e) => ({ valor: e, rotulo: rotulos[e], n: doTipo.filter((x) => x.especie === e).length }))];
}

export const rotuloEspecie = (v: string): string => {
  const e = especieValida(v);
  return e ? ROTULO_ESPECIE[e] : v;
};

// ---------- Parto previsto ----------

export type Previsto = ListaReproducao["previstos"][number];

/** "hoje", "amanhã", "em 18 dias". */
export function textoEmDias(dias: number): string {
  return dias === 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${numero(dias)} dias`;
}

export type PrazoParto =
  | { tom: "proximo" | "futuro"; dias: number; texto: string }
  | { tom: "passou" | "encerrada"; dias: null; texto: string };

/**
 * Situação da previsão de parto de um evento. "proximo": prenhez em andamento com parto em até
 * 30 dias (destacado); "futuro": em andamento, mais longe; "passou": a data passou sem parto
 * registrado; "encerrada": outro evento da fêmea (parto ou previsão nova) tomou o lugar.
 */
export function prazoDoParto(e: EventoReprodutivo, previstos: readonly Previsto[], hoje: string): PrazoParto | null {
  if (!e.previsaoParto) return null;
  const ativo = previstos.some((p) => p.eventoId === e.id);
  if (!ativo) return e.previsaoParto < hoje ? { tom: "passou", dias: null, texto: "data passou" } : { tom: "encerrada", dias: null, texto: "encerrada" };
  const dias = Math.max(0, diferencaDias(hoje, e.previsaoParto));
  return { tom: dias <= JANELA_PARTOS_DIAS ? "proximo" : "futuro", dias, texto: textoEmDias(dias) };
}

/** A fêmea deste evento tem prenhez em andamento (é a previsão que vale)? */
export const emAndamento = (e: EventoReprodutivo, previstos: readonly Previsto[]) => previstos.some((p) => p.eventoId === e.id);

// ---------- Cards ----------

export type CardReproducao = { chave: "matrizes" | "prenhes" | "partos" | "nascimentos"; titulo: string; valor: string; aux: string; tom: "verde" | "azul" | "laranja" | "amarelo" };

type EntradaCards = {
  lista: ListaReproducao;
  /** Fêmeas ativas (opções do formulário); null = a API não respondeu essa parte. */
  femeas: readonly AnimalSimples[] | null;
  hoje: string;
  especie: Especie | null;
};

const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

/** Os 4 cards, todos da API (e da espécie escolhida na aba). */
export function cardsReproducao({ lista, femeas, hoje, especie }: EntradaCards): CardReproducao[] {
  const daEspecie = (codigoEspecie: string) => especie === null || codigoEspecie === especie;
  const especieDe = new Map(lista.eventos.map((e) => [e.id, e.especie]));
  const previstos = lista.previstos.filter((p) => daEspecie(especieDe.get(p.eventoId) ?? ""));
  const proximos = previstos.filter((p) => diferencaDias(hoje, p.previsaoParto) <= JANELA_PARTOS_DIAS);
  const desde = somarDias(hoje, -JANELA_NASCIMENTOS_DIAS);
  const partos = lista.eventos.filter((e) => e.tipo === "parto" && daEspecie(e.especie) && e.data > desde && e.data <= hoje);
  const vivos = partos.filter((e) => e.resultado === "nascido_vivo").length;
  const matrizes = femeas === null ? null : femeas.filter((f) => daEspecie(f.especie)).length;
  const primeiro = proximos[0];
  return [
    { chave: "matrizes", titulo: "Matrizes ativas", valor: matrizes === null ? "—" : numero(matrizes), aux: matrizes === null ? "sem resposta da API" : "fêmeas ativas no rebanho", tom: "verde" },
    {
      chave: "prenhes",
      titulo: "Prenhes",
      valor: numero(previstos.length),
      aux: previstos.length ? "gestação com parto previsto" : "nenhuma prenhez em andamento",
      tom: "azul",
    },
    {
      chave: "partos",
      titulo: `Partos nos próximos ${JANELA_PARTOS_DIAS} dias`,
      valor: numero(proximos.length),
      aux: primeiro ? `próximo: ${primeiro.femeaCodigo}, ${textoEmDias(Math.max(0, diferencaDias(hoje, primeiro.previsaoParto)))}` : "nenhum parto previsto",
      tom: proximos.length ? "laranja" : "amarelo",
    },
    {
      chave: "nascimentos",
      titulo: "Nascimentos (12 meses)",
      valor: numero(partos.length),
      aux: partos.length ? `${plural(partos.length, "parto registrado", "partos registrados")} · ${plural(vivos, "nascido vivo", "nascidos vivos")}` : "nenhum parto registrado",
      tom: "verde",
    },
  ];
}

// ---------- Etiquetas ----------

/** Tom da etiqueta do resultado: bom verde, ruim vermelho, dúvida âmbar. */
export function tomResultado(resultado: string | null): "verde" | "vermelho" | "ambar" | "cinza" {
  if (resultado === "prenhe" || resultado === "nascido_vivo") return "verde";
  if (resultado === "natimorto" || resultado === "aborto") return "vermelho";
  if (resultado === "inconclusivo") return "ambar";
  return "cinza";
}

export const rotuloTipo = (tipo: string, rotuloApi: string): string => {
  const t = tipoValido(tipo);
  return t ? ROTULO_TIPO[t] : rotuloApi;
};

// ---------- Links e ações ----------

/** A reprodução da fêmea mora na aba Manejo da ficha. */
export const hrefFemea = (codigo: string) => hrefAba(codigo, "manejo");

/** Formulário de evento, já com a fêmea (e o tipo, para "Registrar parto"). */
export function hrefNovoEvento(animal: string | null = null, tipo: TipoReproducao | null = null): string {
  const q = new URLSearchParams();
  if (animal) q.set("animal", animal);
  if (tipo) q.set("tipo", tipo);
  const t = q.toString();
  return t ? `${BASE_REPRODUCAO}/novo?${t}` : `${BASE_REPRODUCAO}/novo`;
}

/** ?tipo=parto no formulário: o tipo já escolhido (desconhecido -> cobertura, o padrão). */
export function tipoInicialDaUrl(p: ParametrosUrl): TipoReproducao | null {
  return tipoValido(umValor(p.tipo));
}

/**
 * O "⋯" de cada evento: só links para telas que existem (o Campo também lê fichas e registra
 * reprodução; a API confere). Ver a fêmea e registrar parto ficam à vista na linha.
 */
export function acoesReproducao(e: EventoReprodutivo): AcaoEvento[] {
  const acoes: AcaoEvento[] = [
    { chave: "novo", tipo: "link", rotulo: "Novo evento desta fêmea", href: hrefNovoEvento(e.femeaCodigo) },
    { chave: "genealogia", tipo: "link", rotulo: "Ver genealogia (pai e mãe)", href: hrefAba(e.femeaCodigo, "genealogia") },
  ];
  if (e.machoCodigo) acoes.push({ chave: "macho", tipo: "link", rotulo: `Ver reprodutor ${e.machoCodigo}`, href: hrefAba(e.machoCodigo, "manejo") });
  if (e.filhoteCodigo) acoes.push({ chave: "filhote", tipo: "link", rotulo: `Ver filhote ${e.filhoteCodigo}`, href: hrefAba(e.filhoteCodigo, "resumo") });
  return acoes;
}
