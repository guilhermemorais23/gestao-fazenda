"use client";

import { useState, useTransition } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ERRO_TROCA, destinoAposTroca } from "../../lib/modo.ts";
import type { ModoFazenda } from "../../lib/tipos.ts";

/**
 * Troca de modo (Parte 11, D6): POST /api/modo e a página é refeita pelo servidor (o cookie
 * HttpOnly muda na resposta). Ao voltar para a fazenda do cliente, vai para a Visão geral.
 * Usada pela chave da barra lateral, pela faixa amarela e pelos botões "Ver demonstração".
 */
export function useTrocarModo() {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, iniciar] = useTransition();

  async function trocar(para: ModoFazenda) {
    if (enviando || atualizando) return;
    setEnviando(true);
    setErro(null);
    let ok = false;
    try {
      const r = await fetch("/api/modo", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ modo: para }),
      });
      if (r.status === 401) {
        router.replace("/login");
        return;
      }
      ok = r.ok;
      if (!ok) setErro(ERRO_TROCA);
    } catch {
      setErro(ERRO_TROCA);
    } finally {
      setEnviando(false);
    }
    if (!ok) return;
    const destino = destinoAposTroca(para);
    iniciar(() => {
      if (destino) router.push(destino);
      // Refaz também o layout (barra lateral, faixa e o data-modo do <body>).
      router.refresh();
    });
  }

  return { trocar, pendente: enviando || atualizando, erro };
}

type Props = { para: ModoFazenda; className: string; children: ReactNode };

/** Botão "Ver demonstração" / "Voltar para minha fazenda", com a mensagem de erro ao lado. */
export default function BotaoModo({ para, className, children }: Props) {
  const { trocar, pendente, erro } = useTrocarModo();
  return (
    <>
      <button type="button" className={className} onClick={() => void trocar(para)} disabled={pendente} aria-busy={pendente || undefined}>
        {pendente ? "Abrindo…" : children}
      </button>
      {erro ? (
        <p className="troca-modo-erro" role="alert">
          {erro}
        </p>
      ) : null}
    </>
  );
}
