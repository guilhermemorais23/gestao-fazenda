import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { connection } from "next/server";
import { buscarCompras } from "../../lib/api.ts";
import { PERIODOS_FINANCEIRO, hrefFornecedor, hrefLancamento } from "../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { data, moeda, numero } from "../../lib/formato.ts";
import {
  LIMITE_BUSCA_COMPRAS,
  POR_PAGINA_COMPRAS,
  PERIODO_PADRAO_COMPRAS,
  ROTULO_TIPO_COMPRA,
  abasCompras,
  filtrarCompras,
  hrefCompras,
  lerFiltrosCompras,
  ordenarFornecedores,
  resumoFornecedores,
} from "../../lib/listaCompras.ts";
import { paginar } from "../../lib/paginacao.ts";
import type { Compra } from "../../lib/tipos.ts";
import EtiquetaLancamento from "../../components/financeiro/EtiquetaLancamento";
import Icone from "../../components/Icone";
import Paginacao from "../../components/Paginacao";
import VazioSimples from "../../components/VazioSimples";
import CabecalhoTela from "../../components/visual/CabecalhoTela";
import CardIndicador from "../../components/visual/CardIndicador";
import "./compras.css";

export const metadata: Metadata = { title: "Compras — Fazenda Horizonte" };

function Tipo({ c }: { c: Compra }) {
  return <span className={`etiqueta cmp-tipo cmp-tipo-${c.tipo}`}>{ROTULO_TIPO_COMPRA[c.tipo]}</span>;
}

function Fornecedor({ c }: { c: Compra }) {
  if (c.fornecedorId) return <Link href={hrefFornecedor(c.fornecedorId)}>{c.fornecedor}</Link>;
  return <>{c.fornecedor ?? <span className="texto-suave">Não informado</span>}</>;
}

function Pagamento({ c }: { c: Compra }) {
  if (!c.lancamentoId || !c.status) return <span className="texto-suave">—</span>;
  return (
    <Link href={hrefLancamento(c.lancamentoId)} aria-label={`Despesa da compra: ${c.statusRotulo}`}>
      <EtiquetaLancamento l={{ status: c.status, tipo: "despesa" }} />
    </Link>
  );
}

// Compras (Parte 7, spec 14): as compras de animais (Entrada de animal) e de estoque (Entrada no
// estoque) juntas, com o fornecedor e a despesa que cada uma lançou. E o cadastro de fornecedores.
// Parte 12: visual novo. O período segue no mesmo ?periodo= (padrão 90 dias, vai para a API);
// tipo (?tipo=), busca (?q=) e página só no front. Descrição e fornecedor vêm do usuário: sempre texto.
export default async function Compras({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const params = await searchParams;
  const filtros = lerFiltrosCompras(params);
  const lista = await buscarCompras(filtros.periodo);
  const todas = lista?.compras ?? [];
  const filtradas = filtrarCompras(todas, filtros);
  const abas = abasCompras(todas, filtros);
  const pagina = paginar(filtradas, params.pagina, POR_PAGINA_COMPRAS);
  const fornecedores = ordenarFornecedores(lista?.fornecedores ?? []);
  const resumoForn = resumoFornecedores(fornecedores);
  const rotuloPeriodo = PERIODOS_FINANCEIRO.find((p) => p.valor === filtros.periodo)?.rotulo ?? "";

  return (
    <div className="pagina animais-v3 cmp-lista">
      <CabecalhoTela
        titulo="Compras"
        subtitulo="Cada compra lança uma única despesa no financeiro. A compra de ração também soma no estoque."
        acoes={
          <>
            <Link href="/estoque/entrada" className="botao botao-principal">
              <Icone nome="mais" tamanho={18} />
              Comprar ração ou insumo
            </Link>
            <Link href="/animais/entrada" className="botao botao-secundario">
              Comprar animais
            </Link>
            <Link href="/compras/fornecedores/novo" className="botao botao-secundario">
              Novo fornecedor
            </Link>
          </>
        }
      />
      <VazioSimples tela="compras" />

      <nav className="abas-especie cmp-abas" aria-label="Período das compras">
        {PERIODOS_FINANCEIRO.map((p) => (
          <Link
            key={String(p.valor)}
            href={hrefCompras({ ...filtros, periodo: p.valor })}
            className="aba-especie"
            aria-current={filtros.periodo === p.valor ? "page" : undefined}
            scroll={false}
          >
            {p.rotulo}
          </Link>
        ))}
      </nav>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="cmp-cards" aria-label="Resumo das compras">
            <CardIndicador
              icone="dinheiro"
              tom="verde"
              titulo="Compras no período"
              valor={moeda(lista.totais.valorCentavos)}
              sub={`${lista.totais.compras === 1 ? "1 compra" : `${numero(lista.totais.compras)} compras`} · ${rotuloPeriodo.toLowerCase()}`}
              href={hrefCompras({ ...filtros, tipo: null })}
              ativo={filtros.tipo === null}
            />
            <CardIndicador
              icone="rebanho"
              tom="azul"
              titulo="Animais"
              valor={moeda(lista.totais.animaisCentavos)}
              sub="Entradas de animal por compra"
              href={hrefCompras({ ...filtros, tipo: "animais" })}
              ativo={filtros.tipo === "animais"}
            />
            <CardIndicador
              icone="estoque"
              tom="amarelo"
              titulo="Ração e insumos"
              valor={moeda(lista.totais.estoqueCentavos)}
              sub="Entradas no estoque"
              href={hrefCompras({ ...filtros, tipo: "estoque" })}
              ativo={filtros.tipo === "estoque"}
            />
          </section>

          <div className="cmp-barra">
            <nav className="abas-especie cmp-abas" aria-label="Tipo de compra">
              {abas.map((a) => (
                <Link
                  key={a.valor || "todas"}
                  href={hrefCompras({ ...filtros, tipo: a.valor || null })}
                  className="aba-especie"
                  aria-current={(filtros.tipo ?? "") === a.valor ? "page" : undefined}
                  scroll={false}
                >
                  {a.rotulo}
                  <span className="aba-especie-num">({a.n})</span>
                </Link>
              ))}
            </nav>
            <Form action="/compras" role="search" className="busca-v3" scroll={false}>
              <label htmlFor="busca-compras" className="sr-only">
                Buscar compra por produto, fornecedor ou documento
              </label>
              <span className="busca-v3-lupa" aria-hidden="true">
                <Icone nome="busca" tamanho={18} />
              </span>
              <input
                id="busca-compras"
                name="q"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={LIMITE_BUSCA_COMPRAS}
                placeholder="Buscar por produto, fornecedor ou documento..."
                defaultValue={filtros.q}
                key={filtros.q}
              />
              {filtros.periodo !== PERIODO_PADRAO_COMPRAS ? <input type="hidden" name="periodo" value={String(filtros.periodo)} /> : null}
              {filtros.tipo ? <input type="hidden" name="tipo" value={filtros.tipo} /> : null}
            </Form>
          </div>

          <section aria-labelledby="titulo-compras" className="resultado-animais">
            <h2 id="titulo-compras" className="sr-only" aria-live="polite">
              {filtradas.length === 1 ? "1 compra" : `${filtradas.length} compras`}
            </h2>
            {todas.length === 0 ? (
              <p className="aviso" role="status">
                Nenhuma compra no período.
              </p>
            ) : filtradas.length === 0 ? (
              <p className="aviso" role="status">
                Nenhuma compra com esses filtros.{" "}
                <Link href={hrefCompras({ ...filtros, tipo: null, q: "" })} className="link-acao" scroll={false}>
                  Limpar filtros
                </Link>
              </p>
            ) : (
              <div className="lista-animais">
                <div className="cartao-tabela">
                  <table className="tabela-animais tabela-animais-v3 cmp-tabela">
                    <caption className="sr-only">Compras, da mais recente para a mais antiga</caption>
                    <thead>
                      <tr>
                        <th scope="col">Data</th>
                        <th scope="col">O que</th>
                        <th scope="col">Tipo</th>
                        <th scope="col">Fornecedor</th>
                        <th scope="col" className="col-numero">
                          Valor
                        </th>
                        <th scope="col" className="col-centro">
                          Pagamento
                        </th>
                        <th scope="col" className="col-centro">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagina.itens.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <time dateTime={c.data} className="cmp-data">
                              {data(c.data)}
                            </time>
                          </td>
                          <th scope="row">
                            <Link href={c.href} className="cmp-descricao">
                              {c.descricao}
                            </Link>
                            {c.documento ? <span className="cmp-sub">{c.documento}</span> : null}
                          </th>
                          <td>
                            <Tipo c={c} />
                          </td>
                          <td className="col-nome">
                            <Fornecedor c={c} />
                          </td>
                          <td className="col-numero valor-dado">{moeda(c.valorCentavos)}</td>
                          <td className="col-centro">
                            <Pagamento c={c} />
                          </td>
                          <td>
                            <div className="acoes-linha">
                              <Link href={c.href} className="botao-linha" aria-label={`Ver compra: ${c.descricao}`} title="Ver compra">
                                <Icone nome="olho" tamanho={18} />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <ul className="cartoes-animais cmp-cartoes">
                    {pagina.itens.map((c) => (
                      <li key={c.id} className="cartao-animal">
                        <div className="cartao-topo">
                          <Link href={c.href} className="cmp-descricao">
                            {c.descricao}
                          </Link>
                          <Tipo c={c} />
                        </div>
                        <p className="cartao-meta">
                          <time dateTime={c.data}>{data(c.data)}</time> · <Fornecedor c={c} />
                        </p>
                        <dl className="cartao-numeros">
                          <div>
                            <dt>Valor</dt>
                            <dd>{moeda(c.valorCentavos)}</dd>
                          </div>
                          <div>
                            <dt>Pagamento</dt>
                            <dd>
                              <Pagamento c={c} />
                            </dd>
                          </div>
                        </dl>
                      </li>
                    ))}
                  </ul>

                  <Paginacao p={pagina} base="/compras" params={params} sempreMostrando unidade={pagina.total === 1 ? "compra" : "compras"} comTexto />
                </div>
              </div>
            )}
          </section>

          <section className="vg-painel" aria-labelledby="t-fornecedores">
            <div className="cmp-painel-topo">
              <h2 id="t-fornecedores">Fornecedores</h2>
              <p className="texto-suave cmp-painel-resumo">
                {resumoForn.total === 1 ? "1 cadastrado" : `${numero(resumoForn.total)} cadastrados`} · {numero(resumoForn.ativos)} {resumoForn.ativos === 1 ? "ativo" : "ativos"}
              </p>
            </div>
            {fornecedores.length === 0 ? (
              <p className="cmp-vazio">Nenhum fornecedor cadastrado.</p>
            ) : (
              <ul className="cmp-fornecedores">
                {fornecedores.map((x) => (
                  <li key={x.id} className="cmp-fornecedor">
                    <span className="cmp-fornecedor-icone" aria-hidden="true">
                      <Icone nome="estoque" tamanho={18} />
                    </span>
                    <span className="cmp-fornecedor-textos">
                      <Link href={hrefFornecedor(x.id)} className="cmp-descricao">
                        {x.nome}
                      </Link>
                      <span className="cmp-sub">
                        {x.categoriaRotulo}
                        {x.compras ? ` · ${x.compras === 1 ? "1 compra" : `${x.compras} compras`}` : " · sem compras"}
                      </span>
                    </span>
                    <span className="cmp-fornecedor-fim">
                      {x.status === "inativo" ? <span className="etiqueta etiqueta-neutra">Inativo</span> : null}
                      <span className="valor-dado">{moeda(x.comprasCentavos)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="cmp-nota">As compras se ligam ao fornecedor pelo nome digitado na compra (sem diferenciar maiúsculas e acentos).</p>
          </section>
        </>
      )}
    </div>
  );
}
