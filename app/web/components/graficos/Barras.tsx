import { proporcoes } from "../../lib/graficos.ts";
import { numero } from "../../lib/formato.ts";

type Props = { itens: { rotulo: string; valor: number }[]; unidade: string };

// Barras horizontais de uma série só (uma cor). A maior barra ocupa 85% da trilha
// para sobrar lugar ao número escrito na ponta.
const ALCANCE = 85;

export default function Barras({ itens, unidade }: Props) {
  const tamanhos = proporcoes(itens.map((i) => i.valor));
  const resumo = itens.map((i) => `${i.rotulo}: ${numero(i.valor)} ${unidade}`).join("; ");
  return (
    <div className="grafico-barras" role="img" aria-label={`Gráfico de barras. ${resumo}.`}>
      {itens.map((item, i) => {
        const largura = (tamanhos[i] * ALCANCE) / 100;
        return (
          <div className="barra-linha" key={item.rotulo}>
            <span className="barra-rotulo">{item.rotulo}</span>
            <svg className="barra-trilha" width="100%" height="28" aria-hidden="true">
              <title>{`${item.rotulo}: ${numero(item.valor)} ${unidade}`}</title>
              <line x1="0.5" x2="0.5" y1="0" y2="28" className="grafico-eixo" />
              {largura > 0 ? (
                <>
                  <rect x="0" y="6" width={`${largura}%`} height="16" rx="4" className="marca-serie-1" />
                  {/* Cobre o arredondado do lado da base: o lado do zero fica reto. */}
                  <rect x="0" y="6" width={`${largura / 2}%`} height="16" className="marca-serie-1" />
                </>
              ) : null}
              <text x={`${largura}%`} dx="8" y="19" className="grafico-valor">
                {numero(item.valor)}
              </text>
            </svg>
          </div>
        );
      })}
    </div>
  );
}
