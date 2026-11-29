import { mesesDoEixo, paineisDePeso, tituloDoPonto } from "../../lib/peso.ts";
import { posicoesX } from "../../lib/graficos.ts";
import type { Area } from "../../lib/graficos.ts";
import { kg, mesAno, mesCurto, numero } from "../../lib/formato.ts";
import type { SeriePeso } from "../../lib/tipos.ts";

type Props = { series: SeriePeso[] };

// Largura perto da do painel (~230 px em 1366, ~320 px no celular): o texto do eixo fica legível nos dois.
const AREA: Area = { largura: 240, altura: 110, esquerda: 30, direita: 10, topo: 8, base: 22 };

// Pequenos múltiplos: um painel por lote, todos com o mesmo eixo de meses e cada um com o
// próprio eixo de kg a partir de 0. Ovinos (~40 kg) e bovinos (~400 kg) num eixo só
// achatariam a linha dos ovinos no chão. O nome de cada painel (com a marca da cor) é a
// legenda; o número ao lado é o último mês. A tabela logo abaixo traz todos os valores.
export default function Linha({ series }: Props) {
  const meses = mesesDoEixo(series);
  const paineis = paineisDePeso(series, AREA);
  const baseY = AREA.altura - AREA.base;
  const alturaUtil = baseY - AREA.topo;
  const xs = posicoesX(meses.length, AREA);
  // Com muitos meses (12), escreve um sim, outro não, sempre terminando no último.
  const pulo = meses.length > 6 ? 2 : 1;

  return (
    <div className="grafico">
      <ul className="paineis-peso">
        {paineis.map((p) => (
          <li key={p.chave} className="painel-peso">
            <div className="painel-cabecalho">
              <span className={`legenda-marca marca-${p.cor}`} aria-hidden="true" />
              <span className="painel-rotulo">{p.rotulo}</span>
              <span className="painel-ultimo">
                <strong>{kg(p.ultimo.pesoMedioKg)}</strong> em {mesAno(p.ultimo.mes)}
              </span>
            </div>
            <svg
              viewBox={`0 0 ${AREA.largura} ${AREA.altura}`}
              className="grafico-svg"
              role="img"
              aria-label={`Peso médio por mês, ${p.rotulo}: ${p.pontos.map((q) => `${mesAno(q.mes)} ${kg(q.pesoMedioKg)}`).join("; ")}.`}
            >
              {p.marcas.map((v) => {
                const y = baseY - (p.teto > 0 ? (v / p.teto) * alturaUtil : 0);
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
                      {numero(v)}
                    </text>
                  </g>
                );
              })}
              {meses.map((m, i) =>
                i % pulo === (meses.length - 1) % pulo ? (
                  <text key={m} x={xs[i]} y={AREA.altura - 6} textAnchor="middle" className="grafico-eixo-texto">
                    {mesCurto(m)}
                  </text>
                ) : null,
              )}
              {p.pontos.length > 1 ? (
                <polyline points={p.pontos.map((q) => `${q.x},${q.y}`).join(" ")} className={`linha-serie linha-${p.cor}`} />
              ) : null}
              {p.pontos.map((q) => (
                <g key={q.mes}>
                  <title>{tituloDoPonto(p.rotulo, q)}</title>
                  <circle cx={q.x} cy={q.y} r="12" className="grafico-alvo" />
                  <circle cx={q.x} cy={q.y} r="4" className={`ponto-serie marca-${p.cor}`} />
                </g>
              ))}
            </svg>
          </li>
        ))}
      </ul>
      <details className="detalhes-dados">
        <summary>Ver os valores</summary>
        <table className="tabela-dados">
          <caption className="sr-only">Peso médio por mês de cada lote</caption>
          <thead>
            <tr>
              <th scope="col">Mês</th>
              <th scope="col">Peso médio</th>
              <th scope="col">Pesagens</th>
            </tr>
          </thead>
          {series.map((s) => (
            <tbody key={s.chave}>
              <tr>
                <th scope="rowgroup" colSpan={3} className="tabela-grupo">
                  {s.rotulo}
                </th>
              </tr>
              {s.pontos.map((q) => (
                <tr key={q.mes}>
                  <th scope="row">{mesAno(q.mes)}</th>
                  <td>{kg(q.pesoMedioKg)}</td>
                  <td>{numero(q.pesagens)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </details>
    </div>
  );
}
