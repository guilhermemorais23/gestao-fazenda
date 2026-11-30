import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { ReactNode } from "react";
import { buscarProduto } from "../../../../lib/api.ts";
import { avisoEstoqueSalvo, custoPorUnidade, hrefConsumo, hrefEntradaEstoque, hrefProduto, qtd, valorAuditoriaProduto } from "../../../../lib/estoque.ts";
import type { ParametrosUrl } from "../../../../lib/filtros.ts";
import { data, moeda } from "../../../../lib/formato.ts";
import { hrefLote, idValido } from "../../../../lib/lotes.ts";
import HistoricoAlteracoes from "../../../../components/HistoricoAlteracoes";
import { EtiquetaEstoque } from "../../../../components/estoque/EtiquetaEstoque";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

// Título e página pedem o mesmo produto: o fetch tem signal (sem memoização do Next), então cache().
const produtoDoId = cache(buscarProduto);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idValido((await params).id);
  if (id === null) return { title: NAO_ENCONTRADA };
  const r = await produtoDoId(id);
  if (r && "naoEncontrado" in r) return { title: NAO_ENCONTRADA };
  return { title: r ? `${r.dados.produto.nome} — Estoque — Fazenda Horizonte` : "Produto — Fazenda Horizonte" };
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// Produto do estoque (Parte 6): saldo, mínimo, custo médio (D1) e o histórico de movimentações com
// o saldo depois de cada uma. Entrada = compra (com a despesa); consumo = fornecimento a um lote.
export default async function DetalheDoProduto({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const busca = await searchParams;
  const r = await produtoDoId(id);
  if (r && "naoEncontrado" in r) notFound();

  if (r === null) {
    return (
      <div className="pagina pagina-ficha">
        <p>
          <Link href="/estoque" className="link-acao">
            ← Voltar para o estoque
          </Link>
        </p>
        <h1>Produto</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }

  const { produto: p, movimentacoes, auditoria } = r.dados;
  const salvo = avisoEstoqueSalvo(busca.salvo);
  const ativo = p.status === "ativo";

  return (
    <div className="pagina pagina-ficha">
      <p>
        <Link href="/estoque" className="link-acao">
          ← Voltar para o estoque
        </Link>
      </p>

      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      {p.abaixoMinimo ? (
        <p className="aviso aviso-suave" role="status">
          Abaixo do mínimo: saldo de {qtd(p.saldo, p.unidade)} para um mínimo de {qtd(p.estoqueMinimo, p.unidade)}. O alerta some sozinho quando o saldo volta ao mínimo.
        </p>
      ) : null}

      <header className="cabecalho-ficha cabecalho-lote">
        <div className="cabecalho-ficha-texto">
          <h1>{p.nome}</h1>
          <p className="ficha-sub">
            {p.categoriaRotulo} · {p.unidade}
          </p>
          <div className="ficha-etiquetas">
            <EtiquetaEstoque p={p} />
          </div>
        </div>
        <div className="acoes-cabecalho">
          {ativo ? (
            <>
              <Link href={hrefEntradaEstoque(p.id)} className="botao botao-principal so-admin">
                Entrada
              </Link>
              <Link href={hrefConsumo(p.id)} className="botao botao-secundario">
                Consumo
              </Link>
            </>
          ) : null}
          <Link href={`${hrefProduto(p.id)}/editar`} className="botao botao-secundario so-admin">
            Editar
          </Link>
        </div>
      </header>

      <div className="grade-ficha">
        <section className="bloco" aria-labelledby="t-saldo">
          <h2 id="t-saldo">Saldo</h2>
          <dl className="lista-dados">
            <Dado rotulo="Saldo">
              <span className="valor-dado">{qtd(p.saldo, p.unidade)}</span>
            </Dado>
            <Dado rotulo="Estoque mínimo">{qtd(p.estoqueMinimo, p.unidade)}</Dado>
            <Dado rotulo="Custo médio">
              <span className="valor-dado">{custoPorUnidade(p.custoMedioCentavos, p.unidade)}</span>
            </Dado>
            <Dado rotulo="Valor em estoque">
              <span className="valor-dado">{moeda(p.valorEstimadoCentavos)}</span>
            </Dado>
            <Dado rotulo="Última movimentação">{p.ultimaMovimentacao ? data(p.ultimaMovimentacao) : "—"}</Dado>
          </dl>
          <p className="bloco-nota">Custo médio móvel: cada consumo sai pelo custo médio do dia; valor em estoque + custo consumido = total comprado.</p>
        </section>

        <section className="bloco" aria-labelledby="t-dados">
          <h2 id="t-dados">Cadastro</h2>
          <dl className="lista-dados">
            <Dado rotulo="Categoria">{p.categoriaRotulo}</Dado>
            <Dado rotulo="Unidade">{p.unidade}</Dado>
            <Dado rotulo="Status">{ativo ? "Ativo" : "Inativo"}</Dado>
          </dl>
          {p.observacoes ? (
            <div className="observacoes">
              <h3>Observações</h3>
              <p>{p.observacoes}</p>
            </div>
          ) : null}
        </section>
      </div>

      <section className="bloco" aria-labelledby="t-movimentacoes">
        <h2 id="t-movimentacoes">Movimentações ({movimentacoes.length})</h2>
        {movimentacoes.length === 0 ? (
          <p className="lista-vazia">Nenhuma movimentação. O saldo sobe com a primeira entrada por compra.</p>
        ) : (
          <div className="tabela-rolavel">
            <table className="tabela-dados tabela-pesagens">
              <caption className="sr-only">Movimentações do produto, da mais recente para a mais antiga</caption>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Tipo</th>
                  <th scope="col" className="col-num">Quantidade</th>
                  <th scope="col" className="col-num">Saldo depois</th>
                  <th scope="col" className="col-num">Custo</th>
                  <th scope="col">Detalhe</th>
                </tr>
              </thead>
              <tbody>
                {movimentacoes.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{data(m.data)}</th>
                    <td className="col-texto">{m.tipo === "entrada" ? "Entrada (compra)" : "Consumo"}</td>
                    <td>
                      {m.tipo === "entrada" ? "+" : "−"}
                      {qtd(m.quantidade, p.unidade)}
                    </td>
                    <td>{qtd(m.saldoApos, p.unidade)}</td>
                    <td>
                      {moeda(m.custoCentavos)}
                      {m.tipo === "entrada" && m.custoUnitarioCentavos !== null ? (
                        <span className="texto-suave"> ({custoPorUnidade(m.custoUnitarioCentavos, p.unidade)})</span>
                      ) : null}
                    </td>
                    <td className="col-texto">
                      {m.tipo === "consumo" ? (
                        <>
                          {m.loteId !== null ? <Link href={hrefLote(m.loteId)}>{m.loteNome ?? `Lote ${m.loteId}`}</Link> : "—"}
                          {m.animaisNoLote ? ` · ${m.animaisNoLote} animais` : ""}
                        </>
                      ) : (
                        <>
                          {m.fornecedor ?? "Sem fornecedor"}
                          {m.documento ? ` · doc. ${m.documento}` : ""}
                          {m.lancamentoId !== null ? " · despesa lançada" : ""}
                        </>
                      )}
                      {m.responsavel ? ` · ${m.responsavel}` : ""}
                      {m.observacao ? <span className="motivo-anulacao">{m.observacao}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="bloco" aria-labelledby="t-historico">
        <h2 id="t-historico">Histórico de alterações</h2>
        <HistoricoAlteracoes
          registros={auditoria}
          formatar={valorAuditoriaProduto}
          vazio="Nenhuma alteração registrada. O produto veio dos dados fictícios da demo."
        />
      </section>
    </div>
  );
}
