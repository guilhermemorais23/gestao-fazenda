import { caminhoColuna, colunasDuplas, marcas, partesDoEixo } from "../../lib/graficos.ts";
import type { Area } from "../../lib/graficos.ts";
import { data, dataCurta, mesAno, mesCurto, moeda, moedaCompacta } from "../../lib/formato.ts";
import type { BarraFinanceira } from "../../lib/tipos.ts";

type Agrupamento = "semana" | "mes";
type Props = { barras: BarraFinanceira[]; agrupamento: Agrupamento };

const AREA: Area = { largura: 360, altura: 190, esquerda: 70, direita: 6, topo: 10, base: 24 };

const rotuloCurto = (b: BarraFinanceira, ag: Agrupamento) =>
  ag === "semana" ? dataCurta(b.inicio) : mesCurto(b.inicio.slice(0, 7));
const rotuloLongo = (b: BarraFinanceira, ag: Agrupamento) =>
  ag === "semana" ? `${data(b.inicio)} a ${data(b.fim)}` : mesAno(b.inicio.slice(0, 7));

// Receitas × despesas lado a lado, um eixo só (R$). Legenda com os totais;
// a tabela com todos os valores fica logo abaixo.
export default function BarrasDuplas({ barras, agrupamento }: Props) {
  const { grupos, teto } = colunasDuplas(
    barras.map((b) => ({ a: b.receitasCentavos, b: b.despesasCentavos })),
    AREA,
  );
  const baseY = AREA.altura - AREA.base;
  const alturaUtil = baseY - AREA.topo;
  const totalReceitas = barras.reduce((s, b) => s + b.receitasCentavos, 0);
  const totalDespesas = barras.reduce((s, b) => s + b.despesasCentavos, 0);
  // Com muitos grupos (12 meses), escreve o rótulo de um grupo sim, outro não.
  const pulo = grupos.length > 8 ? 2 : 1;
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
        aria-label={`Gráfico de colunas de receitas e despesas por ${unidade}. Total de receitas ${moeda(totalReceitas)}; total de despesas ${moeda(totalDespesas)}.`}
      >
        {marcas(teto, partesDoEixo(teto)).map((v) => {
          const y = baseY - (teto > 0 ? (v / teto) * alturaUtil : 0);
          return (
            <g key={v}>
              <line
                x1={AREA.esquerda}
                x2={AREA.largura - AREA.direita}
                y1={y}
                y2={y}
                className={v === 0 ? "grafico-eixo" : "grafico-grade"}
              />
              <text x={AREA.esquerda - 6} y={y + 4} textAnchor="end" className="grafico-eixo-texto">
                {moedaCompacta(v)}
              </text>
            </g>
          );
        })}
        {grupos.map((g, i) => {
          const b = barras[i];
          const largura = g.b.x + g.b.largura - g.a.x;
          return (
            <g key={b.inicio}>
              <title>{`${rotuloLongo(b, agrupamento)}: receitas ${moeda(b.receitasCentavos)}, despesas ${moeda(b.despesasCentavos)}`}</title>
              <rect x={g.a.x - 4} y={AREA.topo} width={largura + 8} height={alturaUtil} className="grafico-alvo" />
              <path d={caminhoColuna(g.a)} className="marca-serie-1" />
              <path d={caminhoColuna(g.b)} className="marca-serie-2" />
              {i % pulo === 0 ? (
                <text x={g.centro} y={AREA.altura - 8} textAnchor="middle" className="grafico-eixo-texto">
                  {rotuloCurto(b, agrupamento)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <details className="detalhes-dados">
        <summary>Ver os valores por {unidade}</summary>
        <table className="tabela-dados">
          <caption className="sr-only">Receitas e despesas por {unidade}</caption>
          <thead>
            <tr>
              <th scope="col">{agrupamento === "semana" ? "Semana" : "Mês"}</th>
              <th scope="col">Receitas</th>
              <th scope="col">Despesas</th>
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
