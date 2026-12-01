import { desenhoBarras, leituraBarras } from "../../lib/financeiroPainel.ts";
import { moeda } from "../../lib/formato.ts";
import type { Area } from "../../lib/graficos.ts";
import type { PainelFinanceiro } from "../../lib/tipos.ts";

type Pontos = PainelFinanceiro["meses"]["pontos"];

// Duas larguras: a larga (notebook/desktop) e a estreita (celular), trocadas por container query,
// para a letra do eixo não ficar minúscula quando o SVG encolhe.
const LARGO: Area = { largura: 560, altura: 236, esquerda: 70, direita: 8, topo: 12, base: 30 };
const ESTREITO: Area = { largura: 340, altura: 240, esquerda: 62, direita: 4, topo: 12, base: 30 };

function Desenho({ pontos, area, classe, titulo }: { pontos: Pontos; area: Area; classe: string; titulo: string }) {
  const d = desenhoBarras(pontos, area);
  return (
    <svg viewBox={`0 0 ${area.largura} ${area.altura}`} className={`fin-barras-svg ${classe}`} role="img" aria-label={titulo}>
      {d.linhas.map((l) => (
        <g key={l.valor}>
          <line x1={area.esquerda} x2={area.largura - area.direita} y1={l.y} y2={l.y} className="fin-barras-grade" />
          <text x={area.esquerda - 8} y={l.y + 4} textAnchor="end" className="fin-barras-eixo">
            {l.texto}
          </text>
        </g>
      ))}
      {d.grupos.map((g) => (
        <g key={g.mes}>
          {g.receita.altura > 0 ? (
            <rect x={g.receita.x} y={g.receita.y} width={g.receita.largura} height={g.receita.altura} rx={3} className="fin-barra-receita">
              <title>{`${g.rotulo}: receitas ${moeda(g.receitasCentavos)}`}</title>
            </rect>
          ) : null}
          {g.despesa.altura > 0 ? (
            <rect x={g.despesa.x} y={g.despesa.y} width={g.despesa.largura} height={g.despesa.altura} rx={3} className="fin-barra-despesa">
              <title>{`${g.rotulo}: despesas ${moeda(g.despesasCentavos)}`}</title>
            </rect>
          ) : null}
          <text x={g.centro} y={d.baseY + 20} textAnchor="middle" className="fin-barras-eixo">
            {g.rotulo}
          </text>
        </g>
      ))}
    </svg>
  );
}

// Receitas x Despesas dos últimos 6 meses em barras agrupadas (autorizado pelo usuário nesta tela):
// receita verde-escura, despesa vermelho-claro. O valor exato de cada barra aparece no título (hover)
// e a leitura completa vai no aria-label.
export default function BarrasMensais({ pontos }: { pontos: Pontos }) {
  const titulo = `Receitas e despesas por mês, últimos 6 meses. ${leituraBarras(pontos)}.`;
  return (
    <div className="fin-barras">
      <ul className="fin-legenda" aria-hidden="true">
        <li>
          <span className="bolinha fin-bolinha-receita" />
          Receitas
        </li>
        <li>
          <span className="bolinha fin-bolinha-despesa" />
          Despesas
        </li>
      </ul>
      <Desenho pontos={pontos} area={LARGO} classe="fin-barras-largo" titulo={titulo} />
      <Desenho pontos={pontos} area={ESTREITO} classe="fin-barras-estreito" titulo={titulo} />
    </div>
  );
}
