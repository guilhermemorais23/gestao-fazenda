import Icone, { ICONE_ESPECIE } from "../Icone";
import { numero } from "../../lib/formato.ts";
import { rebanhoVisivel } from "../../lib/painel.ts";
import type { Especie } from "../../lib/tipos.ts";

type Item = { rotulo: string; quantidade: number; especie?: Especie };

// Composição do rebanho (D4): no lugar da rosca, uma lista grande com a marca de cor, o número e
// a %. Sem barra nem rosca: a regra do projeto é gráfico só de linha.
export default function ListaRebanho({ itens }: { itens: Item[] }) {
  const total = itens.reduce((s, i) => s + i.quantidade, 0);
  if (total === 0) return <p className="lista-vazia">Nenhum animal ativo com esses filtros.</p>;
  return (
    <ul className="lista-rebanho">
      {rebanhoVisivel(itens).map((i) => (
        <li key={i.rotulo}>
          <span className="rebanho-rotulo">
            <span className={`rebanho-marca rebanho-marca-${i.especie ?? "outra"}`} aria-hidden="true">
              {i.especie ? <Icone nome={ICONE_ESPECIE[i.especie]} tamanho={18} /> : null}
            </span>
            {i.rotulo}
          </span>
          <span className="rebanho-num">{numero(i.quantidade)}</span>
          <span className="rebanho-fatia">{Math.round((i.quantidade / total) * 100)}% do rebanho</span>
        </li>
      ))}
    </ul>
  );
}
