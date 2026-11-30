import type { Variacao } from "../../lib/painel.ts";

// Pílula de variação: ↑ verde, ↓ vermelha, → neutra. A seta e o texto dizem o sentido (não só a cor).
export default function Pilula({ v, comLegenda = false }: { v: Variacao | null; comLegenda?: boolean }) {
  if (!v) return null;
  return (
    <span className="variacao">
      <span className={`pilula pilula-${v.sinal}`} title={v.leitura}>
        <span aria-hidden="true">{v.seta}</span> {v.texto}
        <span className="sr-only">: {v.leitura}</span>
      </span>
      {comLegenda ? (
        <span className="variacao-legenda" aria-hidden="true">
          vs. período anterior
        </span>
      ) : null}
    </span>
  );
}
