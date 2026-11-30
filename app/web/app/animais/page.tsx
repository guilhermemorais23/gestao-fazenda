import type { Metadata } from "next";
import Link from "next/link";
import { buscarAnimais, buscarOpcoesAnimais } from "../../lib/api.ts";
import { contagemAnimais, lerFiltrosAnimais } from "../../lib/animais.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import FiltrosAnimais from "../../components/animais/FiltrosAnimais";
import TabelaAnimais from "../../components/animais/TabelaAnimais";
import Paginacao from "../../components/Paginacao";
import { paginar } from "../../lib/paginacao.ts";
import BotaoVoltar from "../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Animais — Fazenda Horizonte" };

/** "67 animais ativos", "1 animal vendido", "68 animais no total". */
function sufixoStatus(status: string, n: number): string {
  if (status === "todos") return " no total (ativos, vendidos, mortos e baixados)";
  return ` ${status}${n === 1 ? "" : "s"}`;
}

// Página de servidor: lê os filtros da URL (searchParams é assíncrono no Next 16) e busca a
// lista na API, sem cache. Acerto da demo: 20 por página na tela (?pagina=N), para a lista
// não virar uma rolagem sem fim no celular.
export default async function Animais({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const opcoes = await buscarOpcoesAnimais();
  const ctx = opcoes
    ? {
        lotes: opcoes.lotes.map((l) => l.id),
        locais: opcoes.locais.map((l) => l.id),
        categorias: Object.values(opcoes.categoriasPorEspecie).flatMap((lista) => lista.map((c) => c.valor)),
      }
    : null;
  const filtros = lerFiltrosAnimais(params, ctx);
  const lista = opcoes ? await buscarAnimais(filtros) : null;

  return (
    <div className="pagina pagina-animais">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Animais</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href="/animais/entrada" className="botao botao-principal so-admin">
              Nova entrada
            </Link>
            <Link href="/animais/novo" className="botao botao-secundario so-admin">
              Novo animal
            </Link>
          </div>
        </div>
        <FiltrosAnimais opcoes={opcoes} atuais={filtros} />
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <section aria-labelledby="titulo-resultado" className="resultado-animais">
          <h2 id="titulo-resultado" className="contagem" aria-live="polite">
            {contagemAnimais(lista.total)}
            {lista.total > 0 ? sufixoStatus(filtros.status, lista.total) : ""}
          </h2>
          {lista.total === 0 ? (
            <p className="aviso" role="status">
              Nenhum animal com esses filtros.
            </p>
          ) : (
            (() => {
              const p = paginar(lista.itens, params.pagina);
              return (
                <>
                  <TabelaAnimais itens={p.itens} />
                  <Paginacao p={p} base="/animais" params={params} />
                </>
              );
            })()
          )}
        </section>
      )}
    </div>
  );
}
