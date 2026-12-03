import type { ReactNode } from "react";
import Link from "next/link";
import Trilha from "./Trilha";
import type { ItemTrilha } from "./Trilha";
import "./visual.css";

type Props = {
  trilha: ItemTrilha[];
  /** Link fixo de voltar (ex.: { href: "/estoque", rotulo: "Voltar para o estoque" }). */
  voltar: { href: string; rotulo: string };
  titulo: string;
  /** Texto ou nós inline (links), dentro de um <p>. */
  subtitulo?: ReactNode;
};

// Cabeçalho dos formulários no visual novo. Use com <div className="pagina pagina-form vn-form">.
export default function CabecalhoForm({ trilha, voltar, titulo, subtitulo }: Props) {
  return (
    <>
      <Trilha itens={trilha} />
      <p className="vn-voltar">
        <Link href={voltar.href} className="link-acao">
          ← {voltar.rotulo}
        </Link>
      </p>
      <header className="cabecalho vn-cabecalho">
        <div className="vn-cabecalho-textos">
          <h1>{titulo}</h1>
          {subtitulo ? <p className="cabecalho-subtitulo">{subtitulo}</p> : null}
        </div>
      </header>
    </>
  );
}
