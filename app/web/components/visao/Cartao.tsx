import type { ReactNode } from "react";

// Cartão branco dos painéis da Visão geral: título à esquerda e, à direita, pílula, seletor ou link.
export default function Cartao({ titulo, id, extra, className, children }: { titulo: string; id: string; extra?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={className ? `vg-painel ${className}` : "vg-painel"} aria-labelledby={id}>
      <header className="vg-painel-topo">
        <h2 id={id}>{titulo}</h2>
        {extra ? <div className="vg-painel-extra">{extra}</div> : null}
      </header>
      {children}
    </section>
  );
}
