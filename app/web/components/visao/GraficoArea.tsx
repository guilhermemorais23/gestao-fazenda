import { caminhoDaArea, caminhoDaLinha, eixoY, pontosNaFaixa, posicoesX } from "../../lib/graficos.ts";
import type { Area } from "../../lib/graficos.ts";
import { kg, moeda, moedaCompacta, numeroKg } from "../../lib/formato.ts";

export type SerieArea = { chave: string; nome: string; valores: number[]; cor: "verde" | "vermelho" };
type Props = { rotulos: string[]; series: SerieArea[]; formato: "kg" | "moeda"; doZero: boolean; descricao: string; altura?: number; largura?: number };

const AREA_PADRAO: Area = { largura: 620, altura: 200, esquerda: 78, direita: 14, topo: 10, base: 28 };

// Dois desenhos com proporções diferentes: o largo (PC e tablet) e o estreito (celular), trocados
// por container query no CSS. Assim, no celular, a letra do eixo não encolhe nem o gráfico achata.
const AREA_ESTREITA: Area = { largura: 340, altura: 230, esquerda: 64, direita: 10, topo: 10, base: 28 };

type PropsDesenho = Omit<Props, "altura" | "largura"> & { AREA: Area; classe: string; maxRotulos: number };

function Desenho({ rotulos, series, formato, doZero, descricao, AREA, classe, maxRotulos }: PropsDesenho) {
  const eixo = eixoY(series.flatMap((s) => s.valores), doZero);
  const baseY = AREA.altura - AREA.base;
  const alturaUtil = baseY - AREA.topo;
  const xs = posicoesX(rotulos.length, AREA);
  const pulo = rotulos.length > maxRotulos ? Math.ceil(rotulos.length / maxRotulos) : 1;
  const textoEixo = (v: number) => (formato === "moeda" ? moedaCompacta(v) : `${numeroKg(v)} kg`);
  const textoValor = (v: number) => (formato === "moeda" ? moeda(v) : kg(v));
  const faixa = eixo.max - eixo.min;
  return (
      <svg viewBox={`0 0 ${AREA.largura} ${AREA.altura}`} className={`grafico-area-svg ${classe}`} role="img" aria-label={descricao}>
        {eixo.marcas.map((v) => {
          const y = baseY - (faixa > 0 ? ((v - eixo.min) / faixa) * alturaUtil : 0);
          return (
            <g key={v}>
              <line x1={AREA.esquerda} x2={AREA.largura - AREA.direita} y1={y} y2={y} className="grafico-grade" />
              <text x={AREA.esquerda - 10} y={y + 4} textAnchor="end" className="grafico-eixo-texto">
                {textoEixo(v)}
              </text>
            </g>
          );
        })}
        {series.map((s) => {
          const pontos = pontosNaFaixa(s.valores, eixo, AREA);
          return (
            <g key={s.chave} className={`serie-area serie-${s.cor}`}>
              <path d={caminhoDaArea(pontos, baseY)} className="serie-area-fundo" />
              <path d={caminhoDaLinha(pontos)} className="serie-area-linha" />
              {pontos.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r={4} className="serie-area-ponto">
                  <title>{`${s.nome}, ${rotulos[i]}: ${textoValor(s.valores[i])}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        {rotulos.map((r, i) =>
          i % pulo === (rotulos.length - 1) % pulo ? (
            <text key={`${r}-${i}`} x={xs[i]} y={AREA.altura - 8} textAnchor={rotulos.length > 1 && i === 0 ? "start" : rotulos.length > 1 && i === rotulos.length - 1 ? "end" : "middle"} className="grafico-eixo-texto">
              {r}
            </text>
          ) : null,
        )}
      </svg>
  );
}

// Linha com área clara embaixo e marcadores (peso médio; receitas × despesas). Gráfico de linha,
// sempre; a tabela escondida (leitor de tela) traz todos os valores.
// altura/largura: a proporção do desenho largo (o painel de dinheiro é mais estreito no PC).
export default function GraficoArea({ rotulos, series, formato, doZero, descricao, altura, largura }: Props) {
  const area: Area = { ...AREA_PADRAO, ...(altura ? { altura } : {}), ...(largura ? { largura } : {}) };
  const textoValor = (v: number) => (formato === "moeda" ? moeda(v) : kg(v));
  const base = { rotulos, series, formato, doZero, descricao };
  return (
    <div className="grafico-area">
      <Desenho {...base} AREA={area} classe="grafico-area-largo" maxRotulos={8} />
      <Desenho {...base} AREA={AREA_ESTREITA} classe="grafico-area-estreito" maxRotulos={4} />
      {/* A tabela fica dentro de um div: tabela não encolhe a 1 px e empurrava a página para o lado. */}
      <div className="sr-only">
      <table>
        <caption>{descricao}</caption>
        <thead>
          <tr>
            <th scope="col">Período</th>
            {series.map((s) => (
              <th key={s.chave} scope="col">
                {s.nome}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rotulos.map((r, i) => (
            <tr key={`${r}-${i}`}>
              <th scope="row">{r}</th>
              {series.map((s) => (
                <td key={s.chave}>{textoValor(s.valores[i])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
