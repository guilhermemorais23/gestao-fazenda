"use client";

import type { MouseEvent, ReactNode } from "react";

type Props = { className?: string; aberto?: boolean; resumo: ReactNode; children: ReactNode };

// <details> que abre e fecha sem a tela pular: ao fechar um painel comprido a página encolhe e
// o navegador puxa a tela para cima. Aqui o título clicado fica no mesmo lugar da tela.
export default function Recolhivel({ className, aberto = false, resumo, children }: Props) {
  function manterNoLugar(e: MouseEvent<HTMLElement>) {
    const titulo = e.currentTarget;
    const antes = titulo.getBoundingClientRect().top;
    // Depois do navegador abrir/fechar, corrige a rolagem pela diferença.
    requestAnimationFrame(() => {
      const depois = titulo.getBoundingClientRect().top;
      if (Math.abs(depois - antes) > 1) window.scrollBy({ top: depois - antes, behavior: "instant" });
    });
  }

  return (
    <details className={className} open={aberto || undefined}>
      <summary onClick={manterNoLugar}>{resumo}</summary>
      {children}
    </details>
  );
}
