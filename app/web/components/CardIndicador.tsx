import type { ValorCard } from "../lib/dashboard.ts";

type Props = { titulo: string; dica: string; valor: ValorCard };

export default function CardIndicador({ titulo, dica, valor }: Props) {
  return (
    <article className="card">
      <h3>{titulo}</h3>
      {valor.valor === null ? (
        <p className="card-valor" role="img" aria-label="sem dado">
          —
        </p>
      ) : (
        <p className="card-valor" data-negativo={valor.negativo || undefined}>
          {valor.valor}
        </p>
      )}
      {valor.aux ? <p className="card-aux">{valor.aux}</p> : null}
      {valor.fazendaToda ? <p className="etiqueta-fazenda-toda">Fazenda toda</p> : null}
      <p className="card-dica">{dica}</p>
    </article>
  );
}
