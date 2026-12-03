import type { ReactNode } from "react";
import BotaoVoltar from "../BotaoVoltar";
import "./visual.css";

type Props = {
  titulo: string;
  subtitulo?: ReactNode;
  /** Botões/links à direita do título (descem para baixo dele no celular). */
  acoes?: ReactNode;
  /** Destino do "← Voltar" quando não há tela anterior no histórico (padrão: Dashboard). */
  voltarHref?: string;
};

// Cabeçalho das telas de lista do visual novo: ← Voltar, título, subtítulo e ações.
export default function CabecalhoTela({ titulo, subtitulo, acoes, voltarHref }: Props) {
  return (
    <>
      <BotaoVoltar href={voltarHref} />
      <header className="cabecalho vn-cabecalho">
        <div className="vn-cabecalho-textos">
          <h1>{titulo}</h1>
          {subtitulo ? <p className="cabecalho-subtitulo">{subtitulo}</p> : null}
        </div>
        {acoes ? <div className="vn-cabecalho-acoes">{acoes}</div> : null}
      </header>
    </>
  );
}
