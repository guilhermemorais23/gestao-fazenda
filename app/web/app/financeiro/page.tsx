import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarFinanceiro, buscarOpcoesFinanceiro } from "../../lib/api.ts";
import { PERIODOS_FINANCEIRO, hrefLancamento, lerFiltrosFinanceiro, valorComSinal } from "../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { data, moeda, numero } from "../../lib/formato.ts";
import { hrefLote } from "../../lib/lotes.ts";
import type { Lancamento } from "../../lib/tipos.ts";
import FiltrosUrl from "../../components/FiltrosUrl";
import BarrasCategoria from "../../components/financeiro/BarrasCategoria";
import EtiquetaLancamento from "../../components/financeiro/EtiquetaLancamento";
import BotaoVoltar from "../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Financeiro — Fazenda Horizonte" };

function Vinculo({ l }: { l: Lancamento }) {
  if (l.animalCodigo) return <Link href={`/animais/${encodeURIComponent(l.animalCodigo)}`}>{l.animalCodigo}</Link>;
  if (l.loteId && l.loteNome) return <Link href={hrefLote(l.loteId)}>{l.loteNome}</Link>;
  return <span className="texto-suave">—</span>;
}

// Financeiro (Parte 7, spec 13): receitas, despesas e resultado simplificado do período, por
// categoria, contas em aberto, custo por lote e a lista de lançamentos. Cancelado não entra na conta.
export default async function Financeiro({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const f = lerFiltrosFinanceiro(await searchParams);
  const [lista, opcoes] = await Promise.all([buscarFinanceiro(f), buscarOpcoesFinanceiro()]);
  const categorias = opcoes ? [...opcoes.categorias.despesa, ...opcoes.categorias.receita] : [];

  return (
    <div className="pagina pagina-animais">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Financeiro</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href="/financeiro/novo" className="botao botao-principal">
              Nova despesa
            </Link>
            <Link href="/financeiro/novo?tipo=receita" className="botao botao-secundario">
              Nova receita
            </Link>
          </div>
        </div>
        <p className="texto-suave">
          Compras de animais e de estoque e as vendas lançam sozinhas, uma vez só. O consumo de ração não lança despesa: o custo vai para o lote.
        </p>
        <FiltrosUrl
          base="/financeiro"
          campos={[
            { nome: "periodo", rotulo: "Período", valor: String(f.periodo), padrao: "30", opcoes: PERIODOS_FINANCEIRO.map((p) => ({ valor: String(p.valor), rotulo: p.rotulo })) },
            {
              nome: "tipo",
              rotulo: "Tipo",
              valor: f.tipo ?? "",
              opcoes: [
                { valor: "", rotulo: "Receitas e despesas" },
                { valor: "receita", rotulo: "Só receitas" },
                { valor: "despesa", rotulo: "Só despesas" },
              ],
            },
            { nome: "categoria", rotulo: "Categoria", valor: f.categoria ?? "", opcoes: [{ valor: "", rotulo: "Todas" }, ...categorias.map((c) => ({ valor: c.valor, rotulo: c.rotulo }))] },
            {
              nome: "status",
              rotulo: "Status",
              valor: f.status ?? "",
              opcoes: [{ valor: "", rotulo: "Todos" }, { valor: "em_aberto", rotulo: "Em aberto (previsto ou pendente)" }, ...(opcoes?.status ?? [])],
            },
            { nome: "origem", rotulo: "Origem", valor: f.origem ?? "", opcoes: [{ valor: "", rotulo: "Todas" }, ...(opcoes?.origens ?? [])] },
          ]}
        />
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada? (Um filtro inválido na URL também cai aqui: <Link href="/financeiro">limpe os filtros</Link>.)
        </p>
      ) : (
        <>
          <section className="grade-cards" aria-label="Resumo do período">
            <div className="card">
              <h3>Receitas</h3>
              <p className="card-valor">{moeda(lista.resumo.receitasCentavos)}</p>
              <p className="card-aux">{lista.periodo.todos ? "todo o período" : `de ${data(lista.periodo.inicio)} a ${data(lista.periodo.fim)}`}</p>
            </div>
            <div className="card">
              <h3>Despesas</h3>
              <p className="card-valor">{moeda(lista.resumo.despesasCentavos)}</p>
              <p className="card-aux">sem os cancelados</p>
            </div>
            <div className="card">
              <h3>Resultado simplificado</h3>
              <p className={`card-valor${lista.resumo.resultadoCentavos < 0 ? " valor-negativo" : ""}`}>{moeda(lista.resumo.resultadoCentavos)}</p>
              <p className="card-aux">receitas − despesas</p>
            </div>
            <div className="card">
              <h3>Em aberto</h3>
              <p className="card-valor">{numero(lista.resumo.emAberto)}</p>
              <p className="card-aux">
                a receber {moeda(lista.resumo.aReceberCentavos)} · a pagar {moeda(lista.resumo.aPagarCentavos)}
              </p>
            </div>
          </section>

          <div className="grade-ficha">
            <section className="bloco" aria-labelledby="t-desp-cat">
              <h2 id="t-desp-cat">Despesas por categoria</h2>
              <BarrasCategoria itens={lista.porCategoria.despesas} tipo="despesa" vazio="Nenhuma despesa no período." />
            </section>
            <section className="bloco" aria-labelledby="t-rec-cat">
              <h2 id="t-rec-cat">Receitas por categoria</h2>
              <BarrasCategoria itens={lista.porCategoria.receitas} tipo="receita" vazio="Nenhuma receita no período." />
            </section>
          </div>

          <section className="bloco" aria-labelledby="t-custo-lote">
            <h2 id="t-custo-lote">Custo acumulado por lote (estimado)</h2>
            <p className="bloco-descricao">Desde a formação do lote, sem depender do período: aquisição + alimentação + sanidade + outros custos ligados ao lote.</p>
            <div className="tabela-rolavel">
              <table className="tabela-dados">
                <caption className="sr-only">Custo consolidado de cada lote</caption>
                <thead>
                  <tr>
                    <th scope="col">Lote</th>
                    <th scope="col" className="col-num">Animais</th>
                    <th scope="col" className="col-num">Aquisição</th>
                    <th scope="col" className="col-num">Alimentação</th>
                    <th scope="col" className="col-num">Sanidade</th>
                    <th scope="col" className="col-num">Outros</th>
                    <th scope="col" className="col-num">Total</th>
                    <th scope="col" className="col-num">Vendas</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.custosPorLote.map((c) => (
                    <tr key={c.loteId}>
                      <th scope="row" className="col-texto">
                        <Link href={hrefLote(c.loteId)}>{c.loteNome}</Link>
                      </th>
                      <td>{numero(c.animaisAtivos)}</td>
                      <td>{moeda(c.aquisicaoCentavos)}</td>
                      <td>{moeda(c.alimentacaoCentavos)}</td>
                      <td>{moeda(c.sanidadeCentavos)}</td>
                      <td>{moeda(c.outrosCentavos)}</td>
                      <td>
                        <strong>{moeda(c.totalCentavos)}</strong>
                      </td>
                      <td>{moeda(c.receitaVendasCentavos)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bloco" aria-labelledby="t-lancamentos">
            <h2 id="t-lancamentos">Lançamentos ({numero(lista.total)})</h2>
            {lista.total === 0 ? (
              <p className="lista-vazia">Nenhum lançamento com esses filtros.</p>
            ) : (
              <>
                <div className="tabela-rolavel so-largo">
                  <table className="tabela-dados tabela-financeiro">
                    <caption className="sr-only">Lançamentos, do mais recente para o mais antigo</caption>
                    <thead>
                      <tr>
                        <th scope="col" className="col-num">Data</th>
                        <th scope="col" className="col-esq">Descrição</th>
                        <th scope="col">Categoria</th>
                        <th scope="col">Origem</th>
                        <th scope="col">Animal/lote</th>
                        <th scope="col" className="col-num">Status</th>
                        <th scope="col" className="col-num">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lista.lancamentos.map((l) => (
                        <tr key={l.id} data-cancelado={l.status === "cancelado" || undefined}>
                          <td>{data(l.dataCompetencia)}</td>
                          <th scope="row" className="col-texto">
                            <Link href={hrefLancamento(l.id)}>{l.descricao}</Link>
                            {l.contraparte ? <span className="texto-suave"> · {l.contraparte}</span> : null}
                          </th>
                          <td className="col-texto">{l.categoria}</td>
                          <td className="col-texto">{l.origem.rotulo}</td>
                          <td className="col-texto">
                            <Vinculo l={l} />
                          </td>
                          <td>
                            <EtiquetaLancamento l={l} />
                          </td>
                          <td className={`valor-dado valor-${l.tipo}`}>{valorComSinal(l.tipo, l.valorCentavos)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="cartoes-animais so-estreito">
                  {lista.lancamentos.map((l) => (
                    <li key={l.id} className="cartao-animal" data-cancelado={l.status === "cancelado" || undefined}>
                      <div className="cartao-topo cartao-topo-etiqueta">
                        <Link href={hrefLancamento(l.id)} className="cartao-nome">
                          {l.descricao}
                        </Link>
                        <EtiquetaLancamento l={l} />
                      </div>
                      <p className="cartao-meta">
                        {data(l.dataCompetencia)} · {l.categoria} · {l.origem.rotulo}
                      </p>
                      <p className={`cartao-peso valor-${l.tipo}`}>{valorComSinal(l.tipo, l.valorCentavos)}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
