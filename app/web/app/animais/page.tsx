import type { Metadata } from "next";
import Link from "next/link";
import { buscarAnimais, buscarInicio, buscarOpcoesAnimais, buscarSessao } from "../../lib/api.ts";
import { mostrarBoasVindas, temFiltroNaUrl } from "../../lib/boasVindas.ts";
import BoasVindas from "../../components/BoasVindas";
import { contagemAnimais, contagemPorEspecie, lerFiltrosAnimais } from "../../lib/animais.ts";
import { perfilDaSessao } from "../../lib/listaAnimais.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import FiltrosAnimais from "../../components/animais/FiltrosAnimais";
import TabelaAnimais from "../../components/animais/TabelaAnimais";
import BotaoExportar from "../../components/animais/BotaoExportar";
import Paginacao from "../../components/Paginacao";
import { paginar } from "../../lib/paginacao.ts";
import BotaoVoltar from "../../components/BotaoVoltar";
import Icone from "../../components/Icone";

export const metadata: Metadata = { title: "Animais — Fazenda Horizonte" };

/** "67 animais ativos", "1 animal vendido", "68 animais no total". */
function sufixoStatus(status: string, n: number): string {
  if (status === "todos") return " no total (ativos, vendidos, mortos e baixados)";
  return ` ${status}${n === 1 ? "" : "s"}`;
}

// Página de servidor: lê os filtros da URL (searchParams é assíncrono no Next 16) e busca a
// lista na API, sem cache. 20 por página na tela (?pagina=N). Visual da imagem aprovada:
// cabeçalho com Importar/Exportar/Cadastrar, abas-pílula, uma linha de filtros e a tabela num
// cartão branco com seleção, "⋯" e paginação no rodapé.
export default async function Animais({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const [opcoes, sessao, inicio] = await Promise.all([buscarOpcoesAnimais(), buscarSessao(), buscarInicio()]);
  // Parte 11: rebanho vazio na fazenda do cliente = boas-vindas.
  if (inicio && mostrarBoasVindas("animais", inicio, temFiltroNaUrl(params))) return <BoasVindas tela="animais" contagens={inicio.contagens} />;
  const perfil = perfilDaSessao(sessao);
  const admin = perfil === "administrador";
  const ctx = opcoes
    ? {
        lotes: opcoes.lotes.map((l) => l.id),
        locais: opcoes.locais.map((l) => l.id),
        categorias: Object.values(opcoes.categoriasPorEspecie).flatMap((lista) => lista.map((c) => c.valor)),
      }
    : null;
  const filtros = lerFiltrosAnimais(params, ctx);
  const lista = opcoes ? await buscarAnimais(filtros) : null;
  // Abas por espécie (D7): a contagem usa os mesmos filtros, menos a espécie. Sem espécie
  // escolhida, a própria lista serve; com espécie, uma 2ª busca sem ela.
  const semEspecie = lista && filtros.especie !== null ? await buscarAnimais({ ...filtros, especie: null }) : lista;
  const contagem = semEspecie ? contagemPorEspecie(semEspecie.itens) : null;

  return (
    <div className="pagina pagina-animais animais-v3">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-animais">
            <span className="kpi-icone" aria-hidden="true">
              <Icone nome="bovino" tamanho={26} />
            </span>
            <div>
              <h1>Animais</h1>
              <p className="cabecalho-subtitulo">Gerencie o rebanho da fazenda</p>
            </div>
          </div>
          <div className="acoes-cabecalho">
            {admin ? (
              <Link href="/animais/importar" className="botao botao-secundario so-admin">
                <Icone nome="upload" tamanho={18} />
                Importar
              </Link>
            ) : null}
            <BotaoExportar filtros={filtros} desligado={lista === null} />
            {admin ? (
              <Link href="/animais/novo" className="botao botao-principal so-admin">
                <Icone nome="mais" tamanho={18} />
                Cadastrar animal
              </Link>
            ) : null}
          </div>
        </div>
        <FiltrosAnimais opcoes={opcoes} atuais={filtros} contagem={contagem} />
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <section aria-labelledby="titulo-resultado" className="resultado-animais">
          <h2 id="titulo-resultado" className="sr-only" aria-live="polite">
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
                <TabelaAnimais
                  itens={p.itens}
                  filtros={filtros}
                  perfil={perfil}
                  rodape={<Paginacao p={p} base="/animais" params={params} sempreMostrando unidade={p.total === 1 ? "animal" : "animais"} comTexto />}
                />
              );
            })()
          )}
        </section>
      )}
    </div>
  );
}
