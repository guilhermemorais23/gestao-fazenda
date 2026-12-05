"use client";

import { useEffect, useRef } from "react";
import { PARAM_CRIADO, chaveRascunho, chaveTela, chaveVolta, restaurar } from "../../lib/rascunho.ts";

function ler(chave: string): string | null {
  try {
    return window.sessionStorage.getItem(chave);
  } catch {
    return null;
  }
}
function gravar(chave: string, valor: string | null) {
  try {
    if (valor === null) window.sessionStorage.removeItem(chave);
    else window.sessionStorage.setItem(chave, valor);
  } catch {
    // Navegador sem sessionStorage (aba anônima bloqueada etc.): só não guarda o rascunho.
  }
}

/** Antes de ir ao cadastro pelo "+": marca a volta (o campo que vai receber o item novo). */
export function marcarVolta(campo: string) {
  gravar(chaveVolta(chaveTela(window.location.pathname, window.location.search)), JSON.stringify({ campo }));
}

// v1.1.2: guarda o que está preenchido e, na volta do "+", devolve tudo e escolhe o item criado.
// parte: nome do pedaço do estado (um formulário pode ter mais de um, ex.: "valores" e "linhas").
// mapa: quando o nome do campo na tela difere da chave do estado (ex.: loteDestinoId -> lote).
export function useRascunho<T extends object>(valores: T, setValores: (v: T) => void, parte = "valores", mapa: Record<string, string> = {}) {
  const pronto = useRef(false);

  useEffect(() => {
    const tela = chaveTela(window.location.pathname, window.location.search);
    const volta = ler(chaveVolta(tela));
    const guardado = ler(chaveRascunho(tela, parte));
    if (volta && guardado) {
      let campo: string | null = null;
      let dados: unknown = null;
      try {
        const v = JSON.parse(volta) as { campo?: unknown };
        campo = typeof v.campo === "string" ? (mapa[v.campo] ?? v.campo) : null;
        dados = JSON.parse(guardado);
      } catch {
        dados = null;
      }
      const criado = new URLSearchParams(window.location.search).get(PARAM_CRIADO);
      if (Array.isArray(valores)) {
        if (Array.isArray(dados)) setValores(dados as T);
      } else setValores(restaurar(valores, dados, campo, criado));
      // As outras partes do mesmo formulário leem a marca neste mesmo ciclo; depois ela some.
      setTimeout(() => gravar(chaveVolta(tela), null), 0);
    } else if (!volta) {
      gravar(chaveRascunho(tela, parte), null);
    }
    pronto.current = true;
    // Só ao abrir a tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!pronto.current) return;
    gravar(chaveRascunho(chaveTela(window.location.pathname, window.location.search), parte), JSON.stringify(valores));
  }, [valores, parte]);
}
