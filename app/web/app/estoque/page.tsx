import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarEstoque } from "../../lib/api.ts";
import { custoPorUnidade, hrefConsumo, hrefEntradaEstoque, hrefProduto, qtd } from "../../lib/estoque.ts";
import { data, moeda, numero } from "../../lib/formato.ts";
import type { ProdutoDoEstoque } from "../../lib/tipos.ts";
import { EtiquetaEstoque } from "../../components/estoque/EtiquetaEstoque";
import BotaoVoltar from "../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Estoque — Fazenda Horizonte" };

function Acoes({ p }: { p: ProdutoDoEstoque }) {
  if (p.status === "inativo") {
    return (
      <div className="acoes-linha">
        <Link href={hrefProduto(p.id)} className="botao botao-secundario botao-pequeno" aria-label={`Ver ${p.nome}`}>
          Ver
        </Link>
      </div>
    );
  }
  return (
    <div className="acoes-linha">
      <Link href={hrefEntradaEstoque(p.id)} className="botao botao-secundario botao-pequeno so-admin" aria-label={`Entrada de ${p.nome}`}>
        Entrada
      </Link>
      <Link href={hrefConsumo(p.id)} className="botao botao-secundario botao-pequeno" aria-label={`Consumo de ${p.nome}`}>
        Consumo
      </Link>
    </div>
  );
}

// Estoque (Parte 6, spec 9): saldo de cada produto (sempre calculado das movimentações), mínimo,
// valor em estoque pelo custo médio móvel (D1) e o alerta automático de estoque mínimo.
export default async function Estoque() {
  await connection();
  const lista = await buscarEstoque();

  return (
    <div className="pagina pagina-lotes">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Estoque</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href={hrefEntradaEstoque()} className="botao botao-principal so-admin">
              Entrada
            </Link>
            <Link href={hrefConsumo()} className="botao botao-secundario">
              Consumo
            </Link>
            <Link href="/estoque/produtos/novo" className="botao botao-secundario so-admin">
              Novo produto
            </Link>
          </div>
        </div>
        <p className="texto-suave">
          A compra lança uma despesa no financeiro; o consumo baixa o estoque e o custo vai para o lote, sem despesa nova. O saldo sai das movimentações.
        </p>
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards" aria-label="Resumo do estoque">
            <div className="card">
              <h3>Produtos</h3>
              <p className="card-valor">{numero(lista.total)}</p>
            </div>
            <div className="card">
              <h3>Valor em estoque</h3>
              <p className="card-valor">{moeda(lista.totais.valorEstimadoCentavos)}</p>
              <p className="card-aux">Pelo custo médio móvel.</p>
            </div>
            <div className="card">
              <h3>Abaixo do mínimo</h3>
              <p className="card-valor">{numero(lista.totais.abaixoMinimo)}</p>
              <p className="card-aux">Cada um tem um alerta automático.</p>
            </div>
          </section>

          {lista.total === 0 ? (
            <p className="aviso" role="status">
              Nenhum produto cadastrado.
            </p>
          ) : (
            <section aria-labelledby="titulo-estoque" className="resultado-animais">
              <h2 id="titulo-estoque" className="contagem">
                {lista.total === 1 ? "1 produto" : `${lista.total} produtos`}
              </h2>
              <div className="lista-animais">
                <table className="tabela-animais">
                  <caption className="sr-only">Produtos do estoque</caption>
                  <thead>
                    <tr>
                      <th scope="col">Produto</th>
                      <th scope="col">Categoria</th>
                      <th scope="col" className="col-numero">
                        Saldo
                      </th>
                      <th scope="col" className="col-numero">
                        Mínimo
                      </th>
                      <th scope="col" className="col-numero">
                        Custo médio
                      </th>
                      <th scope="col" className="col-numero">
                        Valor
                      </th>
                      <th scope="col">Situação</th>
                      <th scope="col">
                        <span className="sr-only">Ações</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.itens.map((p) => (
                      <tr key={p.id}>
                        <th scope="row" className="col-nome">
                          <Link href={hrefProduto(p.id)}>{p.nome}</Link>
                        </th>
                        <td>{p.categoriaRotulo}</td>
                        <td className="col-numero valor-dado">{qtd(p.saldo, p.unidade)}</td>
                        <td className="col-numero">{qtd(p.estoqueMinimo, p.unidade)}</td>
                        <td className="col-numero">{custoPorUnidade(p.custoMedioCentavos, p.unidade)}</td>
                        <td className="col-numero">{moeda(p.valorEstimadoCentavos)}</td>
                        <td>
                          <EtiquetaEstoque p={p} />
                        </td>
                        <td>
                          <Acoes p={p} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <ul className="cartoes-animais">
                  {lista.itens.map((p) => (
                    <li key={p.id} className="cartao-animal">
                      <div className="cartao-topo">
                        <Link href={hrefProduto(p.id)} className="cartao-nome">
                          {p.nome}
                        </Link>
                        <EtiquetaEstoque p={p} />
                      </div>
                      <p className="cartao-meta">
                        {p.categoriaRotulo} · mínimo {qtd(p.estoqueMinimo, p.unidade)}
                        {p.ultimaMovimentacao ? ` · última movimentação ${data(p.ultimaMovimentacao)}` : ""}
                      </p>
                      <p className="cartao-peso">
                        {qtd(p.saldo, p.unidade)} · {moeda(p.valorEstimadoCentavos)}
                      </p>
                      <p className="cartao-meta">Custo médio {custoPorUnidade(p.custoMedioCentavos, p.unidade)}</p>
                      <Acoes p={p} />
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
