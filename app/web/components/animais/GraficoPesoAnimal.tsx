import { graficoDoAnimal } from "../../lib/peso.ts";
import type { Area } from "../../lib/graficos.ts";
import { data, dataCurta, kg } from "../../lib/formato.ts";
import { gmdTexto } from "../../lib/animais.ts";
import type { PesagemDaFicha } from "../../lib/tipos.ts";
import PainelLinha from "../graficos/PainelLinha";

type Props = { codigo: string; pesagens: PesagemDaFicha[] };

// Duas versões do mesmo gráfico, e o CSS (container query) mostra uma: a estreita no celular
// e a larga no notebook. Assim o texto do eixo fica entre ~11 e ~18 px na tela em qualquer
// largura, sem letra minúscula no celular nem gigante no desktop.
const ESTREITA: Area = { largura: 320, altura: 190, esquerda: 40, direita: 22, topo: 26, base: 28 };
const LARGA: Area = { largura: 640, altura: 230, esquerda: 44, direita: 30, topo: 28, base: 28 };
// Espaço mínimo entre duas datas do eixo ("21/11" com letra 13 tem ~36 unidades).
const DISTANCIA_MINIMA = 46;

// Uma série só (o peso do animal): sem legenda, o título do bloco já diz o que é. Mesmo
// desenho dos painéis do Dashboard (PainelLinha): linha de 2 px, eixo de kg que não começa
// em 0, último ponto maior e com o valor escrito. Passar o mouse/tocar mostra data, peso e GMD.
export default function GraficoPesoAnimal({ codigo, pesagens }: Props) {
  const descricao = `Peso de ${codigo}: ${pesagens.map((p) => `${data(p.data)} ${kg(p.pesoKg)}`).join("; ")}.`;
  const titulo = (p: PesagemDaFicha) =>
    `${data(p.data)}: ${kg(p.pesoKg)}${p.gmdDesdeAnterior !== null ? ` (GMD ${gmdTexto(p.gmdDesdeAnterior)})` : ""}`;

  const versao = (area: Area, classe: string) => {
    const g = graficoDoAnimal(pesagens, area, DISTANCIA_MINIMA);
    if (!g) return null;
    return (
      <PainelLinha
        className={classe}
        area={area}
        marcas={g.escala.marcas}
        yDe={g.yDe}
        rotulosX={g.rotulosX.map((r) => ({ chave: r.data, x: r.x, texto: dataCurta(r.data) }))}
        pontos={g.pontos.map((q, i) => ({ chave: `${q.data}-${i}`, x: q.x, y: q.y, titulo: titulo(pesagens[i]) }))}
        cor="serie-1"
        ariaLabel={descricao}
        valorFinal={kg(g.pontos[g.pontos.length - 1].pesoKg)}
      />
    );
  };

  return (
    <div className="grafico grafico-animal">
      {versao(ESTREITA, "grafico-animal-estreito")}
      {versao(LARGA, "grafico-animal-largo")}
      <p className="grafico-nota">A escala de kg não começa em 0. O ponto maior é a última pesagem.</p>
    </div>
  );
}
