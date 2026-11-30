import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { buscarVenda } from "../../../lib/api.ts";
import { ROTULO_RECEBIMENTO, avisoFinanceiroSalvo, hrefLancamento } from "../../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, kg, moeda } from "../../../lib/formato.ts";
import { idValido } from "../../../lib/lotes.ts";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

export const metadata: Metadata = { title: "Venda — Fazenda Horizonte" };

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// Resumo da venda: comprador, preço, animais (peso e valor de cada um) e os lançamentos que ela criou.
export default async function DetalheDaVenda({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const busca = await searchParams;
  const r = await buscarVenda(id);
  if (r && "naoEncontrado" in r) notFound();
  const salvo = avisoFinanceiroSalvo(busca.salvo);
  const v = r?.dados.venda;
  return (
    <div className="pagina pagina-ficha">
      <p>
        <Link href="/vendas" className="link-acao">
          ← Voltar para as vendas
        </Link>
      </p>
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      {!v ? (
        <>
          <h1>Venda {id}</h1>
          <p className="aviso aviso-erro" role="alert">
            Não foi possível carregar os dados da demo. A API está ligada?
          </p>
        </>
      ) : (
        <>
          <header className="cabecalho">
            <div className="cabecalho-titulo">
              <h1>Venda para {v.comprador}</h1>
              <span className={`etiqueta ${v.recebimento === "recebido" ? "etiqueta-lanc-pago" : "etiqueta-lanc-pendente"}`}>{ROTULO_RECEBIMENTO[v.recebimento]}</span>
            </div>
            <p className="ficha-sub">
              {data(v.data)} · {v.quantidade === 1 ? "1 animal" : `${v.quantidade} animais`} · {v.modoPrecoRotulo}
            </p>
          </header>
          <div className="grade-ficha">
            <section className="bloco" aria-labelledby="t-valores">
              <h2 id="t-valores">Valores</h2>
              <dl className="lista-dados">
                <Dado rotulo="Receita">
                  <span className="valor-dado">{moeda(v.valorTotalCentavos)}</span>
                </Dado>
                {v.precoUnitarioCentavos !== null ? (
                  <Dado rotulo={v.modoPreco === "kg" ? "Preço por kg" : "Preço por cabeça"}>{moeda(v.precoUnitarioCentavos)}</Dado>
                ) : null}
                {v.pesoTotalKg ? <Dado rotulo="Peso total">{kg(v.pesoTotalKg)}</Dado> : null}
                <Dado rotulo="Despesas da venda">
                  {moeda(v.despesasCentavos)}
                  {v.despesasDescricao ? <span className="texto-suave"> · {v.despesasDescricao}</span> : null}
                </Dado>
                <Dado rotulo="Líquido">
                  <strong className="valor-dado">{moeda(v.liquidoCentavos)}</strong>
                </Dado>
                <Dado rotulo="Documento">{v.documento ?? "—"}</Dado>
                <Dado rotulo="Responsável">{v.responsavel ?? "—"}</Dado>
                <Dado rotulo="Registrado por">{v.usuario}</Dado>
              </dl>
              {v.observacoes ? (
                <div className="observacoes">
                  <h3>Observações</h3>
                  <p>{v.observacoes}</p>
                </div>
              ) : null}
              <h3>No financeiro</h3>
              <ul className="lista">
                {v.receitaLancamentoId ? (
                  <li>
                    <Link href={hrefLancamento(v.receitaLancamentoId)}>Receita da venda</Link> <span className="texto-suave">· lançada uma vez só</span>
                  </li>
                ) : null}
                {v.despesaLancamentoId ? (
                  <li>
                    <Link href={hrefLancamento(v.despesaLancamentoId)}>Despesas da venda</Link>
                  </li>
                ) : null}
              </ul>
            </section>
            <section className="bloco" aria-labelledby="t-animais">
              <h2 id="t-animais">Animais</h2>
              <div className="tabela-rolavel">
                <table className="tabela-dados">
                  <caption className="sr-only">Animais desta venda</caption>
                  <thead>
                    <tr>
                      <th scope="col">Animal</th>
                      <th scope="col" className="col-num">Peso</th>
                      <th scope="col" className="col-num">Valor</th>
                      <th scope="col" className="col-num">Despesas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {v.animais.map((a) => (
                      <tr key={a.codigo}>
                        <th scope="row" className="col-texto">
                          <Link href={`/animais/${encodeURIComponent(a.codigo)}?aba=custos`}>{a.codigo}</Link>
                          {a.nome ? <span className="texto-suave"> · {a.nome}</span> : null}
                        </th>
                        <td>{a.pesoKg !== null ? kg(a.pesoKg) : "—"}</td>
                        <td>{moeda(a.valorCentavos)}</td>
                        <td>{moeda(a.despesasCentavos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="bloco-nota">A ficha de cada animal continua, com status vendido, o custo acumulado e o resultado estimado.</p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
