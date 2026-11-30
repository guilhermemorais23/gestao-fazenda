import { larguras } from "../../lib/financeiro.ts";
import { moeda } from "../../lib/formato.ts";

type Props = { itens: { categoria: string; valorCentavos: number; lancamentos: number }[]; tipo: "receita" | "despesa"; vazio: string };

// Despesas ou receitas por categoria (spec 13.5): uma barra por categoria, a maior ocupa a trilha toda.
// Só uma série por bloco (uma cor); o valor vai escrito ao lado, então a barra é só apoio visual.
export default function BarrasCategoria({ itens, tipo, vazio }: Props) {
  if (itens.length === 0) return <p className="lista-vazia">{vazio}</p>;
  const l = larguras(itens.map((i) => i.valorCentavos));
  return (
    <ul className="barras-categoria">
      {itens.map((i, n) => (
        <li key={i.categoria} className="barra-categoria">
          <div className="barra-categoria-texto">
            <span>{i.categoria}</span>
            <span className="valor-dado">{moeda(i.valorCentavos)}</span>
          </div>
          <div className="barra-categoria-trilha" aria-hidden="true">
            <span className={`barra-categoria-cheia barra-${tipo}`} style={{ width: `${l[n]}%` }} />
          </div>
          <span className="sr-only">{i.lancamentos === 1 ? "1 lançamento" : `${i.lancamentos} lançamentos`}</span>
        </li>
      ))}
    </ul>
  );
}
