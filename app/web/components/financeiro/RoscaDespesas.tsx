import { fatiasDespesas } from "../../lib/financeiroPainel.ts";
import { moeda } from "../../lib/formato.ts";
import { reaisInteiros } from "../../lib/painel.ts";

const R = 70;
const ESPESSURA = 26;
const VOLTA = 2 * Math.PI * R;

// Despesas por categoria em rosca (autorizada pelo usuário nesta tela), no mesmo desenho da rosca
// da Visão geral: o total no centro e a legenda com bolinha, nome e %. Cinco verdes, do escuro ao
// claro; a legenda traz os números (a cor não fica sozinha).
export default function RoscaDespesas({ itens }: { itens: readonly { categoria: string; valorCentavos: number }[] }) {
  const { total, fatias } = fatiasDespesas(itens);
  if (total === 0) return <p className="lista-vazia">Nenhuma despesa no período.</p>;
  const leitura = fatias.map((f) => `${f.rotulo} ${moeda(f.quantidade)} (${f.pct}%)`).join("; ");
  return (
    <div className="rosca fin-rosca">
      <svg viewBox="0 0 200 200" className="rosca-svg" role="img" aria-label={`Despesas: ${moeda(total)} no total. ${leitura}.`}>
        <circle cx="100" cy="100" r={R} className="rosca-fundo" strokeWidth={ESPESSURA} fill="none" />
        {fatias.map((f, i) => {
          const comprimento = ((f.fimGraus - f.inicioGraus) / 360) * VOLTA;
          const fio = fatias.length > 1 ? Math.min(2, comprimento / 2) : 0;
          return (
            <circle
              key={f.rotulo}
              cx="100"
              cy="100"
              r={R}
              fill="none"
              strokeWidth={ESPESSURA}
              className={`rosca-fatia fin-fatia-${i + 1}`}
              strokeDasharray={`${Math.max(0, comprimento - fio).toFixed(2)} ${VOLTA.toFixed(2)}`}
              strokeDashoffset={(-(f.inicioGraus / 360) * VOLTA).toFixed(2)}
              transform="rotate(-90 100 100)"
            >
              <title>{`${f.rotulo}: ${moeda(f.quantidade)} (${f.pct}%)`}</title>
            </circle>
          );
        })}
        <text x="100" y="98" textAnchor="middle" className="fin-rosca-total">
          {reaisInteiros(total)}
        </text>
        <text x="100" y="120" textAnchor="middle" className="rosca-rotulo">
          Total
        </text>
      </svg>
      <ul className="rosca-legenda">
        {fatias.map((f, i) => (
          <li key={f.rotulo}>
            <span className={`bolinha fin-fatia-${i + 1}`} aria-hidden="true" />
            <span className="rosca-legenda-nome">{f.rotulo}</span>
            <span className="rosca-legenda-num" title={moeda(f.quantidade)}>
              {f.pct}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
