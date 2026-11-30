import Link from "next/link";
import Icone from "../Icone";
import type { CardTopo } from "../../lib/painel.ts";

const ESTADO = { ok: { texto: "Em dia", sinal: "✓" }, atencao: { texto: "Atenção", sinal: "!" } } as const;

// Card de indicador do topo (visual novo): ícone num quadrado verde claro, valor grande e, no
// lugar do "vs. período anterior" (D8), a etiqueta de estado do semáforo com a frase (D1).
// A cor nunca vem sozinha: a etiqueta tem o sinal e o texto. O card inteiro leva ao assunto.
export default function CardKpi({ card }: { card: CardTopo }) {
  const { valor, estado } = card;
  return (
    <Link href={card.href} className="kpi" data-estado={estado ?? undefined}>
      <span className="kpi-topo">
        <span className="kpi-icone">
          <Icone nome={card.icone} tamanho={22} />
        </span>
        <h3 className="kpi-rotulo">{card.rotulo}</h3>
      </span>
      {valor.valor === null ? (
        <span className="kpi-valor" role="img" aria-label="sem dado">
          —
        </span>
      ) : (
        <span className="kpi-valor" data-negativo={valor.negativo || undefined}>
          {valor.valor}
        </span>
      )}
      {valor.aux ? <span className="kpi-aux">{valor.aux}</span> : null}
      {estado ? (
        <span className="kpi-estado">
          <span className={`kpi-etiqueta kpi-etiqueta-${estado}`}>
            <span aria-hidden="true">{ESTADO[estado].sinal}</span> {ESTADO[estado].texto}
          </span>
          {card.frase ? <span className="kpi-frase">{card.frase}</span> : null}
        </span>
      ) : null}
      {valor.fazendaToda ? <span className="etiqueta-fazenda-toda">Fazenda toda</span> : null}
    </Link>
  );
}
