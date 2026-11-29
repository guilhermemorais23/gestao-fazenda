import { dataCurta, kg, moeda } from "../../lib/formato.ts";
import type { Atividade } from "../../lib/tipos.ts";

export default function ListaAtividades({ itens }: { itens: Atividade[] }) {
  if (itens.length === 0) return <p className="lista-vazia">Nenhuma atividade com esses filtros.</p>;
  return (
    <ol className="lista">
      {itens.map((a, i) => {
        const detalhes = [
          a.loteNome,
          a.pesoMedioKg !== null ? `média ${kg(a.pesoMedioKg)}` : null,
          a.valorCentavos !== null ? moeda(a.valorCentavos) : null,
        ].filter(Boolean);
        return (
          <li key={`${a.data}-${a.tipo}-${i}`} className="item-atividade">
            <time dateTime={a.data} className="item-data">
              {dataCurta(a.data)}
            </time>
            <div>
              <p>{a.descricao}</p>
              {detalhes.length ? <p className="item-meta">{detalhes.join(" · ")}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
