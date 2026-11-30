import { mesesDaJanela, mesesDoEixo, paineisDePeso, textoVariacao, tituloDoPonto } from "../../lib/peso.ts";
import { posicoesX } from "../../lib/graficos.ts";
import type { Area } from "../../lib/graficos.ts";
import { kg, mesAno, mesCurto, numero } from "../../lib/formato.ts";
import type { JanelaPeso, SeriePeso } from "../../lib/tipos.ts";
import PainelLinha from "./PainelLinha";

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
  // Com muitos meses (12), escreve um sim, outro não, sempre terminando no último.
  const pulo = meses.length > 6 ? 2 : 1;
  const rotulosX = meses.flatMap((m, i) => (i % pulo === (meses.length - 1) % pulo ? [{ chave: m, x: xs[i], texto: mesCurto(m) }] : []));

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
            <PainelLinha
              area={AREA}
              marcas={p.marcas}
              yDe={p.yDe}
              rotulosX={rotulosX}
              pontos={p.pontos.map((q) => ({ chave: q.mes, x: q.x, y: q.y, titulo: tituloDoPonto(p.rotulo, q) }))}
              cor={p.cor}
              ariaLabel={`Peso médio por mês, ${p.rotulo}: ${p.pontos.map((q) => `${mesAno(q.mes)} ${kg(q.pesoMedioKg)}`).join("; ")}. ${textoVariacao(p)}.`}
              valorFinal={kg(p.ultimo.pesoMedioKg)}
            />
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
              <th scope="col" className="col-num">Peso médio</th>
              <th scope="col" className="col-num">Pesagens</th>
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
