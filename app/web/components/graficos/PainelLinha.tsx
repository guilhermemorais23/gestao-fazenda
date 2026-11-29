import { numeroKg } from "../../lib/formato.ts";
import type { Area } from "../../lib/graficos.ts";
import type { CorSerie } from "../../lib/peso.ts";

export type PontoDoPainel = { chave: string; x: number; y: number; titulo: string };

type Props = {
  area: Area;
  /** Valores (kg) das linhas de grade, já na escala do painel. */
  marcas: number[];
  yDe: (kg: number) => number;
  rotulosX: { chave: string; x: number; texto: string }[];
  pontos: PontoDoPainel[];
  cor: CorSerie;
  ariaLabel: string;
  /** Valor escrito junto do último ponto (já formatado). */
  valorFinal: string;
  className?: string;
};

// Um painel de linha em SVG: grade e eixo de kg, datas no eixo x, a linha (2 px), os pontos
// com anel da cor do fundo e o último maior, e o valor final escrito junto dele. É o desenho
// do "Peso e evolução" do Dashboard (Parte 2), usado também na ficha do animal (Parte 3).
export default function PainelLinha({ area, marcas, yDe, rotulosX, pontos, cor, ariaLabel, valorFinal, className }: Props) {
  const baseY = area.altura - area.base;
  return (
    <svg
      viewBox={`0 0 ${area.largura} ${area.altura}`}
      className={className ? `grafico-svg ${className}` : "grafico-svg"}
      role="img"
      aria-label={ariaLabel}
    >
      {marcas.map((v) => (
        <g key={v}>
          <line x1={area.esquerda} x2={area.largura - area.direita} y1={yDe(v)} y2={yDe(v)} className="grafico-grade" />
          <text x={area.esquerda - 5} y={yDe(v) + 4} textAnchor="end" className="grafico-eixo-texto">
            {numeroKg(v)}
          </text>
        </g>
      ))}
      {rotulosX.map((r) => (
        <text key={r.chave} x={r.x} y={area.altura - 6} textAnchor="middle" className="grafico-eixo-texto">
          {r.texto}
        </text>
      ))}
      {pontos.length > 1 ? <polyline points={pontos.map((q) => `${q.x},${q.y}`).join(" ")} className={`linha-serie linha-${cor}`} /> : null}
      {pontos.map((q, i) => {
        const ultimo = i === pontos.length - 1;
        return (
          <g key={q.chave}>
            <title>{q.titulo}</title>
            <circle cx={q.x} cy={q.y} r="12" className="grafico-alvo" />
            <circle cx={q.x} cy={q.y} r={ultimo ? 5.5 : 3.5} className={`ponto-serie marca-${cor}`} />
          </g>
        );
      })}
      {pontos.length ? <ValorFinal pontos={pontos} baseY={baseY} texto={valorFinal} /> : null}
    </svg>
  );
}

/** Valor do último ponto escrito junto dele: acima, ou abaixo se a linha vem descendo. */
function ValorFinal({ pontos, baseY, texto }: { pontos: PontoDoPainel[]; baseY: number; texto: string }) {
  const u = pontos[pontos.length - 1];
  const anterior = pontos[pontos.length - 2];
  const descendo = anterior !== undefined && anterior.y < u.y;
  const y = descendo ? Math.min(baseY - 4, u.y + 18) : u.y - 10;
  // Ponto encostado na direita: o texto termina nele; sozinho no meio, fica centrado.
  const sozinho = pontos.length === 1;
  return (
    <text x={sozinho ? u.x : u.x + 4} y={y} textAnchor={sozinho ? "middle" : "end"} className="grafico-valor">
      {texto}
    </text>
  );
}
