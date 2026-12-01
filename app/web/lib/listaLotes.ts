// Lotes no visual novo (lista com cards, abas, busca, tabela em cartão e ficha com abas na URL).
// Funções puras, testadas no Node. Os números vêm prontos da API; aqui só filtro, soma e texto.
import { rotuloDe } from "./animais.ts";
import { data } from "./formato.ts";
import { hrefLote } from "./lotes.ts";
import { hrefPesarLote } from "./pesagens.ts";
import { hrefConsumo } from "./estoque.ts";
import { hrefNovoManejo } from "./manejo.ts";
import { hrefTransferir } from "./transferencia.ts";
import type { Perfil } from "./listaAnimais.ts";
import type { ParametrosUrl } from "./filtros.ts";
import type { Especie, LoteDaListaCompleta, MovimentacaoDoLote, StatusLote } from "./tipos.ts";

export const LIMITE_BUSCA_LOTES = 60;
export const POR_PAGINA_LOTES = 10;

const ESPECIES: readonly Especie[] = ["bovino", "ovino", "equino"];
const STATUS: readonly StatusLote[] = ["ativo", "encerrado"];

export type FiltrosLotes = { esp: Especie | null; status: StatusLote | null; obj: string | null; q: string };

const um = (v: unknown): string | null => (typeof v === "string" ? v : Array.isArray(v) && typeof v[0] === "string" ? v[0] : null);

/** Filtros da URL (?esp=&status=&obj=&q=). Valor desconhecido = sem filtro. */
export function lerFiltrosLotes(p: ParametrosUrl, objetivos: readonly string[]): FiltrosLotes {
  const esp = um(p.esp);
  const status = um(p.status);
  const obj = um(p.obj);
  const q = (um(p.q) ?? "").trim().slice(0, LIMITE_BUSCA_LOTES);
  return {
    esp: ESPECIES.includes(esp as Especie) ? (esp as Especie) : null,
    status: STATUS.includes(status as StatusLote) ? (status as StatusLote) : null,
    obj: obj !== null && objetivos.includes(obj) ? obj : null,
    q,
  };
}

/** "/lotes?esp=bovino&q=..." (página 1: sem ?pagina). */
export function hrefLotes(f: FiltrosLotes): string {
  const q = new URLSearchParams();
  if (f.esp) q.set("esp", f.esp);
  if (f.status) q.set("status", f.status);
  if (f.obj) q.set("obj", f.obj);
  if (f.q) q.set("q", f.q);
  const t = q.toString();
  return t ? `/lotes?${t}` : "/lotes";
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Busca por nome, local ou responsável (sem acento, sem maiúscula). */
export function casaBusca(l: Pick<LoteDaListaCompleta, "nome" | "localNome" | "responsavel">, q: string): boolean {
  if (!q) return true;
  const alvo = semAcento(q);
  return [l.nome, l.localNome, l.responsavel].some((t) => t !== null && semAcento(t).includes(alvo));
}

type Filtravel = Pick<LoteDaListaCompleta, "especie" | "status" | "objetivo" | "nome" | "localNome" | "responsavel">;

export function filtrarLotes<T extends Filtravel>(itens: readonly T[], f: FiltrosLotes): T[] {
  return itens.filter((l) => (!f.esp || l.especie === f.esp) && (!f.status || l.status === f.status) && (!f.obj || l.objetivo === f.obj) && casaBusca(l, f.q));
}

export type AbaLotes = { valor: Especie | ""; rotulo: string; n: number };

/** Abas por espécie com a contagem dos outros filtros (status, objetivo, busca). Espécie sem lote some. */
export function abasLotes(itens: readonly Filtravel[], f: FiltrosLotes): AbaLotes[] {
  const base = filtrarLotes(itens, { ...f, esp: null });
  const rotulos: Record<Especie, string> = { bovino: "Bovinos", ovino: "Ovinos", equino: "Equinos" };
  const abas: AbaLotes[] = [{ valor: "", rotulo: "Todos", n: base.length }];
  for (const e of ESPECIES) {
    if (!itens.some((l) => l.especie === e) && f.esp !== e) continue;
    abas.push({ valor: e, rotulo: rotulos[e], n: base.filter((l) => l.especie === e).length });
  }
  return abas;
}

export type ResumoLotes = {
  ativos: number;
  animais: number;
  /** Média ponderada pelos animais pesados de cada lote (= média dos animais). */
  pesoMedioKg: number | null;
  pesados: number;
  /** Média ponderada pelos animais com GMD de cada lote. */
  gmdMedioKgDia: number | null;
  comGmd: number;
};

/** Cards do topo, sobre os lotes ativos (o encerrado não tem animal). */
export function resumoLotes(itens: readonly LoteDaListaCompleta[]): ResumoLotes {
  const ativos = itens.filter((l) => l.status === "ativo");
  let pesados = 0;
  let somaPeso = 0;
  let comGmd = 0;
  let somaGmd = 0;
  for (const l of ativos) {
    if (l.pesoMedioKg !== null && l.animaisPesados > 0) {
      pesados += l.animaisPesados;
      somaPeso += l.pesoMedioKg * l.animaisPesados;
    }
    if (l.gmdMedioKgDia !== null && l.animaisComGmd > 0) {
      comGmd += l.animaisComGmd;
      somaGmd += l.gmdMedioKgDia * l.animaisComGmd;
    }
  }
  return {
    ativos: ativos.length,
    animais: ativos.reduce((t, l) => t + l.animais, 0),
    pesoMedioKg: pesados ? Math.round((somaPeso / pesados) * 10) / 10 : null,
    pesados,
    gmdMedioKgDia: comGmd ? Math.round((somaGmd / comGmd) * 1000) / 1000 : null,
    comGmd,
  };
}

// ---------- Etiquetas ----------

/** Tom da etiqueta do objetivo (classes cat-* do globals.css). */
const TOM_OBJETIVO: Record<string, string> = {
  cria: "rosa",
  recria: "azul",
  engorda: "laranja",
  confinamento: "amarelo",
  reproducao: "roxo",
  outro: "ardosia",
};
export const tomObjetivo = (objetivo: string) => rotuloDe(TOM_OBJETIVO, objetivo, "ardosia");

// ---------- Abas da ficha ----------

export type ChaveAbaLote = "resumo" | "animais" | "pesagens" | "alimentacao" | "custos" | "movimentacoes" | "historico";

const ABAS_FICHA_LOTE: readonly { chave: ChaveAbaLote; rotulo: string; soAdmin?: true }[] = [
  { chave: "resumo", rotulo: "Resumo" },
  { chave: "animais", rotulo: "Animais" },
  { chave: "pesagens", rotulo: "Pesagens" },
  { chave: "alimentacao", rotulo: "Alimentação" },
  { chave: "custos", rotulo: "Custos", soAdmin: true },
  { chave: "movimentacoes", rotulo: "Movimentações" },
  { chave: "historico", rotulo: "Histórico" },
];

/** Abas que o perfil vê: Custos (R$) só o administrador. */
export function abasDoLote(perfil: Perfil): { chave: ChaveAbaLote; rotulo: string }[] {
  return ABAS_FICHA_LOTE.filter((a) => !a.soAdmin || perfil === "administrador").map(({ chave, rotulo }) => ({ chave, rotulo }));
}

/** ?aba= da URL; desconhecida ou proibida ao perfil = Resumo. */
export function lerAbaLote(v: unknown, perfil: Perfil): ChaveAbaLote {
  const s = um(v);
  return abasDoLote(perfil).find((a) => a.chave === s)?.chave ?? "resumo";
}

/** "/lotes/3?aba=animais" (Resumo sem ?aba). */
export function hrefLoteAba(id: number, aba: ChaveAbaLote): string {
  return aba === "resumo" ? hrefLote(id) : `${hrefLote(id)}?aba=${aba}`;
}

// ---------- Ações ----------

export type AcaoLote = { chave: string; rotulo: string; href: string };

type LoteDaAcao = { id: number; status: StatusLote; animais: number };

/** "⋯" da lista: ficha, pesar, transferir (escolher os animais na aba Animais), manejo, consumo, editar. */
export function acoesDoLote(l: LoteDaAcao, perfil: Perfil): AcaoLote[] {
  const acoes: AcaoLote[] = [{ chave: "ficha", rotulo: "Ver ficha do lote", href: hrefLote(l.id) }];
  const comAnimais = l.status === "ativo" && l.animais > 0;
  if (comAnimais) {
    acoes.push(
      { chave: "pesar", rotulo: "Pesar lote", href: hrefPesarLote(l.id) },
      { chave: "transferir", rotulo: "Transferir animais", href: hrefLoteAba(l.id, "animais") },
      { chave: "manejo", rotulo: "Registrar manejo", href: hrefNovoManejo({ lote: l.id }) },
    );
  }
  if (l.status === "ativo") acoes.push({ chave: "consumo", rotulo: "Registrar consumo de ração", href: hrefConsumo(null, l.id) });
  if (perfil === "administrador") acoes.push({ chave: "editar", rotulo: "Editar lote", href: `${hrefLote(l.id)}/editar` });
  return acoes;
}

/** "Ações ⌄" da ficha: o mesmo, sem "Ver ficha" e "Editar" (botão ao lado); transferir leva todos. */
export function acoesDaFichaLote(l: LoteDaAcao, codigos: readonly string[], perfil: Perfil): AcaoLote[] {
  return acoesDoLote(l, perfil)
    .filter((a) => a.chave !== "ficha" && a.chave !== "editar")
    .map((a) => (a.chave === "transferir" && codigos.length > 0 ? { ...a, rotulo: "Transferir todos os animais", href: hrefTransferir(codigos, { lote: l.id }) } : a))
    .concat({ chave: "fornecimentos", rotulo: "Ver fornecimentos de ração", href: `/manejo/alimentacao?lote=${encodeURIComponent(String(l.id))}` });
}

// ---------- Números da ficha ----------

/** Custo por cabeça (estimado) = custo consolidado ÷ animais ativos; null sem custo ou sem animal. */
export function custoPorCabeca(totalCentavos: number | null, animais: number): number | null {
  if (totalCentavos === null || animais <= 0) return null;
  return Math.round(totalCentavos / animais);
}

/** "há 5 dias", "hoje", "em 3 dias" (texto do card de última pesagem). */
export function diasDesde(iso: string, hoje: string): string {
  const d = Math.round((Date.parse(`${hoje}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 86_400_000);
  if (!Number.isFinite(d)) return "";
  if (d === 0) return "hoje";
  if (d === 1) return "ontem";
  return d > 0 ? `há ${d} dias` : `em ${-d} dias`;
}

// ---------- Movimentações ----------

const ROTULO_ENTRADA: Record<string, string> = { compra: "Compra", nascimento: "Nascimento", transferencia: "Transferência de outra fazenda" };
const ROTULO_SAIDA: Record<string, string> = { vendido: "Venda", morto: "Morte", baixado: "Baixa" };

const animaisTxt = (n: number) => (n === 1 ? "1 animal" : `${n} animais`);
const lote = (x: MovimentacaoDoLote["origem"]) => x?.loteNome ?? "sem lote";
const local = (x: MovimentacaoDoLote["origem"]) => x?.localNome ?? "sem local";

/** Título e detalhe de uma movimentação do lote, em texto simples. */
export function textoMovimentacao(m: MovimentacaoDoLote): { titulo: string; detalhe: string } {
  const n = animaisTxt(m.animais);
  switch (m.tipo) {
    case "entrada":
      return { titulo: `Entrada na fazenda: ${rotuloDe(ROTULO_ENTRADA, m.entradaTipo ?? "", "Entrada")}`, detalhe: `${n} direto no lote` };
    case "chegada":
      return { titulo: "Chegaram ao lote", detalhe: `${n} vindos de ${lote(m.origem)} (${local(m.origem)})` };
    case "partida":
      return { titulo: "Saíram do lote", detalhe: `${n} para ${lote(m.destino)} (${local(m.destino)})` };
    case "local":
      return { titulo: "Mudança de local", detalhe: `${n}: ${local(m.origem)} → ${local(m.destino)}` };
    case "saida":
      return { titulo: `Saída do rebanho: ${rotuloDe(ROTULO_SAIDA, m.statusSaida ?? "", "Saída")}`, detalhe: n };
  }
}

/** Códigos dos animais da movimentação: "BOI-001, BOI-002 e mais 3". */
export function codigosTexto(m: Pick<MovimentacaoDoLote, "codigos" | "maisCodigos">): string {
  const base = m.codigos.join(", ");
  return m.maisCodigos > 0 ? `${base} e mais ${m.maisCodigos}` : base;
}

/** Linha de dados do cabeçalho: "Formado em 01/10/2026". */
export const textoFormacao = (iso: string) => `Formado em ${data(iso)}`;
