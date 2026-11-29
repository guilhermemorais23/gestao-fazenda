import { kg } from "../../lib/formato.ts";
import type { Dashboard } from "../../lib/tipos.ts";

type Props = { itens: Dashboard["blocos"]["estoqueCritico"] };

export default function ListaEstoque({ itens }: Props) {
  if (itens.length === 0) return <p className="lista-vazia">Nenhum produto abaixo do mínimo.</p>;
  return (
    <ul className="lista lista-estoque">
      {itens.map((p) => {
        const nivel = p.minimoKg > 0 ? Math.min(100, Math.max(0, (p.saldoKg / p.minimoKg) * 100)) : 0;
        return (
          <li key={p.id} className="item-estoque">
            <div className="item-linha">
              <strong>{p.nome}</strong>
              <span className="etiqueta etiqueta-alerta">
                <span aria-hidden="true">! </span>Abaixo do mínimo
              </span>
            </div>
            <div
              className="medidor"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={p.minimoKg}
              aria-valuenow={p.saldoKg}
              aria-label={`${p.nome}: saldo ${kg(p.saldoKg)} de um mínimo de ${kg(p.minimoKg)}`}
            >
              <span className="medidor-cheio" style={{ width: `${nivel}%` }} />
            </div>
            <p className="item-meta">
              Saldo <strong>{kg(p.saldoKg)}</strong> · mínimo {kg(p.minimoKg)} · faltam {kg(p.faltaKg)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
