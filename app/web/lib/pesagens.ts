// Pesagem manual (Parte 5): formulário -> JSON, avisos de discrepância (D2), links e textos.
// Funções puras. A API confere tudo (animal ativo, data, um por dia, limite da espécie) e grava
// tudo ou nada; aqui só se monta o pedido e se lê a resposta.
import { codigoValido, numeroBR, rotuloDe } from "./animais.ts";
import { montarQueryEm } from "./filtros.ts";
import type { Filtros } from "./filtros.ts";

/** Mesmos limites da API (LIMITES_PESAGEM). */
export const LIMITES_PESAGEM = { itens: 200, equipamento: 60, responsavel: 60, observacao: 500, motivo: 200 } as const;

/** Rótulos de app/api/src/regras.mjs (TIPOS_PESAGEM); "rotina" é o nome antigo de acompanhamento. */
const ROTULO_TIPO_PESAGEM: Record<string, string> = {
  entrada: "Entrada",
  acompanhamento: "Acompanhamento",
  rotina: "Acompanhamento",
  pre_venda: "Pré-venda",
  saida: "Saída",
  outro: "Outro",
};

export function rotuloTipoPesagem(tipo: string): string {
  return rotuloDe(ROTULO_TIPO_PESAGEM, tipo, tipo);
}

export type ValoresPesagem = { data: string; tipo: string; equipamento: string; responsavel: string; observacao: string };
/** Um animal na tela: peso vazio = não pesado (fica fora do pedido). */
export type LinhaPesagem = { codigo: string; peso: string };

export const CAMPOS_FORM_PESAGEM = ["data", "tipo", "itens", "equipamento", "responsavel", "observacao"] as const;

const vazioNull = (v: string): string | null => (v.trim() === "" ? null : v.trim());

export function contarPesados(linhas: readonly LinhaPesagem[]): number {
  return linhas.filter((l) => l.peso.trim() !== "").length;
}

/**
 * Corpo do POST /api/pesagens. "412,5" -> 412.5; o que não for número vai como texto para a
 * API recusar com a mensagem dela. confirmar = D2 ("Confirmar mesmo assim").
 */
export function corpoDaPesagem(v: ValoresPesagem, linhas: readonly LinhaPesagem[], confirmar = false): Record<string, unknown> {
  const corpo: Record<string, unknown> = {
    data: vazioNull(v.data),
    tipo: vazioNull(v.tipo),
    equipamento: vazioNull(v.equipamento),
    responsavel: vazioNull(v.responsavel),
    observacao: vazioNull(v.observacao),
    itens: linhas.filter((l) => l.peso.trim() !== "").map((l) => ({ codigo: l.codigo, pesoKg: numeroBR(l.peso) })),
  };
  if (confirmar) corpo.confirmarDiscrepancia = true;
  return corpo;
}

/** Avisos do 409 ({ avisos: { "BOI-001": "..." } }); só textos, sem protótipo. */
export function avisosDaResposta(json: unknown): Record<string, string> {
  const saida: Record<string, string> = Object.create(null);
  if (!json || typeof json !== "object") return saida;
  const mapa = (json as { avisos?: unknown }).avisos;
  if (!mapa || typeof mapa !== "object" || Array.isArray(mapa)) return saida;
  for (const [codigo, msg] of Object.entries(mapa)) if (typeof msg === "string") saida[codigo] = msg;
  return saida;
}

/** Só as pesagens válidas: a anulada (D3) fica na tabela mas sai do gráfico e do peso atual. */
export function pesagensValidas<T extends { anulada?: boolean }>(lista: readonly T[]): T[] {
  return lista.filter((p) => !p.anulada);
}

/** ?animal= da tela Registrar pesagem: um código válido ou null (a tela mostra a escolha do animal). */
export function lerAnimalDaUrl(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const c = v.trim();
  return codigoValido(c) ? c : null;
}

export function hrefRegistrarPesagem(codigo?: string): string {
  return codigo ? `/pesagens/registrar?animal=${encodeURIComponent(codigo)}` : "/pesagens/registrar";
}

export function hrefPesarLote(id: number): string {
  return `/lotes/${encodeURIComponent(String(id))}/pesar`;
}

/** Depois de pesar um animal: a aba Pesagens da ficha, com o aviso. */
export function hrefDepoisDaPesagem(codigo: string): string {
  return `/animais/${encodeURIComponent(codigo)}?aba=pesagens&salvo=pesagem`;
}

export function hrefPesagens(f: Filtros): string {
  return montarQueryEm("/pesagens", f);
}

export function textoPesagensGravadas(n: number): string {
  return n === 1 ? "1 pesagem registrada." : `${n} pesagens registradas.`;
}
