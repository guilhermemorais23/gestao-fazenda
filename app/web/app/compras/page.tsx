import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarCompras } from "../../lib/api.ts";
import { PERIODOS_FINANCEIRO, hrefFornecedor, hrefLancamento, lerFiltrosFinanceiro } from "../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { data, moeda, numero } from "../../lib/formato.ts";
import FiltrosUrl from "../../components/FiltrosUrl";
import EtiquetaLancamento from "../../components/financeiro/EtiquetaLancamento";
import BotaoVoltar from "../../components/BotaoVoltar";
import VazioSimples from "../../components/VazioSimples";

export const metadata: Metadata = { title: "Compras — Fazenda Horizonte" };

// Compras (Parte 7, spec 14): as compras de animais (Entrada de animal) e de estoque (Entrada no
// estoque) juntas, com o fornecedor e a despesa que cada uma lançou. E o cadastro de fornecedores.
export default async function Compras({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const f = lerFiltrosFinanceiro(await searchParams, 90);
  const lista = await buscarCompras(f.periodo);
  return (
    <div className="pagina pagina-animais">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Compras</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href="/estoque/entrada" className="botao botao-principal">
              Comprar ração ou insumo
            </Link>
            <Link href="/animais/entrada" className="botao botao-secundario">
              Comprar animais
            </Link>
            <Link href="/compras/fornecedores/novo" className="botao botao-secundario">
              Novo fornecedor
            </Link>
          </div>
        </div>
        <p className="texto-suave">Cada compra lança uma única despesa no financeiro. A compra de ração também soma no estoque.</p>
        <FiltrosUrl
          base="/compras"
          campos={[{ nome: "periodo", rotulo: "Período", valor: String(f.periodo), padrao: "90", opcoes: PERIODOS_FINANCEIRO.map((p) => ({ valor: String(p.valor), rotulo: p.rotulo })) }]}
        />
      </header>
      <VazioSimples tela="compras" />
      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards" aria-label="Resumo das compras">
            <div className="card">
              <h3>Compras no período</h3>
              <p className="card-valor">{moeda(lista.totais.valorCentavos)}</p>
              <p className="card-aux">{lista.totais.compras === 1 ? "1 compra" : `${numero(lista.totais.compras)} compras`}</p>
            </div>
            <div className="card">
              <h3>Animais</h3>
              <p className="card-valor">{moeda(lista.totais.animaisCentavos)}</p>
            </div>
            <div className="card">
              <h3>Ração e insumos</h3>
              <p className="card-valor">{moeda(lista.totais.estoqueCentavos)}</p>
            </div>
          </section>

          <section className="bloco" aria-labelledby="t-compras">
            <h2 id="t-compras">Compras</h2>
            {lista.compras.length === 0 ? (
              <p className="lista-vazia">Nenhuma compra no período.</p>
            ) : (
              <div className="tabela-rolavel">
                <table className="tabela-dados">
                  <caption className="sr-only">Compras, da mais recente para a mais antiga</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="col-num">Data</th>
                      <th scope="col" className="col-esq">O que</th>
                      <th scope="col">Fornecedor</th>
                      <th scope="col" className="col-num">Valor</th>
                      <th scope="col" className="col-num">Pagamento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.compras.map((c) => (
                      <tr key={c.id}>
                        <td>{data(c.data)}</td>
                        <th scope="row" className="col-texto">
                          <Link href={c.href}>{c.descricao}</Link>
                          <span className="texto-suave"> · {c.tipo === "animais" ? "animais" : "estoque"}</span>
                        </th>
                        <td className="col-texto">
                          {c.fornecedorId ? <Link href={hrefFornecedor(c.fornecedorId)}>{c.fornecedor}</Link> : (c.fornecedor ?? <span className="texto-suave">Não informado</span>)}
                        </td>
                        <td>{moeda(c.valorCentavos)}</td>
                        <td>
                          {c.lancamentoId && c.status ? (
                            <Link href={hrefLancamento(c.lancamentoId)} aria-label={`Despesa da compra: ${c.statusRotulo}`}>
                              <EtiquetaLancamento l={{ status: c.status, tipo: "despesa" }} />
                            </Link>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="bloco" aria-labelledby="t-fornecedores">
            <h2 id="t-fornecedores">Fornecedores</h2>
            {lista.fornecedores.length === 0 ? (
              <p className="lista-vazia">Nenhum fornecedor cadastrado.</p>
            ) : (
              <ul className="lista">
                {lista.fornecedores.map((x) => (
                  <li key={x.id} className="item-linha">
                    <span>
                      <Link href={hrefFornecedor(x.id)}>{x.nome}</Link>
                      <span className="texto-suave">
                        {" "}
                        · {x.categoriaRotulo}
                        {x.status === "inativo" ? " · inativo" : ""}
                        {x.compras ? ` · ${x.compras === 1 ? "1 compra" : `${x.compras} compras`}` : ""}
                      </span>
                    </span>
                    <span className="valor-dado">{moeda(x.comprasCentavos)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="bloco-nota">As compras se ligam ao fornecedor pelo nome digitado na compra (sem diferenciar maiúsculas e acentos).</p>
          </section>
        </>
      )}
    </div>
  );
}
