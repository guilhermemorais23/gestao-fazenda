import Link from "next/link";
import { hrefDaPagina, paginasVisiveis } from "../lib/paginacao.ts";
import type { Pagina } from "../lib/paginacao.ts";
import type { ParametrosUrl } from "../lib/filtros.ts";

type Props<T> = {
  p: Pagina<T>;
  base: string;
  params: ParametrosUrl;
  /** true: com uma página só, ainda mostra o "Mostrando 1 a N de N" (lista de Animais). */
  sempreMostrando?: boolean;
  /** "animais": "Mostrando 1 a 20 de 68 animais". */
  unidade?: string;
  /** true: "‹ Anterior" e "Próxima ›" escritos (lista de Animais); a palavra some no celular. */
  comTexto?: boolean;
};

// "Mostrando 1 a 20 de 68" à esquerda e a paginação numerada à direita (← 1 2 3 … →), com a
// página atual marcada (aria-current). Com uma página só, some (ou fica só o "Mostrando").
export default function Paginacao<T>({ p, base, params, sempreMostrando = false, unidade, comTexto = false }: Props<T>) {
  if (p.paginas <= 1 && !(sempreMostrando && p.total > 0)) return null;
  const status = (
    <p className="paginacao-status">
      Mostrando {p.inicio} a {p.fim} de {p.total}
      {unidade ? ` ${unidade}` : ""}
    </p>
  );
  if (p.paginas <= 1) return <div className="paginacao">{status}</div>;
  return (
    <nav className={comTexto ? "paginacao paginacao-texto" : "paginacao"} aria-label="Páginas da lista">
      {status}
      <ul className="paginacao-numeros">
        <li>
          {p.pagina > 1 ? (
            <Link href={hrefDaPagina(base, params, p.pagina - 1)} className="paginacao-item" aria-label="Página anterior" title="Página anterior">
              {comTexto ? <SetaTexto seta="‹" palavra="Anterior" /> : "←"}
            </Link>
          ) : (
            <span className="paginacao-item" data-desligado={comTexto ? undefined : true} data-inativo={comTexto || undefined} aria-hidden="true">
              {comTexto ? <SetaTexto seta="‹" palavra="Anterior" /> : "←"}
            </span>
          )}
        </li>
        {paginasVisiveis(p.pagina, p.paginas).map((n, i) =>
          n === "…" ? (
            <li key={`buraco-${i}`}>
              <span className="paginacao-buraco" aria-hidden="true">
                …
              </span>
            </li>
          ) : (
            <li key={n}>
              <Link
                href={hrefDaPagina(base, params, n)}
                className="paginacao-item"
                aria-current={n === p.pagina ? "page" : undefined}
                aria-label={`Página ${n} de ${p.paginas}`}
              >
                {n}
              </Link>
            </li>
          ),
        )}
        <li>
          {p.pagina < p.paginas ? (
            <Link href={hrefDaPagina(base, params, p.pagina + 1)} className="paginacao-item" aria-label="Próxima página" title="Próxima página">
              {comTexto ? <SetaTexto palavra="Próxima" seta="›" depois /> : "→"}
            </Link>
          ) : (
            <span className="paginacao-item" data-desligado={comTexto ? undefined : true} data-inativo={comTexto || undefined} aria-hidden="true">
              {comTexto ? <SetaTexto palavra="Próxima" seta="›" depois /> : "→"}
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}

function SetaTexto({ seta, palavra, depois = false }: { seta: string; palavra: string; depois?: boolean }) {
  return (
    <span className="paginacao-seta">
      {depois ? null : <span aria-hidden="true">{seta}</span>}
      <span className="paginacao-palavra">{palavra}</span>
      {depois ? <span aria-hidden="true">{seta}</span> : null}
    </span>
  );
}
