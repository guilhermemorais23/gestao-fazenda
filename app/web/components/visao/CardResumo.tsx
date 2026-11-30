import Link from "next/link";
import Icone from "../Icone";
import Pilula from "./Pilula";
import type { CardResumo as Card } from "../../lib/painel.ts";

// "67 animais" -> número grande e a unidade menor (como na imagem); "R$ 2.983" fica inteiro.
function ValorComUnidade({ texto }: { texto: string }) {
  const m = /^([\d.,−-]+) (\p{L}.*)$/u.exec(texto);
  if (!m) return <>{texto}</>;
  return (
    <>
      {m[1]} <span className="vg-card-unidade">{m[2]}</span>
    </>
  );
}

// Card do topo: ícone num quadrado de cor clara, título, valor grande e a pílula de variação.
// O card inteiro leva à tela do assunto.
export default function CardResumo({ card }: { card: Card }) {
  return (
    <Link href={card.href} className={`vg-card vg-card-${card.tom}`}>
      <span className={`vg-card-icone tom-${card.tom}`}>
        <Icone nome={card.icone} tamanho={24} />
      </span>
      <span className="vg-card-textos">
        <span className="vg-card-titulo">{card.titulo}</span>
        {card.valor === null ? (
          <span className="vg-card-valor" role="img" aria-label="sem dado">
            —
          </span>
        ) : (
          <span className="vg-card-valor" data-negativo={card.negativo || undefined}>
            <ValorComUnidade texto={card.valor} />
          </span>
        )}
      </span>
      <Pilula v={card.variacao} comLegenda />
    </Link>
  );
}
