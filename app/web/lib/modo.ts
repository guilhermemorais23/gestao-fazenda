// Parte 11: modo da fazenda (a do cliente ou a demonstração). Puro: roda no Node nos testes.
// O cookie fazenda_modo é HttpOnly (a API grava); o navegador só sabe o modo pelo
// data-modo do <body>, que o layout escreve a partir de /api/sessao.

import type { ModoFazenda } from "./tipos.ts";

export const COOKIE_MODO = "fazenda_modo";
/** Cabeçalho da trava D7: a API recusa (409) a escrita se ele for diferente do cookie. */
export const CABECALHO_MODO = "x-fazenda-modo";

export const TEXTO_FAIXA_DEMO = "Demonstração: você está vendo dados de exemplo. O que mudar aqui volta ao original toda noite.";
export const ROTULO_VOLTAR = "Voltar para minha fazenda";
export const ROTULO_VER_DEMO = "Ver demonstração";
export const ERRO_TROCA = "Não foi possível trocar de modo agora. Tente de novo.";

/** Só "demo" é demo; qualquer outro valor (ou nenhum) é a fazenda do cliente (padrão fechado). */
export function lerModo(valor: unknown): ModoFazenda {
  return valor === "demo" ? "demo" : "cliente";
}

/** Modo escrito no <body>: null quando não há sessão (login), e aí o cabeçalho não vai. */
export function modoDoBody(valor: string | undefined | null): ModoFazenda | null {
  return valor === "demo" || valor === "cliente" ? valor : null;
}

/** Cabeçalhos de uma escrita em JSON pelo navegador, com o modo da página (trava D7). */
export function cabecalhosEscrita(modo: ModoFazenda | null): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (modo) h[CABECALHO_MODO] = modo;
  return h;
}

/** Depois de trocar: ao ligar a demo fica na mesma tela; ao voltar, vai para a Visão geral. */
export function destinoAposTroca(para: ModoFazenda): string | null {
  return para === "cliente" ? "/" : null;
}

/** Cookie que o servidor do Next repassa à API: só os dois nomes conhecidos, nada mais. */
export function cabecalhoCookie(sessao: string | undefined, modo: string | undefined): string | null {
  const partes: string[] = [];
  if (sessao) partes.push(`fazenda_sessao=${sessao}`);
  if (modo === "demo" || modo === "cliente") partes.push(`${COOKIE_MODO}=${modo}`);
  return partes.length ? partes.join("; ") : null;
}
