import { dataCurta, prazo } from "../../lib/formato.ts";
import type { Alerta } from "../../lib/tipos.ts";

const STATUS = { novo: "Novo", visto: "Visto" } as const;

export default function ListaAlertas({ itens }: { itens: Alerta[] }) {
  if (itens.length === 0) return <p className="lista-vazia">Nenhum alerta em aberto.</p>;
  return (
    <ul className="lista">
      {itens.map((a) => {
        // Prazo de até 7 dias (ou vencido) ganha destaque âmbar, sempre com o texto do prazo.
        const urgente = a.diasParaPrazo !== null && a.diasParaPrazo <= 7;
        return (
          <li key={a.id} className="item-alerta">
            <div className="item-linha item-linha-etiqueta">
              <strong>{a.titulo}</strong>
              <span className={`etiqueta etiqueta-${a.status}`}>{STATUS[a.status]}</span>
            </div>
            <p className="item-meta">
              <span className={urgente ? "prazo-urgente" : undefined}>
                {prazo(a.diasParaPrazo)}
                {a.dataPrevista ? ` (${dataCurta(a.dataPrevista)})` : ""}
              </span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
