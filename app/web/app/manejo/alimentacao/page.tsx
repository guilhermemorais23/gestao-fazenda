import type { Metadata } from "next";
import Link from "next/link";
import { buscarAlimentacao, buscarFiltros } from "../../../lib/api.ts";
import { ROTULO_ESPECIE } from "../../../lib/animais.ts";
import { hrefConsumo, hrefProduto, multDiv, qtd } from "../../../lib/estoque.ts";
import { lerFiltros } from "../../../lib/filtros.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, moeda, numero } from "../../../lib/formato.ts";
import { hrefLote } from "../../../lib/lotes.ts";
import Filtros from "../../../components/Filtros";
import BotaoVoltar from "../../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Alimentação — Fazenda Horizonte" };

// Alimentação (Parte 6, spec 8): fornecimentos de ração e suplemento no período e o custo de
// alimentação de cada lote (custo médio móvel de cada consumo, D1). O consumo não lança despesa.
export default async function Alimentacao({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const opcoes = await buscarFiltros();
  // Sem filtro de espécie aqui: o lote já diz a espécie.
  const filtros = { ...lerFiltros(params, opcoes ? opcoes.lotes.map((l) => l.id) : null), especie: null };
  const lista = opcoes ? await buscarAlimentacao(filtros) : null;

  return (
    <div className="pagina pagina-animais">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Alimentação</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href={hrefConsumo(null, filtros.lote)} className="botao botao-principal">
              Registrar consumo
            </Link>
            <Link href="/estoque" className="botao botao-secundario">
              Ver estoque
            </Link>
          </div>
        </div>
        <Filtros opcoes={opcoes} atuais={filtros} base="/manejo/alimentacao" semEspecie />
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards" aria-label="Resumo do período">
            <div className="card">
              <h3>Custo de alimentação</h3>
              <p className="card-valor">{moeda(lista.totalCentavos)}</p>
              <p className="card-aux">
                de {data(lista.periodo.inicio)} a {data(lista.periodo.fim)}
              </p>
            </div>
            <div className="card">
              <h3>Fornecimentos</h3>
              <p className="card-valor">{numero(lista.fornecimentos.length)}</p>
            </div>
            <div className="card">
              <h3>Lotes alimentados</h3>
              <p className="card-valor">{numero(lista.porLote.length)}</p>
              <p className="card-aux">Sem despesa nova: ela entrou na compra.</p>
            </div>
          </section>

          <section className="bloco" aria-labelledby="t-por-lote">
            <h2 id="t-por-lote">Custo por lote no período</h2>
            {lista.porLote.length === 0 ? (
              <p className="lista-vazia">Nenhum fornecimento no período.</p>
            ) : (
              <div className="tabela-rolavel">
                <table className="tabela-dados tabela-pesagens">
                  <caption className="sr-only">Custo de alimentação por lote no período</caption>
                  <thead>
                    <tr>
                      <th scope="col">Lote</th>
                      <th scope="col">Produtos</th>
                      <th scope="col" className="col-num">Fornecimentos</th>
                      <th scope="col" className="col-num">Custo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.porLote.map((l) => (
                      <tr key={l.loteId}>
                        <th scope="row" className="col-texto">
                          <Link href={hrefLote(l.loteId)}>{l.loteNome}</Link>
                          <span className="texto-suave"> · {ROTULO_ESPECIE[l.especie]}</span>
                        </th>
                        <td className="col-texto">{l.produtos.map((p) => `${p.nome}: ${qtd(p.quantidade, p.unidade)}`).join(" · ")}</td>
                        <td>{numero(l.fornecimentos)}</td>
                        <td>{moeda(l.custoCentavos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="bloco" aria-labelledby="t-fornecimentos">
            <h2 id="t-fornecimentos">Fornecimentos ({numero(lista.fornecimentos.length)})</h2>
            {lista.fornecimentos.length === 0 ? (
              <p className="lista-vazia">Nenhum fornecimento com esses filtros.</p>
            ) : (
              <div className="tabela-rolavel">
                <table className="tabela-dados tabela-pesagens">
                  <caption className="sr-only">Fornecimentos, do mais recente para o mais antigo</caption>
                  <thead>
                    <tr>
                      <th scope="col">Data</th>
                      <th scope="col">Lote</th>
                      <th scope="col">Produto</th>
                      <th scope="col" className="col-num">Quantidade</th>
                      <th scope="col" className="col-num">Custo</th>
                      <th scope="col" className="col-num">Animais</th>
                      <th scope="col" className="col-num">Por cabeça</th>
                      <th scope="col">Responsável</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.fornecimentos.map((f) => (
                      <tr key={f.id}>
                        <th scope="row">{data(f.data)}</th>
                        <td className="col-texto">
                          <Link href={hrefLote(f.loteId)}>{f.loteNome}</Link>
                        </td>
                        <td className="col-texto">
                          <Link href={hrefProduto(f.produtoId)}>{f.produtoNome}</Link>
                        </td>
                        <td>{qtd(f.quantidade, f.unidade)}</td>
                        <td>{moeda(f.custoCentavos)}</td>
                        <td>{numero(f.animaisNoLote)}</td>
                        <td>{f.animaisNoLote > 0 && f.custoCentavos !== null ? moeda(multDiv(f.custoCentavos, 1, f.animaisNoLote)) : "—"}</td>
                        <td className="col-texto">{f.responsavel ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="bloco-descricao">
              Custo de cada fornecimento = quantidade × custo médio do produto no dia. Por cabeça = custo ÷ animais que estavam no lote naquele dia (estimado).
            </p>
          </section>
        </>
      )}
    </div>
  );
}
