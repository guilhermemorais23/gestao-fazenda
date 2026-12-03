// Alertas no visual novo (Parte 12): abas e cards por status, seletor de tipo e o ícone/tom de cada
// alerta. Funções puras, testadas no Node. O filtro continua o mesmo da Parte 8 (?status=&tipo=,
// lido por lerFiltrosAlertas em lib/manejo.ts e aplicado pela API).
import { etiquetaDoAlerta } from "./painel.ts";
import type { EtiquetaAlerta, NomeIcone } from "./painel.ts";
import type { AlertaCompleto, StatusAlerta } from "./tipos.ts";

export type FiltroStatusAlerta = "abertos" | StatusAlerta | "todos";
export type FiltrosAlertas = { status: string; tipo: string | null };
export type TomAlerta = "verde" | "azul" | "amarelo" | "laranja" | "vermelho";

/** "/alertas?status=novo&tipo=vacina" ("abertos" é o padrão e fica fora da URL). */
export function hrefAlertas(f: FiltrosAlertas): string {
  const q = new URLSearchParams();
  if (f.status && f.status !== "abertos") q.set("status", f.status);
  if (f.tipo) q.set("tipo", f.tipo);
  const t = q.toString();
  return t ? `/alertas?${t}` : "/alertas";
}

export type AbaAlertas = { valor: FiltroStatusAlerta; rotulo: string; n: number };

/** Abas Abertos / Novos / Vistos / Resolvidos / Todos com a contagem da API (todos os tipos). */
export function abasAlertas(contagem: Partial<Record<StatusAlerta, number>>): AbaAlertas[] {
  const novo = contagem.novo ?? 0;
  const visto = contagem.visto ?? 0;
  const resolvido = contagem.resolvido ?? 0;
  return [
    { valor: "abertos", rotulo: "Abertos", n: novo + visto },
    { valor: "novo", rotulo: "Novos", n: novo },
    { valor: "visto", rotulo: "Vistos", n: visto },
    { valor: "resolvido", rotulo: "Resolvidos", n: resolvido },
    { valor: "todos", rotulo: "Todos", n: novo + visto + resolvido },
  ];
}

/** Tom do card de cada status: novo pede atenção, visto está em andamento, resolvido está ok. */
export const TOM_STATUS_ALERTA: Record<StatusAlerta, TomAlerta> = { novo: "laranja", visto: "azul", resolvido: "verde" };
export const ICONE_STATUS_ALERTA: Record<StatusAlerta, NomeIcone> = { novo: "sino", visto: "olho", resolvido: "tarefa" };

const TOM_DO_ASSUNTO: Record<EtiquetaAlerta["chave"], TomAlerta> = {
  estoque: "laranja",
  manejo: "verde",
  pesagem: "azul",
  reproducao: "amarelo",
  tarefa: "azul",
  financeiro: "vermelho",
  outro: "amarelo",
};

export type VisualAlerta = { icone: NomeIcone; tom: TomAlerta; assunto: string };

/** Ícone, tom e assunto ("Estoque", "Manejo"...) pelo tipo do alerta; tipo desconhecido vira "Outro". */
export function visualDoAlerta(tipo: string): VisualAlerta {
  const e = etiquetaDoAlerta(tipo);
  return { icone: e.icone, tom: TOM_DO_ASSUNTO[e.chave], assunto: e.rotulo };
}

/** Alerta aberto com prazo vencido: a data aparece em destaque. Resolvido nunca está atrasado. */
export function alertaAtrasado(a: Pick<AlertaCompleto, "status" | "diasParaPrazo">): boolean {
  return a.status !== "resolvido" && a.diasParaPrazo !== null && a.diasParaPrazo < 0;
}

export type OpcaoTipoAlerta = { valor: string; rotulo: string; href: string };

/** Opções do seletor de tipo ("Todos os tipos" primeiro), cada uma com o endereço pronto (mantém o status). */
export function opcoesTipoAlerta(tipos: readonly { valor: string; rotulo: string }[], f: FiltrosAlertas): OpcaoTipoAlerta[] {
  return [{ valor: "", rotulo: "Todos os tipos", href: hrefAlertas({ ...f, tipo: null }) }, ...tipos.map((t) => ({ valor: t.valor, rotulo: t.rotulo, href: hrefAlertas({ ...f, tipo: t.valor }) }))];
}
