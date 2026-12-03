import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { buscarVenda } from "../../../lib/api.ts";
import { ROTULO_RECEBIMENTO, avisoFinanceiroSalvo, hrefLancamento } from "../../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, kg, moeda, numero } from "../../../lib/formato.ts";
import { idValido } from "../../../lib/lotes.ts";
import Icone from "../../../components/Icone";
import CardIndicador from "../../../components/visual/CardIndicador";
import Trilha from "../../../components/visual/Trilha";
import "../../animais/[codigo]/ficha.css";
import "../vendas.css";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

export const metadata: Metadata = { title: "Venda — Fazenda Horizonte" };

const TRILHA = [{ rotulo: "Vendas", href: "/vendas" }, { rotulo: "Venda" }];

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="fa-dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Voltar() {
  return (
    <p className="fa-voltar">
      <Link href="/vendas" className="link-acao">
        ← Voltar para as vendas
      </Link>
    </p>
  );
}

// Resumo da venda: comprador, preço, animais (peso e valor de cada um) e os lançamentos que ela criou.
// Parte 12: visual novo (trilha, cabeçalho de ficha, cards e painéis). Sem ação nova: a venda não se edita.
export default async function DetalheDaVenda({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const busca = await searchParams;
  const r = await buscarVenda(id);
  if (r && "naoEncontrado" in r) notFound();
  const salvo = avisoFinanceiroSalvo(busca.salvo);
  const v = r?.dados.venda;
  if (!v) {
    return (
      <div className="pagina fa-pagina ven-ficha">
        <Trilha itens={TRILHA} />
        <Voltar />
        <h1>Venda {id}</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }
  const recebido = v.recebimento === "recebido";
  return (
    <div className="pagina fa-pagina ven-ficha">
      <Trilha itens={TRILHA} />
      <Voltar />
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}

      <header className="fa-topo">
        <div className="fa-foto ven-ficha-icone" aria-hidden="true">
          <Icone nome="dinheiro" tamanho={52} />
        </div>
        <div className="fa-identidade">
          <div className="fa-titulo">
            <h1>Venda para {v.comprador}</h1>
            <span className={`etiqueta ${recebido ? "etiqueta-lanc-pago" : "etiqueta-lanc-pendente"}`}>{ROTULO_RECEBIMENTO[v.recebimento]}</span>
          </div>
          <ul className="fa-atributos" aria-label="Dados rápidos">
            <li>
              <Icone nome="calendario" tamanho={16} className="icone" />
              <time dateTime={v.data}>{data(v.data)}</time>
            </li>
            <li>
              <Icone nome="rebanho" tamanho={16} className="icone" />
              {v.quantidade === 1 ? "1 animal" : `${numero(v.quantidade)} animais`}
            </li>
            <li>
              <Icone nome="dinheiro" tamanho={16} className="icone" />
              {v.modoPrecoRotulo}
            </li>
          </ul>
        </div>
      </header>

      <section className="fa-cards" aria-label="Indicadores da venda">
        <CardIndicador icone="dinheiro" tom="verde" titulo="Valor da venda" valor={moeda(v.valorTotalCentavos)} sub={`Líquido ${moeda(v.liquidoCentavos)}`} />
        <CardIndicador icone="peso" tom="azul" titulo="Peso total" valor={v.pesoTotalKg ? kg(v.pesoTotalKg) : "—"} sub={v.pesoTotalKg ? "Soma do peso dos animais" : "Sem peso informado"} />
        <CardIndicador icone="rebanho" tom="amarelo" titulo="Animais" valor={numero(v.quantidade)} sub="Ficam na ficha com status vendido" />
        <CardIndicador
          icone="calendario"
          tom={recebido ? "verde" : "laranja"}
          titulo="Recebimento"
          valor={ROTULO_RECEBIMENTO[v.recebimento]}
          sub={recebido ? "Receita marcada como recebida" : "Receita pendente no financeiro"}
        />
      </section>

      <div className="ven-paineis">
        <div className="fa-coluna">
          <section className="vg-painel" aria-labelledby="t-valores">
            <h2 id="t-valores">Valores</h2>
            <dl className="fa-dados">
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
              <>
                <h3>Observações</h3>
                <p className="fa-observacao">{v.observacoes}</p>
              </>
            ) : null}
          </section>

          <section className="vg-painel" aria-labelledby="t-lancamentos">
            <h2 id="t-lancamentos">No financeiro</h2>
            {v.receitaLancamentoId || v.despesaLancamentoId ? (
              <ul className="ven-lancamentos">
                {v.receitaLancamentoId ? (
                  <li>
                    <Link href={hrefLancamento(v.receitaLancamentoId)} className="link-acao">
                      Receita da venda
                    </Link>
                    <span className="texto-suave">lançada uma vez só</span>
                  </li>
                ) : null}
                {v.despesaLancamentoId ? (
                  <li>
                    <Link href={hrefLancamento(v.despesaLancamentoId)} className="link-acao">
                      Despesas da venda
                    </Link>
                  </li>
                ) : null}
              </ul>
            ) : (
              <p className="fa-vazio">Nenhum lançamento ligado a esta venda.</p>
            )}
          </section>
        </div>

        <section className="vg-painel" aria-labelledby="t-animais">
          <h2 id="t-animais">Animais</h2>
          <div className="cartao-tabela tabela-rolavel">
            <table className="tabela-dados ven-tabela-animais">
              <caption className="sr-only">Animais desta venda</caption>
              <thead>
                <tr>
                  <th scope="col">Animal</th>
                  <th scope="col" className="col-numero">
                    Peso
                  </th>
                  <th scope="col" className="col-numero">
                    Valor
                  </th>
                  <th scope="col" className="col-numero">
                    Despesas
                  </th>
                </tr>
              </thead>
              <tbody>
                {v.animais.map((a) => (
                  <tr key={a.codigo}>
                    <th scope="row" className="col-texto">
                      <Link href={`/animais/${encodeURIComponent(a.codigo)}?aba=custos`}>{a.codigo}</Link>
                      {a.nome ? <span className="texto-suave"> · {a.nome}</span> : null}
                    </th>
                    <td className="col-numero">{a.pesoKg !== null ? kg(a.pesoKg) : "—"}</td>
                    <td className="col-numero">{moeda(a.valorCentavos)}</td>
                    <td className="col-numero">{moeda(a.despesasCentavos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fa-nota">A ficha de cada animal continua, com status vendido, o custo acumulado e o resultado estimado.</p>
        </section>
      </div>
    </div>
  );
}
