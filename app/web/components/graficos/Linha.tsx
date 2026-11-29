import { pontosLinha } from "../../lib/graficos.ts";
import type { Area } from "../../lib/graficos.ts";
import { kg, mesAno, mesCurto, numero } from "../../lib/formato.ts";

type Props = { pontos: { mes: string; pesoMedioKg: number; pesagens: number }[] };

const AREA: Area = { largura: 360, altura: 170, esquerda: 44, direita: 64, topo: 14, base: 26 };

// Linha de uma série (peso médio por mês). Só o último ponto leva o número;
// a tabela logo abaixo traz todos os valores.
export default function Linha({ pontos }: Props) {
  const { pontos: xy, min, max } = pontosLinha(
    pontos.map((p) => p.pesoMedioKg),
    AREA,
  );
  const baseY = AREA.altura - AREA.base;
  const eixo = [
    { v: max, y: AREA.topo },
    { v: (min + max) / 2, y: (AREA.topo + baseY) / 2 },
    { v: min, y: baseY },
  ];
  const ultimo = xy[xy.length - 1];
  const resumo = pontos.map((p) => `${mesAno(p.mes)}: ${kg(p.pesoMedioKg)}`).join("; ");

  return (
    <div className="grafico">
      <svg
        viewBox={`0 0 ${AREA.largura} ${AREA.altura}`}
        className="grafico-svg"
        role="img"
        aria-label={`Gráfico de linha do peso médio por mês. ${resumo}.`}
      >
        {eixo.map((m) => (
          <g key={m.y}>
            <line x1={AREA.esquerda} x2={AREA.largura - AREA.direita} y1={m.y} y2={m.y} className="grafico-grade" />
            <text x={AREA.esquerda - 6} y={m.y + 4} textAnchor="end" className="grafico-eixo-texto">
              {numero(Math.round(m.v))}
            </text>
          </g>
        ))}
        {xy.length > 1 ? (
          <polyline points={xy.map((p) => `${p.x},${p.y}`).join(" ")} className="linha-serie-1" />
        ) : null}
        {xy.map((p, i) => (
          <g key={pontos[i].mes}>
            <title>{`${mesAno(pontos[i].mes)}: ${kg(pontos[i].pesoMedioKg)} (${numero(pontos[i].pesagens)} ${pontos[i].pesagens === 1 ? "pesagem" : "pesagens"})`}</title>
            <circle cx={p.x} cy={p.y} r="12" className="grafico-alvo" />
            <circle cx={p.x} cy={p.y} r="4.5" className="ponto-serie-1" />
            <text x={p.x} y={AREA.altura - 8} textAnchor="middle" className="grafico-eixo-texto">
              {mesCurto(pontos[i].mes)}
            </text>
          </g>
        ))}
        {ultimo ? (
          <text x={ultimo.x + 9} y={ultimo.y + 4} className="grafico-valor">
            {kg(pontos[pontos.length - 1].pesoMedioKg)}
          </text>
        ) : null}
      </svg>
      <table className="tabela-dados">
        <caption className="sr-only">Peso médio por mês</caption>
        <thead>
          <tr>
            <th scope="col">Mês</th>
            <th scope="col">Peso médio</th>
            <th scope="col">Pesagens</th>
          </tr>
        </thead>
        <tbody>
          {pontos.map((p) => (
            <tr key={p.mes}>
              <th scope="row">{mesAno(p.mes)}</th>
              <td>{kg(p.pesoMedioKg)}</td>
              <td>{numero(p.pesagens)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
