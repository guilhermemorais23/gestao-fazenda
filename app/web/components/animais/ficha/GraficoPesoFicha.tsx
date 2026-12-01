import { graficoDoAnimal } from "../../../lib/peso.ts";
import { caminhoDaArea, caminhoDaLinha } from "../../../lib/graficos.ts";
import type { Area } from "../../../lib/graficos.ts";
import { data, dataCurta, kg, numeroKg } from "../../../lib/formato.ts";
import { gmdTexto } from "../../../lib/animais.ts";
import type { PesagemDaFicha } from "../../../lib/tipos.ts";

type Props = { codigo: string; pesagens: PesagemDaFicha[] };

// "Evolução do peso" do Resumo: linha com área clara embaixo (como a Visão geral), x proporcional
// aos dias entre as pesagens e eixo de kg que não começa em 0. Dois desenhos (largo e estreito),
// trocados por container query em ficha.css, para a letra do eixo não encolher no celular.
const LARGA: Area = { largura: 560, altura: 230, esquerda: 58, direita: 22, topo: 14, base: 28 };
// Painel de largura inteira (aba Pesagens): desenho mais largo, para a letra não crescer demais.
const AMPLA: Area = { largura: 1040, altura: 280, esquerda: 62, direita: 22, topo: 14, base: 28 };
const ESTREITA: Area = { largura: 330, altura: 220, esquerda: 54, direita: 16, topo: 14, base: 28 };

function Desenho({ pesagens, area, classe, descricao, distancia }: { pesagens: PesagemDaFicha[]; area: Area; classe: string; descricao: string; distancia: number }) {
  const g = graficoDoAnimal(pesagens, area, distancia);
  if (!g) return null;
  const baseY = area.altura - area.base;
  const titulo = (p: PesagemDaFicha) => `${data(p.data)}: ${kg(p.pesoKg)}${p.gmdDesdeAnterior !== null ? ` (GMD ${gmdTexto(p.gmdDesdeAnterior)})` : ""}`;
  return (
    <svg viewBox={`0 0 ${area.largura} ${area.altura}`} className={`fa-grafico-svg ${classe}`} role="img" aria-label={descricao}>
      {g.escala.marcas.map((v) => (
        <g key={v}>
          <line x1={area.esquerda} x2={area.largura - area.direita} y1={g.yDe(v)} y2={g.yDe(v)} className="grafico-grade" />
          <text x={area.esquerda - 8} y={g.yDe(v) + 4} textAnchor="end" className="grafico-eixo-texto">
            {numeroKg(v)} kg
          </text>
        </g>
      ))}
      {g.rotulosX.map((r, i) => (
        <text
          key={r.data}
          x={r.x}
          y={area.altura - 6}
          textAnchor={g.rotulosX.length > 1 && i === 0 ? "start" : g.rotulosX.length > 1 && i === g.rotulosX.length - 1 ? "end" : "middle"}
          className="grafico-eixo-texto"
        >
          {dataCurta(r.data)}
        </text>
      ))}
      {g.pontos.length > 1 ? (
        <>
          <path d={caminhoDaArea(g.pontos, baseY)} className="fa-area" />
          <path d={caminhoDaLinha(g.pontos)} className="fa-linha" />
        </>
      ) : null}
      {g.pontos.map((q, i) => (
        <g key={`${q.data}-${i}`}>
          <title>{titulo(pesagens[i])}</title>
          <circle cx={q.x} cy={q.y} r="12" className="grafico-alvo" />
          <circle cx={q.x} cy={q.y} r={i === g.pontos.length - 1 ? 5.5 : 4} className="fa-ponto" />
        </g>
      ))}
    </svg>
  );
}

export default function GraficoPesoFicha({ codigo, pesagens }: Props) {
  const descricao = `Evolução do peso de ${codigo}: ${pesagens.map((p) => `${data(p.data)} ${kg(p.pesoKg)}`).join("; ")}.`;
  return (
    <div className="fa-grafico">
      <Desenho pesagens={pesagens} area={AMPLA} classe="fa-grafico-amplo" descricao={descricao} distancia={60} />
      <Desenho pesagens={pesagens} area={LARGA} classe="fa-grafico-largo" descricao={descricao} distancia={52} />
      <Desenho pesagens={pesagens} area={ESTREITA} classe="fa-grafico-estreito" descricao={descricao} distancia={50} />
    </div>
  );
}
