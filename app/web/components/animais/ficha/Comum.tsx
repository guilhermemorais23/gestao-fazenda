import Link from "next/link";
import type { ReactNode } from "react";
import { data } from "../../../lib/formato.ts";
import { hrefEntrada } from "../../../lib/entradas.ts";
import type { FichaAnimal, Parente } from "../../../lib/tipos.ts";
import IconeFicha from "./IconeFicha";
import type { NomeIconeFicha } from "./IconeFicha";

export const hrefFicha = (codigo: string) => `/animais/${encodeURIComponent(codigo)}`;

/** Cartão branco de um bloco da ficha (mesmo desenho dos painéis da Visão geral). */
export function Painel({ titulo, id, icone, extra, className, children }: { titulo: string; id: string; icone?: NomeIconeFicha; extra?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={className ? `fa-painel ${className}` : "fa-painel"} aria-labelledby={id}>
      <header className="fa-painel-topo">
        <h3 id={id}>
          {icone ? (
            <span className="fa-painel-icone">
              <IconeFicha nome={icone} tamanho={18} />
            </span>
          ) : null}
          {titulo}
        </h3>
        {extra ? <div className="fa-painel-extra">{extra}</div> : null}
      </header>
      {children}
    </section>
  );
}

/** Linha "rótulo .... valor" das listas de dados. */
export function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="fa-dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="fa-vazio">{children}</p>;
}

export function LinkParente({ p }: { p: Parente | null }) {
  if (!p) return <span className="texto-suave">Não informado</span>;
  return (
    <Link href={hrefFicha(p.codigo)}>
      {p.codigo}
      {p.nome ? ` — ${p.nome}` : ""}
    </Link>
  );
}

/** "Compra de 10 animais em 01/10/2026" com link para o resumo da entrada. */
export function LinkEntrada({ e }: { e: NonNullable<FichaAnimal["animal"]["entrada"]> }) {
  return (
    <>
      <Link href={hrefEntrada(e.id)}>
        {e.tipoRotulo} {e.quantidade === 1 ? "de 1 animal" : `de ${e.quantidade} animais`} em {data(e.data)}
      </Link>
      {e.fornecedor ? <span className="texto-suave"> · {e.fornecedor}</span> : null}
    </>
  );
}
