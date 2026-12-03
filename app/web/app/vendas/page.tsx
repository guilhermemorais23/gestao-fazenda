import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { connection } from "next/server";
import { buscarVendas } from "../../lib/api.ts";
import { ROTULO_RECEBIMENTO, hrefVenda } from "../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { data, kg, moeda, numero } from "../../lib/formato.ts";
import { LIMITE_BUSCA_VENDAS, POR_PAGINA_VENDAS, abasVendas, animaisDaVenda, filtrarVendas, hrefVendas, lerFiltrosVendas, resumoVendas } from "../../lib/listaVendas.ts";
import { paginar } from "../../lib/paginacao.ts";
import type { Venda } from "../../lib/tipos.ts";
import Icone from "../../components/Icone";
import Paginacao from "../../components/Paginacao";
import VazioSimples from "../../components/VazioSimples";
import CabecalhoTela from "../../components/visual/CabecalhoTela";
import CardIndicador from "../../components/visual/CardIndicador";
import "./vendas.css";

export const metadata: Metadata = { title: "Vendas — Fazenda Horizonte" };

function Recebimento({ v }: { v: Venda }) {
  return <span className={`etiqueta ${v.recebimento === "recebido" ? "etiqueta-lanc-pago" : "etiqueta-lanc-pendente"}`}>{ROTULO_RECEBIMENTO[v.recebimento]}</span>;
}

function quemDaVenda(v: Venda): string {
  return `venda de ${data(v.data)} para ${v.comprador}`;
}

// Vendas (Parte 7, spec 12.2 e 15): cada venda gera 1 receita (e 1 despesa se houver frete/comissão),
// tira os animais do rebanho ativo e mantém as fichas. Morte, perda e descarte: pela ficha do animal.
// Parte 12: visual novo. Busca (?q=), abas de recebimento (?rec=) e página (?pagina=) só no front,
// sobre a lista que a API já entrega. Comprador e documento vêm do usuário: sempre texto.
export default async function Vendas({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const params = await searchParams;
  const lista = await buscarVendas();
  const todas = lista?.vendas ?? [];
  const filtros = lerFiltrosVendas(params);
  const filtradas = filtrarVendas(todas, filtros);
  const abas = abasVendas(todas, filtros);
  const resumo = resumoVendas(todas);
  const pagina = paginar(filtradas, params.pagina, POR_PAGINA_VENDAS);

  return (
    <div className="pagina animais-v3 ven-lista">
      <CabecalhoTela
        titulo="Vendas"
        subtitulo="Venda e saída de animais: a receita entra uma vez só e o animal fica com status vendido"
        acoes={
          <Link href="/vendas/nova" className="botao botao-principal">
            <Icone nome="mais" tamanho={18} />
            Registrar venda
          </Link>
        }
      />
      <VazioSimples tela="vendas" />
      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="ven-cards" aria-label="Resumo das vendas">
            <CardIndicador
              icone="dinheiro"
              tom="verde"
              titulo="Vendas"
              valor={numero(resumo.vendas)}
              sub={resumo.animais === 1 ? "1 animal vendido" : `${numero(resumo.animais)} animais vendidos`}
            />
            <CardIndicador icone="relatorio" tom="azul" titulo="Receita das vendas" valor={moeda(resumo.receitaCentavos)} sub={`Despesas da venda ${moeda(resumo.despesasCentavos)}`} />
            <CardIndicador
              icone="calendario"
              tom="laranja"
              titulo="A receber"
              valor={moeda(resumo.aReceberCentavos)}
              sub={resumo.vendasAReceber === 1 ? "1 venda com recebimento pendente" : `${numero(resumo.vendasAReceber)} vendas com recebimento pendente`}
              href={hrefVendas({ ...filtros, rec: filtros.rec === "pendente" ? null : "pendente" })}
              ativo={filtros.rec === "pendente"}
            />
          </section>

          <div className="ven-barra">
            <nav className="abas-especie ven-abas" aria-label="Recebimento das vendas">
              {abas.map((a) => (
                <Link
                  key={a.valor || "todas"}
                  href={hrefVendas({ ...filtros, rec: a.valor || null })}
                  className="aba-especie"
                  aria-current={(filtros.rec ?? "") === a.valor ? "page" : undefined}
                  scroll={false}
                >
                  {a.rotulo}
                  <span className="aba-especie-num">({a.n})</span>
                </Link>
              ))}
            </nav>
            <Form action="/vendas" role="search" className="busca-v3" scroll={false}>
              <label htmlFor="busca-vendas" className="sr-only">
                Buscar venda por comprador, animal ou documento
              </label>
              <span className="busca-v3-lupa" aria-hidden="true">
                <Icone nome="busca" tamanho={18} />
              </span>
              <input
                id="busca-vendas"
                name="q"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={LIMITE_BUSCA_VENDAS}
                placeholder="Buscar por comprador, código do animal ou documento..."
                defaultValue={filtros.q}
                key={filtros.q}
              />
              {filtros.rec ? <input type="hidden" name="rec" value={filtros.rec} /> : null}
            </Form>
          </div>

          <section aria-labelledby="titulo-vendas" className="resultado-animais">
            <h2 id="titulo-vendas" className="sr-only" aria-live="polite">
              {filtradas.length === 1 ? "1 venda" : `${filtradas.length} vendas`}
            </h2>
            {todas.length === 0 ? (
              <p className="aviso" role="status">
                Nenhuma venda registrada.
              </p>
            ) : filtradas.length === 0 ? (
              <p className="aviso" role="status">
                Nenhuma venda com esses filtros.{" "}
                <Link href="/vendas" className="link-acao" scroll={false}>
                  Limpar filtros
                </Link>
              </p>
            ) : (
              <div className="lista-animais">
                <div className="cartao-tabela">
                  <table className="tabela-animais tabela-animais-v3 ven-tabela">
                    <caption className="sr-only">Vendas registradas</caption>
                    <thead>
                      <tr>
                        <th scope="col">Data</th>
                        <th scope="col">Animais</th>
                        <th scope="col">Comprador</th>
                        <th scope="col">Preço</th>
                        <th scope="col" className="col-numero">
                          Peso
                        </th>
                        <th scope="col" className="col-numero">
                          Valor
                        </th>
                        <th scope="col" className="col-centro">
                          Recebimento
                        </th>
                        <th scope="col" className="col-centro">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagina.itens.map((v) => (
                        <tr key={v.id}>
                          <td>
                            <time dateTime={v.data} className="ven-data">
                              {data(v.data)}
                            </time>
                          </td>
                          <th scope="row">
                            <Link href={hrefVenda(v.id)} className="ven-animais">
                              {animaisDaVenda(v)}
                            </Link>
                          </th>
                          <td className="col-nome">{v.comprador}</td>
                          <td>{v.modoPrecoRotulo}</td>
                          <td className="col-numero valor-dado">{v.pesoTotalKg ? kg(v.pesoTotalKg) : <span className="texto-suave">—</span>}</td>
                          <td className="col-numero valor-dado">{moeda(v.valorTotalCentavos)}</td>
                          <td className="col-centro">
                            <Recebimento v={v} />
                          </td>
                          <td>
                            <div className="acoes-linha">
                              <Link href={hrefVenda(v.id)} className="botao-linha" aria-label={`Ver ${quemDaVenda(v)}`} title="Ver venda">
                                <Icone nome="olho" tamanho={18} />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <ul className="cartoes-animais ven-cartoes">
                    {pagina.itens.map((v) => (
                      <li key={v.id} className="cartao-animal">
                        <div className="cartao-topo">
                          <Link href={hrefVenda(v.id)} className="ven-animais">
                            {animaisDaVenda(v)}
                          </Link>
                          <Recebimento v={v} />
                        </div>
                        <p className="cartao-meta">
                          <time dateTime={v.data}>{data(v.data)}</time> · {v.comprador}
                        </p>
                        <dl className="cartao-numeros">
                          <div>
                            <dt>Preço</dt>
                            <dd>{v.modoPrecoRotulo}</dd>
                          </div>
                          <div>
                            <dt>Peso</dt>
                            <dd>{v.pesoTotalKg ? kg(v.pesoTotalKg) : "—"}</dd>
                          </div>
                          <div>
                            <dt>Valor</dt>
                            <dd>{moeda(v.valorTotalCentavos)}</dd>
                          </div>
                        </dl>
                      </li>
                    ))}
                  </ul>

                  <Paginacao p={pagina} base="/vendas" params={params} sempreMostrando unidade={pagina.total === 1 ? "venda" : "vendas"} comTexto />
                </div>
              </div>
            )}
          </section>

          <p className="texto-suave ven-nota">
            A venda lança a receita uma vez só e muda o status dos animais para vendido, sem apagar nada. Morte, perda ou descarte: abra a ficha do animal e use{" "}
            <strong>Editar</strong> (status morto ou baixado, com data e motivo).
          </p>
        </>
      )}
    </div>
  );
}
