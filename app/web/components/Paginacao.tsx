import Link from "next/link";
import { hrefDaPagina } from "../lib/paginacao.ts";
import type { Pagina } from "../lib/paginacao.ts";
import type { ParametrosUrl } from "../lib/filtros.ts";

// "Mostrando 1–20 de 68" com Anterior/Próxima. Some quando tudo cabe numa página.
export default function Paginacao<T>({ p, base, params }: { p: Pagina<T>; base: string; params: ParametrosUrl }) {
  if (p.paginas <= 1) return null;
  return (
    <nav className="paginacao" aria-label="Páginas da lista">
      <p className="paginacao-status">
        Mostrando {p.inicio}–{p.fim} de {p.total} · página {p.pagina} de {p.paginas}
      </p>
      <div className="paginacao-botoes">
        {p.pagina > 1 ? (
          <Link href={hrefDaPagina(base, params, p.pagina - 1)} className="botao botao-secundario botao-pequeno">
            ← Anterior
          </Link>
        ) : null}
        {p.pagina < p.paginas ? (
          <Link href={hrefDaPagina(base, params, p.pagina + 1)} className="botao botao-secundario botao-pequeno">
            Próxima →
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
