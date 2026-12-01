import Link from "next/link";
import type { ReactNode } from "react";
import { hrefAbaConfig } from "../../lib/configuracoes.ts";
import type { AbaConfig, ChaveAbaConfig, NivelAcesso } from "../../lib/configuracoes.ts";

export type TomCfg = "verde" | "azul" | "amarelo" | "laranja";

/** Cartão branco (mesmo desenho dos painéis da Visão geral) com ícone num quadrado de cor clara. */
export function PainelCfg({
  titulo,
  id,
  icone,
  tom = "verde",
  extra,
  className,
  children,
}: {
  titulo: string;
  id: string;
  icone: ReactNode;
  tom?: TomCfg;
  extra?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={className ? `vg-painel cfg-painel ${className}` : "vg-painel cfg-painel"} aria-labelledby={id}>
      <header className="cfg-painel-topo">
        <h2 id={id}>
          <span className={`cfg-icone tom-${tom}`}>{icone}</span>
          {titulo}
        </h2>
        {extra ? <div className="cfg-painel-extra">{extra}</div> : null}
      </header>
      {children}
    </section>
  );
}

/** Linha "rótulo .... valor" (como "Informações principais" da ficha). */
export function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="cfg-dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Etiqueta de texto para o que não existe de verdade: nunca é botão. */
export function Selo({ children, tom = "neutro" }: { children: ReactNode; tom?: "neutro" | "futuro" | "pendente" }) {
  return <span className={`cfg-selo cfg-selo-${tom}`}>{children}</span>;
}

/** Nível de acesso: o texto diz o que é; a cor só reforça. */
export function EtiquetaAcesso({ nivel, children }: { nivel: NivelAcesso; children: ReactNode }) {
  return (
    <span className="cfg-acesso" data-nivel={nivel}>
      {children}
    </span>
  );
}

/** Abas-pílula: cada aba é um link (?aba=), então o endereço guarda a aba e o Voltar funciona. */
export function AbasConfig({ abas, atual }: { abas: readonly AbaConfig[]; atual: ChaveAbaConfig }) {
  return (
    <nav className="cfg-abas" aria-label="Seções das configurações">
      <ul>
        {abas.map((a) => (
          <li key={a.chave}>
            <Link href={hrefAbaConfig(a.chave)} className="cfg-aba" aria-current={a.chave === atual ? "page" : undefined} scroll={false}>
              {a.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
