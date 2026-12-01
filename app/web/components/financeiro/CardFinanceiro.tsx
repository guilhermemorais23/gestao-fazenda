import Link from "next/link";
import Pilula from "../visao/Pilula";
import IconeFinanceiro from "./IconeFinanceiro";
import type { CardFinanceiro as Card } from "../../lib/financeiroPainel.ts";

// Card do topo do Financeiro (como na imagem): ícone num quadrado de cor clara, título, valor e,
// embaixo, a pílula de variação (ou uma nota curta). O card leva à lista já filtrada.
export default function CardFinanceiro({ card }: { card: Card }) {
  return (
    <Link href={card.href} className={`fin-card fin-card-${card.chave}`}>
      <span className={`fin-card-icone fin-tom-${card.tom}`}>
        <IconeFinanceiro nome={card.icone} tamanho={22} />
      </span>
      <span className="fin-card-textos">
        <span className="fin-card-titulo">{card.titulo}</span>
        <span className="fin-card-valor" data-negativo={card.negativo || undefined}>
          {card.valor}
        </span>
        {card.variacao ? <Pilula v={card.variacao} /> : card.nota ? <span className="fin-card-nota">{card.nota}</span> : null}
      </span>
    </Link>
  );
}
