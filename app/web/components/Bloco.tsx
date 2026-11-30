import type { ReactNode } from "react";
import Recolhivel from "./Recolhivel";

type Props = { titulo: string; descricao: string; nota?: string; recolhivel?: boolean; children: ReactNode };

export default function Bloco({ titulo, descricao, nota, recolhivel = false, children }: Props) {
  // Recolhível (Dashboard simples): fechado, vira um botão com o título; abre ao tocar.
  if (recolhivel) {
    return (
      <Recolhivel
        className="bloco bloco-recolhivel bloco-botao"
        resumo={
          <>
            <h3>{titulo}</h3>
            <span className="bloco-descricao">{descricao}</span>
          </>
        }
      >
        {nota ? <p className="bloco-nota">{nota}</p> : null}
        {children}
      </Recolhivel>
    );
  }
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
