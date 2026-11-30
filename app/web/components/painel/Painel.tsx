import type { ReactNode } from "react";
import Link from "next/link";
import Icone from "../Icone";
import type { NomeIcone } from "../../lib/painel.ts";

type Props = {
  titulo: string;
  icone: NomeIcone;
  descricao?: string;
  nota?: string;
  /** Link no canto do painel ("Ver detalhes", "Ver todas") para a página do assunto. */
  link?: { href: string; rotulo: string };
  children: ReactNode;
};

// Painel aberto do Dashboard (visual novo): título com ícone, link para o assunto e o conteúdo.
export default function Painel({ titulo, icone, descricao, nota, link, children }: Props) {
  return (
    <section className="painel">
      <header className="painel-cabecalho">
        <span className="kpi-icone painel-icone">
          <Icone nome={icone} tamanho={18} />
        </span>
        <div className="painel-titulos">
          <h3>{titulo}</h3>
          {descricao ? <p className="painel-descricao">{descricao}</p> : null}
        </div>
        {link ? (
          <Link href={link.href} className="link-acao painel-link">
            {link.rotulo} →
          </Link>
        ) : null}
      </header>
      {nota ? <p className="bloco-nota">{nota}</p> : null}
      {children}
    </section>
  );
}
