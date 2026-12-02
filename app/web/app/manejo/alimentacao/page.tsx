import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { buscarAlimentacao, buscarEstoque, buscarFiltros, buscarSessao } from "../../../lib/api.ts";
import {
  BASE_ALIMENTACAO,
  filtrarPorProduto,
  graficoConsumo,
  lerProdutoUrl,
  lotesAlimentados,
  produtosConsumidos,
  resumoAlimentacao,
  textoKgPorCabeca,
} from "../../../lib/alimentacao.ts";
import type { LoteAlimentado, ProdutoConsumido } from "../../../lib/alimentacao.ts";
import { ROTULO_ESPECIE } from "../../../lib/animais.ts";
import { hrefConsumo, hrefProduto, multDiv, qtd } from "../../../lib/estoque.ts";
import { lerFiltros } from "../../../lib/filtros.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, kg, moeda, numero } from "../../../lib/formato.ts";
import type { Area } from "../../../lib/graficos.ts";
import { iconeProduto } from "../../../lib/listaEstoque.ts";
import { perfilDaSessao } from "../../../lib/listaAnimais.ts";
import { hrefLote } from "../../../lib/lotes.ts";
import type { NomeIcone } from "../../../lib/painel.ts";
import { paginar } from "../../../lib/paginacao.ts";
import type { Especie, Fornecimento } from "../../../lib/tipos.ts";
import BotaoVoltar from "../../../components/BotaoVoltar";
import Icone from "../../../components/Icone";
import Paginacao from "../../../components/Paginacao";
import PainelLinha from "../../../components/graficos/PainelLinha";
import IconeEstoque from "../../../components/estoque/IconeEstoque";
import AbasManejo from "../../../components/manejo/AbasManejo";
import FiltrosAlimentacao from "../../../components/manejo/alimentacao/FiltrosAlimentacao";
import Cartao from "../../../components/visao/Cartao";
import "./alimentacao.css";
import VazioSimples from "../../../components/VazioSimples";

export const metadata: Metadata = { title: "Alimentação — Fazenda Horizonte" };

// Mesmo desenho dos painéis de peso por lote (Pesagens); a margem esquerda cabe "1.500".
const AREA: Area = { largura: 240, altura: 128, esquerda: 40, direita: 10, topo: 24, base: 28 };

type CategoriaProduto = { categoria: string; rotulo: string };

function Card({ icone, tom, titulo, valor, aux }: { icone: NomeIcone; tom: "verde" | "azul" | "amarelo" | "laranja"; titulo: string; valor: string; aux: ReactNode }) {
  return (
    <div className={`vg-card ali-card ali-card-${tom}`}>
      <span className={`vg-card-icone tom-${tom}`}>
        <Icone nome={icone} tamanho={24} />
      </span>
      <span className="vg-card-textos">
        <span className="vg-card-titulo">{titulo}</span>
        <span className="vg-card-valor ali-card-valor">{valor}</span>
        <span className="ali-card-aux">{aux}</span>
      </span>
    </div>
  );
}

function Dia({ iso }: { iso: string }) {
  return (
    <span className="ultima-pesagem ali-dia">
      <Icone nome="calendario" tamanho={16} />
      <span className="valor-dado">{data(iso)}</span>
    </span>
  );
}

function Lote({ id, nome, especie, sub }: { id: number; nome: string; especie: Especie | null; sub?: string }) {
  return (
    <span className="ali-com-icone">
      <span className={`ali-icone ali-icone-${especie ?? "lote"}`} aria-hidden="true">
        <Icone nome={especie ?? "lote"} tamanho={18} />
      </span>
      <span className="ali-textos">
        <Link href={hrefLote(id)} className="ali-nome">
          {nome}
        </Link>
        <span className="ali-sub">{[especie ? ROTULO_ESPECIE[especie] : null, sub].filter(Boolean).join(" · ")}</span>
      </span>
    </span>
  );
}

function Produto({ f, cat }: { f: Fornecimento; cat: CategoriaProduto | undefined }) {
  return (
    <span className="ali-com-icone">
      <span className="ali-icone ali-icone-produto" aria-hidden="true">
        <IconeEstoque nome={iconeProduto(cat?.categoria ?? "racao")} tamanho={18} />
      </span>
      <span className="ali-textos">
        <Link href={hrefProduto(f.produtoId)} className="ali-nome">
          {f.produtoNome}
        </Link>
        {cat ? <span className="ali-sub">{cat.rotulo}</span> : null}
      </span>
    </span>
  );
}

function Acoes({ f, comTexto }: { f: Fornecimento; comTexto: boolean }) {
  const classe = comTexto ? "botao botao-secundario botao-pequeno" : "botao-linha";
  return (
    <div className="acoes-linha ali-acoes">
      <Link href={hrefLote(f.loteId)} className={classe} aria-label={`Ver o lote ${f.loteNome}`} title="Ver lote">
        <Icone nome="lote" tamanho={18} />
        {comTexto ? <span>Ver lote</span> : null}
      </Link>
      <Link href={hrefProduto(f.produtoId)} className={classe} aria-label={`Ver o produto ${f.produtoNome}`} title="Ver produto">
        <Icone nome="estoque" tamanho={18} />
        {comTexto ? <span>Ver produto</span> : null}
      </Link>
    </div>
  );
}

/** "R$ 12,34 por cabeça" do fornecimento (só administrador). */
function custoPorCabeca(f: Fornecimento): string | null {
  return typeof f.custoCentavos === "number" && f.animaisNoLote > 0 ? moeda(multDiv(f.custoCentavos, 1, f.animaisNoLote)) : null;
}

function textoProdutos(l: LoteAlimentado): string {
  return l.produtos.map((p) => `${p.nome}: ${qtd(p.quantidade, p.unidade)}`).join(" · ");
}

// Manejo › Alimentação no visual novo (mesmo princípio da Agenda, Estoque e Pesagens): cabeçalho
// com as abas do manejo, cards do período, consumo por lote em linha (kg/semana), filtros numa
// linha, os lotes do período e a lista de fornecimentos num cartão com paginação (cartões no
// celular). Tudo vem de GET /api/alimentacao (período e lote); o produto é filtrado aqui.
// O consumo não é despesa: baixa o estoque e o custo (custo médio do dia) vai para o lote.
// O Campo não vê R$ (a API já manda null). searchParams é uma Promise no Next 16.
export default async function Alimentacao({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const [opcoes, sessao, estoque] = await Promise.all([buscarFiltros(), buscarSessao(), buscarEstoque()]);
  // Sem filtro de espécie aqui: o lote já diz a espécie.
  const filtros = { ...lerFiltros(params, opcoes ? opcoes.lotes.map((l) => l.id) : null), especie: null };
  const lista = opcoes ? await buscarAlimentacao(filtros) : null;

  const categorias = new Map<number, CategoriaProduto>((estoque?.itens ?? []).map((p) => [p.id, { categoria: p.categoria, rotulo: p.categoriaRotulo }]));
  const doPeriodo = lista?.fornecimentos ?? [];
  const consumidos = produtosConsumidos(doPeriodo);
  const conhecidos = estoque ? estoque.itens.map((p) => p.id) : consumidos.map((p) => p.id);
  const produto = lerProdutoUrl(params.produto, conhecidos);
  // Produto escolhido sem fornecimento no período (ou no lote): continua visível no select.
  const extra = estoque?.itens.find((p) => p.id === produto);
  const opcoesProduto: ProdutoConsumido[] =
    produto !== null && !consumidos.some((p) => p.id === produto) && extra ? [...consumidos, { id: extra.id, nome: extra.nome, unidade: extra.unidade }] : consumidos;

  const fornecimentos = filtrarPorProduto(doPeriodo, produto);
  const especiePorLote = new Map<number, Especie>([...(opcoes?.lotes ?? []).map((l) => [l.id, l.especie] as const), ...(lista?.porLote ?? []).map((l) => [l.loteId, l.especie] as const)]);
  const resumo = resumoAlimentacao(fornecimentos);
  const lotes = lotesAlimentados(fornecimentos, especiePorLote);
  const admin = perfilDaSessao(sessao) === "administrador" && resumo.custoCentavos !== null;
  const grafico = lista ? graficoConsumo(fornecimentos, lista.periodo, AREA) : null;
  const pagina = paginar(fornecimentos, params.pagina);
  const nomeProduto = opcoesProduto.find((p) => p.id === produto)?.nome ?? null;

  return (
    <div className="pagina dashboard visao ali-pagina">
      <BotaoVoltar />
      <header className="visao-cabecalho">
        <div>
          <h1>Manejo</h1>
          <p className="visao-subtitulo">Alimentação: ração e suplemento fornecidos aos lotes</p>
        </div>
        <div className="acoes-cabecalho">
          <Link href="/estoque" className="botao botao-secundario">
            <Icone nome="estoque" tamanho={18} />
            Ver estoque
          </Link>
          <Link href={hrefConsumo(produto, filtros.lote)} className="botao botao-principal">
            <Icone nome="mais" tamanho={18} />
            Registrar consumo
          </Link>
        </div>
      </header>

      <AbasManejo atual="/manejo/alimentacao" />
      <VazioSimples tela="alimentacao" />

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-resumo ali-cards" aria-label={`Resumo de ${data(lista.periodo.inicio)} a ${data(lista.periodo.fim)}`} data-admin={admin || undefined}>
            <Card
              icone="consumo"
              tom="verde"
              titulo="Fornecido no período"
              valor={kg(resumo.kg)}
              aux={
                <>
                  de {data(lista.periodo.inicio)} a {data(lista.periodo.fim)}
                  {resumo.outras.length ? ` · mais ${resumo.outras.map((o) => qtd(o.quantidade, o.unidade)).join(" e ")}` : ""}
                </>
              }
            />
            <Card icone="tarefa" tom="azul" titulo="Fornecimentos" valor={numero(resumo.fornecimentos)} aux={nomeProduto ? `só ${nomeProduto}` : "ração e suplemento"} />
            <Card icone="lote" tom="amarelo" titulo="Lotes alimentados" valor={numero(resumo.lotes)} aux="com fornecimento no período" />
            {admin ? (
              <Card icone="dinheiro" tom="laranja" titulo="Custo da ração no período" valor={moeda(resumo.custoCentavos)} aux="Atribuído aos lotes. Sem despesa nova: ela entrou na compra." />
            ) : null}
          </section>

          <FiltrosAlimentacao opcoes={opcoes} atuais={filtros} produto={produto} produtos={opcoesProduto} />

          {grafico && grafico.paineis.length ? (
            <Cartao
              titulo="Consumo por lote"
              id="ali-t-grafico"
              className="ali-grafico"
              extra={<span className="ali-pilula">kg por semana</span>}
            >
              <p className="ali-grafico-descricao">
                {grafico.semanasPorBalde === 1
                  ? `kg fornecidos em cada semana do período (${grafico.baldes.length} semanas inteiras, a última termina em ${data(lista.periodo.fim)}).`
                  : `Média de kg por semana em blocos de ${grafico.semanasPorBalde} semanas (${grafico.baldes.length} blocos, o último termina em ${data(lista.periodo.fim)}).`}
                {grafico.foraDoGrafico ? ` ${grafico.foraDoGrafico === 1 ? "1 fornecimento ficou" : `${grafico.foraDoGrafico} fornecimentos ficaram`} antes da 1ª semana inteira: entra nos cards, não no gráfico.` : ""}
              </p>
              <div className="grafico">
                <ul className="paineis-peso ali-paineis">
                  {grafico.paineis.map((p) => (
                    <li key={p.chave} className="painel-peso">
                      <div className="painel-cabecalho">
                        <span className={`legenda-marca marca-${p.cor}`} aria-hidden="true" />
                        <span className="painel-rotulo">{p.rotulo}</span>
                        <span className="painel-variacao">média de {kg(p.mediaKg)} por semana</span>
                      </div>
                      <PainelLinha
                        area={AREA}
                        marcas={p.marcas}
                        yDe={p.yDe}
                        rotulosX={grafico.rotulosX}
                        pontos={p.pontos.map((q) => ({ chave: q.chave, x: q.x, y: q.y, titulo: q.titulo }))}
                        cor={p.cor}
                        ariaLabel={`Consumo por semana, ${p.rotulo}: ${p.pontos.map((q) => q.titulo.slice(p.rotulo.length + 2)).join("; ")}.`}
                        valorFinal={kg(p.ultimoKg)}
                      />
                    </li>
                  ))}
                </ul>
                <p className="grafico-nota">Cada painel tem a própria escala de kg, que começa em 0. Só produtos em kg.</p>
              </div>
            </Cartao>
          ) : null}

          <Cartao titulo="Por lote no período" id="ali-t-lotes" className="ali-lotes-cartao" extra={<span className="ali-pilula">{lotes.length === 1 ? "1 lote" : `${numero(lotes.length)} lotes`}</span>}>
            {lotes.length === 0 ? (
              <p className="lista-vazia">Nenhum fornecimento no período.</p>
            ) : (
              <ul className="ali-lotes">
                {lotes.map((l) => (
                  <li key={l.loteId} className="ali-lote">
                    <Lote id={l.loteId} nome={l.loteNome} especie={l.especie} />
                    <dl className="ali-lote-numeros">
                      <div>
                        <dt>Fornecido</dt>
                        <dd className="valor-dado">{kg(l.kg)}</dd>
                      </div>
                      <div>
                        <dt>Fornecimentos</dt>
                        <dd className="valor-dado">{numero(l.fornecimentos)}</dd>
                      </div>
                      {admin ? (
                        <div>
                          <dt>Custo</dt>
                          <dd className="valor-dado">{moeda(l.custoCentavos)}</dd>
                        </div>
                      ) : null}
                    </dl>
                    <p className="ali-lote-produtos">{textoProdutos(l)}</p>
                    <Link href={hrefConsumo(produto, l.loteId)} className="link-acao ali-lote-acao" aria-label={`Registrar consumo do lote ${l.loteNome}`}>
                      <Icone nome="mais" tamanho={16} />
                      Registrar consumo
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>

          <section aria-labelledby="ali-t-lista" className="ali-lista">
            <h2 id="ali-t-lista" className="sr-only" aria-live="polite">
              Fornecimentos: {numero(fornecimentos.length)}
            </h2>
            {fornecimentos.length === 0 ? (
              <p className="aviso" role="status">
                Nenhum fornecimento com esses filtros.
              </p>
            ) : (
              <div className="cartao-tabela ali-cartao">
                <table className="tabela-animais tabela-animais-v3 ali-tabela" data-admin={admin || undefined}>
                  <caption className="sr-only">Fornecimentos, do mais recente para o mais antigo</caption>
                  <thead>
                    <tr>
                      <th scope="col">Data</th>
                      <th scope="col">Lote</th>
                      <th scope="col">Produto</th>
                      <th scope="col" className="col-numero">
                        Quantidade
                      </th>
                      <th scope="col" className="col-numero">
                        kg/cabeça
                      </th>
                      {admin ? (
                        <th scope="col" className="col-numero">
                          Custo
                        </th>
                      ) : null}
                      <th scope="col">Responsável</th>
                      <th scope="col" className="col-centro">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagina.itens.map((f) => (
                      <tr key={f.id}>
                        <td>
                          <Dia iso={f.data} />
                        </td>
                        <th scope="row">
                          <Lote id={f.loteId} nome={f.loteNome} especie={especiePorLote.get(f.loteId) ?? null} sub={`${numero(f.animaisNoLote)} ${f.animaisNoLote === 1 ? "animal" : "animais"}`} />
                        </th>
                        <td>
                          <Produto f={f} cat={categorias.get(f.produtoId)} />
                        </td>
                        <td className="col-numero valor-dado ali-qtd">{qtd(f.quantidade, f.unidade)}</td>
                        <td className="col-numero valor-dado">{textoKgPorCabeca(f)}</td>
                        {admin ? (
                          <td className="col-numero">
                            <span className="ali-custo">
                              <span className="valor-dado">{moeda(f.custoCentavos)}</span>
                              {custoPorCabeca(f) ? <span className="ali-sub">{custoPorCabeca(f)}/cabeça</span> : null}
                            </span>
                          </td>
                        ) : null}
                        <td>{f.responsavel ?? "—"}</td>
                        <td className="col-centro">
                          <Acoes f={f} comTexto={false} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <ul className="cartoes-animais ali-cartoes">
                  {pagina.itens.map((f) => (
                    <li key={f.id} className="cartao-animal">
                      <div className="cartao-topo">
                        <Lote id={f.loteId} nome={f.loteNome} especie={especiePorLote.get(f.loteId) ?? null} sub={`${numero(f.animaisNoLote)} ${f.animaisNoLote === 1 ? "animal" : "animais"}`} />
                        <Dia iso={f.data} />
                      </div>
                      <Produto f={f} cat={categorias.get(f.produtoId)} />
                      <dl className="cartao-numeros">
                        <div>
                          <dt>Quantidade</dt>
                          <dd className="valor-dado">{qtd(f.quantidade, f.unidade)}</dd>
                        </div>
                        <div>
                          <dt>kg/cabeça</dt>
                          <dd className="valor-dado">{textoKgPorCabeca(f)}</dd>
                        </div>
                        {admin ? (
                          <>
                            <div>
                              <dt>Custo</dt>
                              <dd className="valor-dado">{moeda(f.custoCentavos)}</dd>
                            </div>
                            <div>
                              <dt>Custo/cabeça</dt>
                              <dd className="valor-dado">{custoPorCabeca(f) ?? "—"}</dd>
                            </div>
                          </>
                        ) : null}
                        <div>
                          <dt>Responsável</dt>
                          <dd>{f.responsavel ?? "—"}</dd>
                        </div>
                      </dl>
                      <Acoes f={f} comTexto />
                    </li>
                  ))}
                </ul>

                <Paginacao p={pagina} base={BASE_ALIMENTACAO} params={params} sempreMostrando unidade={pagina.total === 1 ? "fornecimento" : "fornecimentos"} comTexto />
              </div>
            )}
            <p className="texto-suave ali-nota">
              {admin
                ? "Custo de cada fornecimento = quantidade × custo médio do produto no dia. Por cabeça = quantidade ou custo ÷ animais que estavam no lote naquele dia (estimado). O consumo não é despesa: baixa o estoque e o custo vai para o lote; a despesa entrou na compra."
                : "kg/cabeça = quantidade ÷ animais que estavam no lote naquele dia (estimado). O consumo baixa o estoque e vai para a conta do lote, sem despesa nova."}
            </p>
          </section>
        </>
      )}

      <footer className="rodape-dados"><span className="so-demo">Dados fictícios · </span>fornecimentos de ração e suplemento aos lotes</footer>
    </div>
  );
}
