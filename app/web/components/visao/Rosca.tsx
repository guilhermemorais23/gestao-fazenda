import Link from "next/link";
import { numero } from "../../lib/formato.ts";
import { fatiasRosca } from "../../lib/painel.ts";
import type { Especie } from "../../lib/tipos.ts";

type Item = { rotulo: string; quantidade: number; especie?: Especie };

const R = 70;
const ESPESSURA = 26;
const VOLTA = 2 * Math.PI * R;

// Composição do rebanho em rosca (autorizada pelo usuário para esta tela): o total no centro e a
// legenda com bolinha, espécie, número e %. A legenda traz todos os números (a cor não fica sozinha).
export default function Rosca({ itens }: { itens: Item[] }) {
  const { total, fatias } = fatiasRosca(itens);
  if (total === 0) return <p className="lista-vazia">Nenhum animal ativo com esses filtros.</p>;
  const leitura = fatias.map((f) => `${f.rotulo} ${numero(f.quantidade)} (${f.pct}%)`).join("; ");
  return (
    <div className="rosca">
      <svg viewBox="0 0 200 200" className="rosca-svg" role="img" aria-label={`Rebanho: ${numero(total)} animais. ${leitura}.`}>
        <circle cx="100" cy="100" r={R} className="rosca-fundo" strokeWidth={ESPESSURA} fill="none" />
        {fatias.map((f) => {
          const comprimento = ((f.fimGraus - f.inicioGraus) / 360) * VOLTA;
          // Um fio do fundo entre as fatias (só com mais de uma).
          const fio = fatias.length > 1 ? Math.min(2, comprimento / 2) : 0;
          return (
            <circle
              key={f.rotulo}
              cx="100"
              cy="100"
              r={R}
              fill="none"
              strokeWidth={ESPESSURA}
              className={`rosca-fatia cor-especie-${f.especie ?? "outra"}`}
              strokeDasharray={`${Math.max(0, comprimento - fio).toFixed(2)} ${VOLTA.toFixed(2)}`}
              strokeDashoffset={(-(f.inicioGraus / 360) * VOLTA).toFixed(2)}
              transform="rotate(-90 100 100)"
            >
              <title>{`${f.rotulo}: ${numero(f.quantidade)} (${f.pct}%)`}</title>
            </circle>
          );
        })}
        <text x="100" y="98" textAnchor="middle" className="rosca-total">
          {numero(total)}
        </text>
        <text x="100" y="122" textAnchor="middle" className="rosca-rotulo">
          Animais
        </text>
      </svg>
      <div className="rosca-lado">
        <ul className="rosca-legenda">
          {fatias.map((f) => (
            <li key={f.rotulo}>
              <span className={`bolinha cor-especie-${f.especie ?? "outra"}`} aria-hidden="true" />
              <span className="rosca-legenda-nome">{f.rotulo}</span>
              <span className="rosca-legenda-num">
                {numero(f.quantidade)} <span className="texto-suave">({f.pct}%)</span>
              </span>
            </li>
          ))}
        </ul>
        <Link href="/animais" className="link-acao rosca-link">
          Ver detalhes →
        </Link>
      </div>
    </div>
  );
}
