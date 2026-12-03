import Link from "next/link";
import type { NomeIcone } from "../../lib/painel.ts";
import Icone from "../Icone";
import "./visual.css";

export type TomIndicador = "verde" | "azul" | "amarelo" | "laranja" | "vermelho";

type Props = {
  icone: NomeIcone;
  tom: TomIndicador;
  titulo: string;
  valor: string;
  sub?: string;
  /** Com href o card vira link (filtro); sem href é só leitura. */
  href?: string;
  /** Marca o card do filtro ativo (aria-current), só quando há href. */
  ativo?: boolean;
};

// Card de indicador do visual novo: o mesmo .vg-card dos cards de Estoque, com ícone em tom.
export default function CardIndicador({ icone, tom, titulo, valor, sub, href, ativo }: Props) {
  const dentro = (
    <>
      <span className={`vg-card-icone vn-icone-${tom}`} aria-hidden="true">
        <Icone nome={icone} tamanho={24} />
      </span>
      <span className="vg-card-textos">
        <span className="vg-card-valor">{valor}</span>
        <span className="vg-card-titulo">{titulo}</span>
        {sub ? <span className="vn-card-sub">{sub}</span> : null}
      </span>
    </>
  );
  const classe = `vg-card vn-card vn-card-${tom}`;
  if (!href) return <div className={classe}>{dentro}</div>;
  return (
    <Link href={href} className={classe} aria-current={ativo ? "true" : undefined}>
      {dentro}
    </Link>
  );
}
