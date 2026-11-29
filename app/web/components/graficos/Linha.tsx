import { mesesDaJanela, mesesDoEixo, paineisDePeso, textoVariacao, tituloDoPonto } from "../../lib/peso.ts";
import type { Painel } from "../../lib/peso.ts";
import { posicoesX } from "../../lib/graficos.ts";
import type { Area } from "../../lib/graficos.ts";
import { kg, mesAno, mesCurto, numero, numeroKg } from "../../lib/formato.ts";
import type { JanelaPeso, SeriePeso } from "../../lib/tipos.ts";

type Props = { series: SeriePeso[]; janela?: JanelaPeso };

// Largura perto da do painel (~210 a ~330 px): o texto do eixo fica >= 11 px na tela.
// O topo largo deixa lugar para o valor escrito acima do último ponto.
const AREA: Area = { largura: 240, altura: 128, esquerda: 32, direita: 10, topo: 24, base: 28 };

// Pequenos múltiplos: um painel por lote, todos com o mesmo eixo dos 6 meses da janela e
// cada um com o próprio eixo de kg, que não começa em 0 (com 0, a subida da recria,
// 267 -> 326 kg, ocuparia só 15% da altura). A faixa mínima de 1/4 do maior valor
// (lib/peso.ts) mantém os equinos, 420 -> 424 kg, quase planos, como de fato estão.
// O nome de cada painel (com a marca da cor) é a legenda; a tabela traz todos os valores.
export default function Linha({ series, janela }: Props) {
  const daJanela = janela ? mesesDaJanela(janela) : [];
  const meses = daJanela.length ? daJanela : mesesDoEixo(series);
  const paineis = paineisDePeso(series, meses, AREA);
  const xs = posicoesX(meses.length, AREA);
  const baseY = AREA.altura - AREA.base;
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
              <span className="painel-variacao">{textoVariacao(p)}</span>
            </div>
            <svg
              viewBox={`0 0 ${AREA.largura} ${AREA.altura}`}
              className="grafico-svg"
              role="img"
              aria-label={`Peso médio por mês, ${p.rotulo}: ${p.pontos.map((q) => `${mesAno(q.mes)} ${kg(q.pesoMedioKg)}`).join("; ")}. ${textoVariacao(p)}.`}
            >
              {p.marcas.map((v) => (
                <g key={v}>
                  <line x1={AREA.esquerda} x2={AREA.largura - AREA.direita} y1={p.yDe(v)} y2={p.yDe(v)} className="grafico-grade" />
                  <text x={AREA.esquerda - 5} y={p.yDe(v) + 4} textAnchor="end" className="grafico-eixo-texto">
                    {numeroKg(v)}
                  </text>
                </g>
              ))}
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
              {p.pontos.map((q, i) => {
                const ultimo = i === p.pontos.length - 1;
                return (
                  <g key={q.mes}>
                    <title>{tituloDoPonto(p.rotulo, q)}</title>
                    <circle cx={q.x} cy={q.y} r="12" className="grafico-alvo" />
                    <circle cx={q.x} cy={q.y} r={ultimo ? 5.5 : 3.5} className={`ponto-serie marca-${p.cor}`} />
                  </g>
                );
              })}
              <ValorFinal painel={p} baseY={baseY} />
            </svg>
          </li>
        ))}
      </ul>
      <p className="grafico-nota">Cada painel tem a própria escala de kg, que não começa em 0.</p>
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

/** Valor do último mês escrito junto do último ponto: acima, ou abaixo se a linha vem descendo. */
function ValorFinal({ painel: p, baseY }: { painel: Painel; baseY: number }) {
  const u = p.pontos[p.pontos.length - 1];
  const anterior = p.pontos[p.pontos.length - 2];
  const descendo = anterior !== undefined && anterior.y < u.y;
  const y = descendo ? Math.min(baseY - 4, u.y + 18) : u.y - 10;
  // Ponto encostado na direita: o texto termina nele; sozinho no meio, fica centrado.
  const sozinho = p.pontos.length === 1;
  return (
    <text x={sozinho ? u.x : u.x + 4} y={y} textAnchor={sozinho ? "middle" : "end"} className="grafico-valor">
      {kg(u.pesoMedioKg)}
    </text>
  );
}
