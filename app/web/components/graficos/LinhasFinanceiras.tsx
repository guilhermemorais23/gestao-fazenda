import { caminhoDaLinha, marcas, partesDoEixo, pontosDaLinha, tetoRedondo } from "../../lib/graficos.ts";
import type { Area } from "../../lib/graficos.ts";
import { data, dataCurta, mesAno, mesCurto, moeda, moedaCompacta } from "../../lib/formato.ts";
import type { BarraFinanceira } from "../../lib/tipos.ts";

type Agrupamento = "semana" | "mes";
type Props = { barras: BarraFinanceira[]; agrupamento: Agrupamento };

const AREA: Area = { largura: 360, altura: 190, esquerda: 70, direita: 14, topo: 10, base: 24 };

const rotuloCurto = (b: BarraFinanceira, ag: Agrupamento) => (ag === "semana" ? dataCurta(b.inicio) : mesCurto(b.inicio.slice(0, 7)));
const rotuloLongo = (b: BarraFinanceira, ag: Agrupamento) => (ag === "semana" ? `${data(b.inicio)} a ${data(b.fim)}` : mesAno(b.inicio.slice(0, 7)));

// Acerto da demo: receitas × despesas em duas linhas (antes eram colunas), um eixo só (R$).
// Legenda com os totais; a tabela com todos os valores fica logo abaixo.
export default function LinhasFinanceiras({ barras, agrupamento }: Props) {
  const teto = tetoRedondo(Math.max(0, ...barras.map((b) => Math.max(b.receitasCentavos, b.despesasCentavos))));
  const receitas = pontosDaLinha(barras.map((b) => b.receitasCentavos), teto, AREA);
  const despesas = pontosDaLinha(barras.map((b) => b.despesasCentavos), teto, AREA);
  const baseY = AREA.altura - AREA.base;
  const alturaUtil = baseY - AREA.topo;
  const totalReceitas = barras.reduce((s, b) => s + b.receitasCentavos, 0);
  const totalDespesas = barras.reduce((s, b) => s + b.despesasCentavos, 0);
  const pulo = barras.length > 8 ? 2 : 1;
  const unidade = agrupamento === "semana" ? "semana" : "mês";

  return (
    <div className="grafico">
      <ul className="legenda">
        <li>
          <span className="legenda-marca marca-serie-1" aria-hidden="true" />
          Receitas <strong>{moeda(totalReceitas)}</strong>
        </li>
        <li>
          <span className="legenda-marca marca-serie-2" aria-hidden="true" />
          Despesas <strong>{moeda(totalDespesas)}</strong>
        </li>
      </ul>
      <svg
        viewBox={`0 0 ${AREA.largura} ${AREA.altura}`}
        className="grafico-svg"
        role="img"
        aria-label={`Gráfico de linhas de receitas e despesas por ${unidade}. Total de receitas ${moeda(totalReceitas)}; total de despesas ${moeda(totalDespesas)}.`}
      >
        {marcas(teto, partesDoEixo(teto)).map((v) => {
          const y = baseY - (teto > 0 ? (v / teto) * alturaUtil : 0);
          return (
            <g key={v}>
              <line x1={AREA.esquerda} x2={AREA.largura - AREA.direita} y1={y} y2={y} className={v === 0 ? "grafico-eixo" : "grafico-grade"} />
              {/* Valor do eixo um pouco acima da linha e afastado: o "R$ 0" não encosta na primeira data. */}
              <text x={AREA.esquerda - 10} y={v === 0 ? y - 2 : y + 4} textAnchor="end" className="grafico-eixo-texto">
                {moedaCompacta(v)}
              </text>
            </g>
          );
        })}
        <path d={caminhoDaLinha(despesas)} className="linha-serie linha-serie-2" />
        <path d={caminhoDaLinha(receitas)} className="linha-serie linha-serie-1" />
        {barras.map((b, i) => (
          <g key={b.inicio}>
            <title>{`${rotuloLongo(b, agrupamento)}: receitas ${moeda(b.receitasCentavos)}, despesas ${moeda(b.despesasCentavos)}`}</title>
            <rect x={receitas[i].x - 12} y={AREA.topo} width={24} height={alturaUtil} className="grafico-alvo" />
            <circle cx={despesas[i].x} cy={despesas[i].y} r={3.5} className="marca-serie-2 ponto-serie" />
            <circle cx={receitas[i].x} cy={receitas[i].y} r={3.5} className="marca-serie-1 ponto-serie" />
            {i % pulo === (barras.length - 1) % pulo ? (
              <text x={i === 0 ? receitas[i].x - 4 : receitas[i].x} y={AREA.altura - 8} textAnchor={i === 0 ? "start" : "middle"} className="grafico-eixo-texto">
                {rotuloCurto(b, agrupamento)}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <details className="detalhes-dados">
        <summary>Ver os valores por {unidade}</summary>
        <table className="tabela-dados">
          <caption className="sr-only">Receitas e despesas por {unidade}</caption>
          <thead>
            <tr>
              <th scope="col">{agrupamento === "semana" ? "Semana" : "Mês"}</th>
              <th scope="col" className="col-num">Receitas</th>
              <th scope="col" className="col-num">Despesas</th>
            </tr>
          </thead>
          <tbody>
            {barras.map((b) => (
              <tr key={b.inicio}>
                <th scope="row">{rotuloLongo(b, agrupamento)}</th>
                <td>{moeda(b.receitasCentavos)}</td>
                <td>{moeda(b.despesasCentavos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
