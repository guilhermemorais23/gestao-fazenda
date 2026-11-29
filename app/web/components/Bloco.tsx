import type { ReactNode } from "react";

type Props = { titulo: string; descricao: string; nota?: string; children: ReactNode };

export default function Bloco({ titulo, descricao, nota, children }: Props) {
  return (
    <section className="bloco">
      <header className="bloco-cabecalho">
        <h3>{titulo}</h3>
        <p className="bloco-descricao">{descricao}</p>
      </header>
      {nota ? <p className="bloco-nota">{nota}</p> : null}
      {children}
    </section>
  );
}

/** Conteúdo do bloco quando não há o que mostrar (API fora do ar ou filtro vazio). */
export function SemDados({ texto }: { texto: string }) {
  return (
    <div className="bloco-vazio">
      <p>{texto}</p>
    </div>
  );
}
