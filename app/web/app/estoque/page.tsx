import type { Metadata } from "next";
import type { ReactNode } from "react";
import Form from "next/form";
import Link from "next/link";
import { buscarEstoque, buscarInicio, buscarSessao } from "../../lib/api.ts";
import { mostrarBoasVindas, temFiltroNaUrl } from "../../lib/boasVindas.ts";
import BoasVindas from "../../components/BoasVindas";
import { hrefConsumo, hrefEntradaEstoque, hrefProduto, qtd } from "../../lib/estoque.ts";
import { moeda, numero } from "../../lib/formato.ts";
import { perfilDaSessao } from "../../lib/listaAnimais.ts";
import type { Perfil } from "../../lib/listaAnimais.ts";
import {
  LIMITE_BUSCA_ESTOQUE,
  POR_PAGINA_PADRAO,
  ROTULO_SITUACAO,
  abasEstoque,
  acoesDoProduto,
  dicaCobertura,
  filtrarEstoque,
  hrefEditarProduto,
  hrefEstoque,
  iconeProduto,
  lerFiltrosEstoque,
  resumoEstoque,
  situacaoProduto,
  subtituloProduto,
  textoCobertura,
  tomCobertura,
  valorUnitario,
} from "../../lib/listaEstoque.ts";
import type { FiltrosEstoque } from "../../lib/listaEstoque.ts";
import { paginar } from "../../lib/paginacao.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import type { ProdutoDaListaEstoque } from "../../lib/tipos.ts";
import BotaoVoltar from "../../components/BotaoVoltar";
import Icone from "../../components/Icone";
import Paginacao from "../../components/Paginacao";
import IconeEstoque from "../../components/estoque/IconeEstoque";
import MenuAcoesProduto from "../../components/estoque/MenuAcoesProduto";
import ExportarEstoque from "../../components/estoque/ExportarEstoque";
import PorPaginaEstoque from "../../components/estoque/PorPaginaEstoque";
import "./estoque.css";

export const metadata: Metadata = { title: "Estoque — Fazenda Horizonte" };

function Card({ href, tom, icone, titulo, valor, ativo }: { href: string | null; tom: string; icone: ReactNode; titulo: string; valor: string; ativo?: boolean }) {
  const dentro = (
    <>
      <span className={`vg-card-icone est-icone-${tom}`}>
        {icone}
      </span>
      <span className="vg-card-textos">
        <span className="vg-card-valor">{valor}</span>
        <span className="vg-card-titulo">{titulo}</span>
      </span>
    </>
  );
  const classe = `vg-card est-card est-card-${tom}`;
  if (!href) return <div className={classe}>{dentro}</div>;
  return (
    <Link href={href} className={classe} aria-current={ativo ? "true" : undefined}>
      {dentro}
    </Link>
  );
}

function Situacao({ p }: { p: ProdutoDaListaEstoque }) {
  const s = situacaoProduto(p);
  return <span className={`etiqueta est-sit est-sit-${s}`}>{ROTULO_SITUACAO[s]}</span>;
}

function Cobertura({ p }: { p: ProdutoDaListaEstoque }) {
  const tom = tomCobertura(p.coberturaDias);
  return (
    <span className={tom ? `est-cob est-cob-${tom}` : "est-cob"} title={dicaCobertura(p)}>
      {textoCobertura(p.coberturaDias)}
      <span className="sr-only">. {dicaCobertura(p)}</span>
    </span>
  );
}

function Produto({ p, tamanho }: { p: ProdutoDaListaEstoque; tamanho: number }) {
  return (
    <span className="est-produto">
      <span className="est-produto-icone" style={{ width: tamanho, height: tamanho }}>
        <IconeEstoque nome={iconeProduto(p.categoria)} tamanho={Math.round(tamanho * 0.55)} />
      </span>
      <span className="est-produto-textos">
        <Link href={hrefProduto(p.id)} className="est-produto-nome">
          {p.nome}
        </Link>
        <span className="est-produto-sub">{subtituloProduto(p)}</span>
      </span>
    </span>
  );
}

function Acoes({ p, perfil }: { p: ProdutoDaListaEstoque; perfil: Perfil }) {
  return (
    <div className="acoes-linha">
      <Link href={hrefProduto(p.id)} className="botao-linha" aria-label={`Ver ficha e histórico de ${p.nome}`} title="Ver ficha e histórico">
        <Icone nome="olho" tamanho={18} />
      </Link>
      {perfil === "administrador" ? (
        <Link href={hrefEditarProduto(p.id)} className="botao-linha so-admin" aria-label={`Editar ${p.nome}`} title="Editar">
          <Icone nome="lapis" tamanho={18} />
        </Link>
      ) : null}
      <MenuAcoesProduto acoes={acoesDoProduto(p, perfil)} quem={p.nome} />
    </div>
  );
}

function textoFiltroSituacao(f: FiltrosEstoque): string | null {
  if (f.sit === "critico") return "Mostrando só os itens críticos.";
  if (f.sit === "abaixo") return "Mostrando só os itens abaixo do mínimo.";
  return null;
}

// Estoque (visual da imagem aprovada): cards, abas por categoria, busca e ações numa barra, e a
// tabela num cartão com cobertura, situação e paginação. O saldo sai das movimentações e o
// valor do custo médio móvel (D1), tudo pronto da API; filtros e páginas são da URL
// (searchParams é assíncrono no Next 16). O Campo não vê R$ (a API já manda sem), nem
// Entrada, Novo item e Editar; ele lança a saída (consumo).
export default async function Estoque({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const [lista, sessao, inicio] = await Promise.all([buscarEstoque(), buscarSessao(), buscarInicio()]);
  // Parte 11: nenhum produto na fazenda do cliente = boas-vindas.
  if (inicio && mostrarBoasVindas("estoque", inicio, temFiltroNaUrl(params))) return <BoasVindas tela="estoque" contagens={inicio.contagens} />;
  const perfil = perfilDaSessao(sessao);
  const admin = perfil === "administrador";
  const todos = lista?.itens ?? [];
  const filtros = lerFiltrosEstoque(params, [...new Set(todos.map((p) => p.categoria))]);
  const filtrados = filtrarEstoque(todos, filtros);
  const abas = abasEstoque(todos, filtros);
  const resumo = resumoEstoque(todos, admin ? (lista?.totais.valorEstimadoCentavos ?? null) : null);
  const pagina = paginar(filtrados, params.pagina, filtros.por);
  const avisoFiltro = textoFiltroSituacao(filtros);

  return (
    <div className="pagina animais-v3 estoque-v2">
      <BotaoVoltar />
      <header className="cabecalho">
        <h1>Estoque</h1>
        <p className="cabecalho-subtitulo">Controle de produtos, insumos e materiais da fazenda</p>
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-resumo est-cards" aria-label="Resumo do estoque" data-admin={admin || undefined}>
            <Card href={hrefEstoque({ ...filtros, sit: null })} tom="verde" icone={<IconeEstoque nome="caixa" tamanho={24} />} titulo="Itens em estoque" valor={numero(resumo.emEstoque)} />
            <Card
              href={hrefEstoque({ ...filtros, sit: filtros.sit === "critico" ? null : "critico" })}
              tom="vermelho"
              icone={<Icone nome="alerta" tamanho={24} />}
              titulo="Itens críticos"
              valor={numero(resumo.criticos)}
              ativo={filtros.sit === "critico"}
            />
            <Card
              href={hrefEstoque({ ...filtros, sit: filtros.sit === "abaixo" ? null : "abaixo" })}
              tom="laranja"
              icone={<IconeEstoque nome="seta-baixo" tamanho={24} />}
              titulo="Abaixo do mínimo"
              valor={numero(resumo.abaixoMinimo)}
              ativo={filtros.sit === "abaixo"}
            />
            {admin && resumo.valorCentavos !== null ? (
              <Card href={null} tom="verde" icone={<IconeEstoque nome="moedas" tamanho={24} />} titulo="Valor total em estoque" valor={moeda(resumo.valorCentavos)} />
            ) : null}
          </section>

          <nav className="abas-especie est-abas" aria-label="Categorias de produto">
            {abas.map((a) => {
              const ativa = (filtros.cat ?? "") === a.valor;
              return (
                <Link key={a.valor || "todos"} href={hrefEstoque({ ...filtros, cat: a.valor || null })} className="aba-especie" aria-current={ativa ? "page" : undefined} scroll={false}>
                  {a.rotulo}
                  <span className="aba-especie-num">({a.n})</span>
                </Link>
              );
            })}
          </nav>

          <div className="est-barra">
            <Form action="/estoque" role="search" className="busca-v3 est-busca" scroll={false}>
              <label htmlFor="busca-estoque" className="sr-only">
                Buscar produto no estoque
              </label>
              <span className="busca-v3-lupa" aria-hidden="true">
                <Icone nome="busca" tamanho={18} />
              </span>
              <input
                id="busca-estoque"
                name="q"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={LIMITE_BUSCA_ESTOQUE}
                placeholder="Buscar produto no estoque..."
                defaultValue={filtros.q}
                key={filtros.q}
              />
              {filtros.cat ? <input type="hidden" name="cat" value={filtros.cat} /> : null}
              {filtros.sit ? <input type="hidden" name="sit" value={filtros.sit} /> : null}
              {filtros.por !== POR_PAGINA_PADRAO ? <input type="hidden" name="por" value={filtros.por} /> : null}
            </Form>
            <div className="est-barra-botoes">
              <ExportarEstoque itens={filtrados} comValores={admin} />
              {admin ? (
                <Link href={hrefEntradaEstoque()} className="botao botao-secundario so-admin">
                  <IconeEstoque nome="entrada" tamanho={18} />
                  Entrada
                </Link>
              ) : null}
              <Link href={hrefConsumo()} className="botao botao-secundario" title="Saída por consumo de um lote">
                <IconeEstoque nome="saida" tamanho={18} />
                Saída
              </Link>
              {admin ? (
                <Link href="/estoque/produtos/novo" className="botao botao-principal so-admin">
                  <Icone nome="mais" tamanho={18} />
                  Novo item
                </Link>
              ) : null}
            </div>
          </div>

          {avisoFiltro || filtros.q ? (
            <p className="est-filtro-ativo" role="status">
              {avisoFiltro}
              {filtros.q ? ` Busca: “${filtros.q}”.` : ""}{" "}
              <Link href={hrefEstoque({ ...filtros, sit: null, q: "" })} className="link-acao" scroll={false}>
                Limpar
              </Link>
            </p>
          ) : null}

          <section aria-labelledby="titulo-estoque" className="resultado-animais">
            <h2 id="titulo-estoque" className="sr-only" aria-live="polite">
              {filtrados.length === 1 ? "1 item" : `${filtrados.length} itens`}
            </h2>
            {todos.length === 0 ? (
              <p className="aviso" role="status">
                Nenhum produto cadastrado.
              </p>
            ) : filtrados.length === 0 ? (
              <p className="aviso" role="status">
                Nenhum item com esses filtros.
              </p>
            ) : (
              <div className="lista-animais">
                <div className={admin ? "cartao-tabela est-com-valores" : "cartao-tabela"}>
                  <table className="tabela-animais tabela-animais-v3 est-tabela" data-admin={admin || undefined}>
                    <caption className="sr-only">Produtos do estoque</caption>
                    <thead>
                      <tr>
                        <th scope="col">Produto</th>
                        <th scope="col">Categoria</th>
                        <th scope="col" className="col-numero">
                          Estoque atual
                        </th>
                        <th scope="col" className="col-numero">
                          Estoque mínimo
                        </th>
                        <th scope="col" className="col-centro">
                          Cobertura
                        </th>
                        {admin ? (
                          <>
                            <th scope="col" className="col-numero">
                              Valor unitário
                            </th>
                            <th scope="col" className="col-numero">
                              Valor total
                            </th>
                          </>
                        ) : null}
                        <th scope="col" className="col-centro">
                          Situação
                        </th>
                        <th scope="col" className="col-centro">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagina.itens.map((p) => (
                        <tr key={p.id}>
                          <th scope="row">
                            <Produto p={p} tamanho={36} />
                          </th>
                          <td>{p.categoriaRotulo}</td>
                          <td className="col-numero valor-dado">{qtd(p.saldo, p.unidade)}</td>
                          <td className="col-numero">{qtd(p.estoqueMinimo, p.unidade)}</td>
                          <td className="col-centro">
                            <Cobertura p={p} />
                          </td>
                          {admin ? (
                            <>
                              <td className="col-numero">{valorUnitario(p)}</td>
                              <td className="col-numero">{moeda(p.valorEstimadoCentavos)}</td>
                            </>
                          ) : null}
                          <td className="col-centro">
                            <Situacao p={p} />
                          </td>
                          <td>
                            <Acoes p={p} perfil={perfil} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <ul className="cartoes-animais est-cartoes">
                    {pagina.itens.map((p) => (
                      <li key={p.id} className="cartao-animal">
                        <div className="cartao-topo">
                          <Produto p={p} tamanho={44} />
                          <MenuAcoesProduto acoes={acoesDoProduto(p, perfil)} quem={p.nome} />
                        </div>
                        <div className="cartao-etiquetas">
                          <span className="etiqueta est-cat">{p.categoriaRotulo}</span>
                          <Situacao p={p} />
                        </div>
                        <dl className="cartao-numeros">
                          <div>
                            <dt>Estoque atual</dt>
                            <dd>{qtd(p.saldo, p.unidade)}</dd>
                          </div>
                          <div>
                            <dt>Mínimo</dt>
                            <dd>{qtd(p.estoqueMinimo, p.unidade)}</dd>
                          </div>
                          <div>
                            <dt>Cobertura</dt>
                            <dd>
                              <Cobertura p={p} />
                            </dd>
                          </div>
                          {admin ? (
                            <>
                              <div>
                                <dt>Valor unitário</dt>
                                <dd>{valorUnitario(p)}</dd>
                              </div>
                              <div>
                                <dt>Valor total</dt>
                                <dd>{moeda(p.valorEstimadoCentavos)}</dd>
                              </div>
                            </>
                          ) : null}
                        </dl>
                      </li>
                    ))}
                  </ul>

                  <div className="est-rodape">
                    <Paginacao p={pagina} base="/estoque" params={params} sempreMostrando unidade={pagina.total === 1 ? "item" : "itens"} />
                    <PorPaginaEstoque filtros={filtros} />
                  </div>
                </div>
              </div>
            )}
          </section>

          <p className="texto-suave est-nota">
            O saldo sai das movimentações{admin ? " e o valor usa o custo médio móvel" : ""}. A cobertura divide o saldo pelo consumo médio dos últimos 30 dias.
            {admin ? " A compra lança uma despesa no financeiro; o consumo baixa o estoque e o custo vai para o lote, sem despesa nova." : " O consumo baixa o estoque e o custo vai para o lote."}
          </p>
        </>
      )}
    </div>
  );
}
