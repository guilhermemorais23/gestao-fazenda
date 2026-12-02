import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import "./financeiro.css";
import { buscarFinanceiro, buscarInicio, buscarOpcoesFinanceiro, buscarPainelFinanceiro } from "../../lib/api.ts";
import { mostrarBoasVindas, temFiltroNaUrl } from "../../lib/boasVindas.ts";
import BoasVindas from "../../components/BoasVindas";
import { PERIODOS_FINANCEIRO, hrefLancamento, lerFiltrosFinanceiro, valorComSinal } from "../../lib/financeiro.ts";
import { ANCORA_LISTA, cardsFinanceiro, hrefLista, hrefNovo, textoPeriodo } from "../../lib/financeiroPainel.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { data, moeda, numero } from "../../lib/formato.ts";
import { hrefLote } from "../../lib/lotes.ts";
import { paginar } from "../../lib/paginacao.ts";
import type { Lancamento } from "../../lib/tipos.ts";
import FiltrosUrl from "../../components/FiltrosUrl";
import Icone from "../../components/Icone";
import Paginacao from "../../components/Paginacao";
import BotaoVoltar from "../../components/BotaoVoltar";
import Cartao from "../../components/visao/Cartao";
import BarrasCategoria from "../../components/financeiro/BarrasCategoria";
import BarrasMensais from "../../components/financeiro/BarrasMensais";
import CardFinanceiro from "../../components/financeiro/CardFinanceiro";
import ContasAVencer from "../../components/financeiro/ContasAVencer";
import EtiquetaLancamento from "../../components/financeiro/EtiquetaLancamento";
import RoscaDespesas from "../../components/financeiro/RoscaDespesas";
import UltimasMovimentacoes, { EtiquetaTipo } from "../../components/financeiro/UltimasMovimentacoes";

export const metadata: Metadata = { title: "Financeiro — Fazenda Horizonte" };

function Vinculo({ l }: { l: Lancamento }) {
  if (l.animalCodigo) return <Link href={`/animais/${encodeURIComponent(l.animalCodigo)}`}>{l.animalCodigo}</Link>;
  if (l.loteId && l.loteNome) return <Link href={hrefLote(l.loteId)}>{l.loteNome}</Link>;
  return <span className="texto-suave">—</span>;
}

const VER_TODAS = (
  <>
    Ver todas <span aria-hidden="true">→</span>
  </>
);

// Financeiro (Parte 7, spec 13) no visual da imagem aprovada em 30/11: 5 cards com variação,
// receitas x despesas dos últimos 6 meses (barras), despesas por categoria (rosca), últimas
// movimentações e contas a vencer. Embaixo, a lista completa com filtros e paginação (âncora
// #lancamentos), o custo por lote e as receitas por categoria. Tudo por competência e sem os
// cancelados; o consumo de estoque não é lançamento (sem dupla contagem).
export default async function Financeiro({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const params = await searchParams;
  const f = lerFiltrosFinanceiro(params);
  // O Campo cai em "Sem acesso" pelo 403 do Financeiro (a contagem de dinheiro dele vem null).
  const [lista, opcoes, painel, inicio] = await Promise.all([buscarFinanceiro(f), buscarOpcoesFinanceiro(), buscarPainelFinanceiro(f.periodo), buscarInicio()]);
  // Parte 11: nenhum lançamento na fazenda do cliente = boas-vindas.
  if (inicio && mostrarBoasVindas("financeiro", inicio, temFiltroNaUrl(params))) return <BoasVindas tela="financeiro" contagens={inicio.contagens} />;
  const categorias = opcoes ? [...opcoes.categorias.despesa, ...opcoes.categorias.receita] : [];

  return (
    <div className="pagina financeiro-v2">
      <BotaoVoltar />
      <header className="fin-cabecalho">
        <div className="fin-cabecalho-titulo">
          <div className="fin-titulo-linha">
            <h1>Financeiro</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <p className="cabecalho-subtitulo">Controle de receitas, despesas e resultado da fazenda</p>
        </div>
        <div className="fin-acoes">
          <Link href={hrefNovo("receita")} className="botao botao-principal">
            <Icone nome="mais" tamanho={18} />
            Nova receita
          </Link>
          <Link href={hrefNovo("despesa")} className="botao botao-principal">
            <Icone nome="mais" tamanho={18} />
            Nova despesa
          </Link>
        </div>
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada? (Um filtro inválido na URL também cai aqui: <Link href="/financeiro">limpe os filtros</Link>.)
        </p>
      ) : (
        <>
          <p className="fin-periodo">
            <span>
              <strong>{textoPeriodo(lista.periodo)}</strong>
              {lista.periodo.todos ? null : <span className="texto-suave"> · variação contra os {lista.periodo.dias} dias anteriores</span>}
            </span>
            <a href="#filtros-financeiro" className="link-acao">
              Mudar o período
            </a>
          </p>

          <section className="fin-cards" aria-label="Resumo do período">
            {cardsFinanceiro(lista, painel, f).map((c) => (
              <CardFinanceiro key={c.chave} card={c} />
            ))}
          </section>

          <div className="fin-grade fin-grade-graficos">
            <Cartao titulo="Receitas x Despesas (últimos 6 meses)" id="t-fin-meses">
              {painel ? <BarrasMensais pontos={painel.meses.pontos} /> : <p className="lista-vazia">Não foi possível carregar o gráfico dos meses.</p>}
            </Cartao>
            <Cartao titulo="Despesas por categoria" id="t-fin-categorias" className="fin-painel-rosca">
              <RoscaDespesas itens={lista.porCategoria.despesas} />
            </Cartao>
          </div>

          <div className="fin-grade fin-grade-listas">
            <Cartao
              titulo="Últimas movimentações"
              id="t-fin-ultimas"
              extra={
                <a href={`#${ANCORA_LISTA}`} className="link-acao">
                  {VER_TODAS}
                </a>
              }
            >
              {painel ? <UltimasMovimentacoes itens={painel.ultimas} /> : <p className="lista-vazia">Não foi possível carregar as últimas movimentações.</p>}
            </Cartao>
            <Cartao
              titulo="Contas a vencer"
              id="t-fin-contas"
              extra={
                <Link href={hrefLista({ ...f, periodo: "todos", tipo: null, categoria: null, origem: null, status: "em_aberto" })} className="link-acao">
                  {VER_TODAS}
                </Link>
              }
            >
              {painel ? <ContasAVencer contas={painel.aVencer} /> : <p className="lista-vazia">Não foi possível carregar as contas a vencer.</p>}
            </Cartao>
          </div>

          <div id={ANCORA_LISTA} className="fin-ancora">
            <Cartao titulo={`Todos os lançamentos (${numero(lista.total)})`} id="t-lancamentos" className="fin-lista">
              <p className="bloco-descricao">
                Compras de animais e de estoque e as vendas lançam sozinhas, uma vez só. O consumo de ração não lança despesa: o custo vai para o lote. Clique na descrição para ver ou editar.
              </p>
              <div id="filtros-financeiro" className="fin-filtros">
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
              </div>
              {lista.total === 0 ? (
                <p className="lista-vazia">Nenhum lançamento com esses filtros.</p>
              ) : (
                (() => {
                  const p = paginar(lista.lancamentos, params.pagina);
                  return (
                    <>
                      <div className="tabela-rolavel so-largo">
                        <table className="tabela-dados tabela-financeiro fin-tabela-completa">
                          <caption className="sr-only">Lançamentos, do mais recente para o mais antigo</caption>
                          <thead>
                            <tr>
                              <th scope="col" className="col-num">Data</th>
                              <th scope="col" className="col-esq">Descrição</th>
                              <th scope="col">Categoria</th>
                              <th scope="col">Tipo</th>
                              <th scope="col">Origem</th>
                              <th scope="col">Animal/lote</th>
                              <th scope="col" className="col-num">Status</th>
                              <th scope="col" className="col-num">Valor</th>
                            </tr>
                          </thead>
                          <tbody>
                            {p.itens.map((l) => (
                              <tr key={l.id} data-cancelado={l.status === "cancelado" || undefined}>
                                <td>{data(l.dataCompetencia)}</td>
                                <th scope="row" className="col-texto">
                                  <Link href={hrefLancamento(l.id)}>{l.descricao}</Link>
                                  {l.contraparte ? <span className="texto-suave"> · {l.contraparte}</span> : null}
                                </th>
                                <td className="col-texto">{l.categoria}</td>
                                <td className="col-texto">
                                  <EtiquetaTipo tipo={l.tipo} />
                                </td>
                                <td className="col-texto">{l.origem.rotulo}</td>
                                <td className="col-texto">
                                  <Vinculo l={l} />
                                </td>
                                <td>
                                  <EtiquetaLancamento l={l} />
                                </td>
                                <td className={`valor-dado fin-valor-${l.tipo}`}>{valorComSinal(l.tipo, l.valorCentavos)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <ul className="cartoes-animais so-estreito">
                        {p.itens.map((l) => (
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
                            <p className={`cartao-peso fin-valor-${l.tipo}`}>{valorComSinal(l.tipo, l.valorCentavos)}</p>
                          </li>
                        ))}
                      </ul>
                      <Paginacao p={p} base="/financeiro" params={params} sempreMostrando unidade={p.total === 1 ? "lançamento" : "lançamentos"} comTexto />
                    </>
                  );
                })()
              )}
            </Cartao>
          </div>

          <div className="fin-grade fin-grade-detalhes">
            <Cartao titulo="Receitas por categoria" id="t-rec-cat">
              <BarrasCategoria itens={lista.porCategoria.receitas} tipo="receita" vazio="Nenhuma receita no período." />
            </Cartao>
            <Cartao titulo="Despesas por categoria (todas)" id="t-desp-cat">
              <BarrasCategoria itens={lista.porCategoria.despesas} tipo="despesa" vazio="Nenhuma despesa no período." />
            </Cartao>
          </div>

          <Cartao titulo="Custo acumulado por lote (estimado)" id="t-custo-lote">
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
          </Cartao>
        </>
      )}
    </div>
  );
}
