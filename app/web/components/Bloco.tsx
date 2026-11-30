import type { ReactNode } from "react";
import Link from "next/link";
import Recolhivel from "./Recolhivel";

/** verMais: link no fim do painel para a página do assunto, com todas as informações. */
type Props = { titulo: string; descricao: string; nota?: string; recolhivel?: boolean; verMais?: { href: string; rotulo: string }; children: ReactNode };

export default function Bloco({ titulo, descricao, nota, recolhivel = false, verMais, children }: Props) {
  const link = verMais ? (
    <p className="bloco-ver-mais">
      <Link href={verMais.href} className="link-acao">
        {verMais.rotulo} →
      </Link>
    </p>
  ) : null;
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
        {link}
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
      {link}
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
