import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { ReactNode } from "react";
import { buscarLocais, buscarLote } from "../../../lib/api.ts";
import { ROTULO_ESPECIE, contagemAnimais, gmdTexto } from "../../../lib/animais.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, kg, moeda } from "../../../lib/formato.ts";
import { ocupacao } from "../../../lib/locais.ts";
import { hrefPesarLote } from "../../../lib/pesagens.ts";
import { hrefConsumo, qtd } from "../../../lib/estoque.ts";
import { hrefNovoManejo } from "../../../lib/manejo.ts";
import { avisoLoteSalvo, hrefLote, idValido, lerMovidos, pesoMedioTexto, rotuloObjetivo, valorAuditoriaLote } from "../../../lib/lotes.ts";
import HistoricoAlteracoes from "../../../components/HistoricoAlteracoes";
import { EtiquetaCapacidade, EtiquetaLote } from "../../../components/lotes/EtiquetaLote";
import SelecaoAnimais from "../../../components/lotes/SelecaoAnimais";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

// Título e página pedem o mesmo lote: o fetch tem signal (sem memoização do Next), então cache().
const loteDoId = cache(buscarLote);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idValido((await params).id);
  if (id === null) return { title: NAO_ENCONTRADA };
  const r = await loteDoId(id);
  if (r && "naoEncontrado" in r) return { title: NAO_ENCONTRADA };
  return { title: r ? `${r.dados.lote.nome} — Lotes — Fazenda Horizonte` : "Lote — Fazenda Horizonte" };
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// Detalhe do lote (servidor). Id fora do formato ou que a API não conhece -> notFound().
export default async function DetalheDoLote({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const busca = await searchParams;
  const [r, locais] = await Promise.all([loteDoId(id), buscarLocais()]);
  if (r && "naoEncontrado" in r) notFound();

  if (r === null) {
    return (
      <div className="pagina pagina-ficha">
        <p>
          <Link href="/lotes" className="link-acao">
            ← Voltar para a lista
          </Link>
        </p>
        <h1>Lote</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }

  const { lote, animais, resumo, lancamentos, consumo, custoAlimentacao, auditoria } = r.dados;
  const salvo = avisoLoteSalvo(busca.salvo, lerMovidos(busca.movidos));
  // D3: a capacidade só avisa. O número vem da lista de locais (contagem atual da API).
  const local = locais?.itens.find((l) => l.id === lote.localId) ?? null;
  const nomesLocais = Object.fromEntries((locais?.itens ?? []).map((l) => [l.id, l.nome]));
  const ativo = lote.status === "ativo";

  return (
    <div className="pagina pagina-ficha">
      <p>
        <Link href="/lotes" className="link-acao">
          ← Voltar para a lista
        </Link>
      </p>

      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      {local?.acimaDaCapacidade ? (
        <p className="aviso aviso-suave" role="status">
          Acima da capacidade: {local.nome} está com {ocupacao(local.animais, local.capacidade)}. A capacidade só avisa; nada foi bloqueado.
        </p>
      ) : null}

      <header className="cabecalho-ficha cabecalho-lote">
        <div className="cabecalho-ficha-texto">
          <h1>{lote.nome}</h1>
          <p className="ficha-sub">
            {ROTULO_ESPECIE[lote.especie]} · {rotuloObjetivo(lote.objetivo)}
            {lote.localNome ? ` · ${lote.localNome}` : ""}
          </p>
          <div className="ficha-etiquetas">
            <EtiquetaLote status={lote.status} />
            {local?.acimaDaCapacidade ? <EtiquetaCapacidade /> : null}
          </div>
        </div>
        <div className="acoes-cabecalho">
          {ativo && animais.length > 0 ? (
            <Link href={hrefPesarLote(lote.id)} className="botao botao-secundario">
              Pesar lote
            </Link>
          ) : null}
          {ativo && animais.length > 0 ? (
            <Link href={hrefNovoManejo({ lote: lote.id })} className="botao botao-secundario">
              Registrar manejo
            </Link>
          ) : null}
          <Link href={`${hrefLote(lote.id)}/editar`} className="botao botao-principal so-admin">
            Editar
          </Link>
        </div>
      </header>

      <div className="grade-ficha">
        <section className="bloco" aria-labelledby="t-dados">
          <h2 id="t-dados">Dados do lote</h2>
          <dl className="lista-dados">
            <Dado rotulo="Espécie">{ROTULO_ESPECIE[lote.especie]}</Dado>
            <Dado rotulo="Objetivo">{rotuloObjetivo(lote.objetivo)}</Dado>
            <Dado rotulo="Formação">{data(lote.dataFormacao)}</Dado>
            <Dado rotulo="Local">
              {lote.localNome ?? "—"}
              {local ? <span className="texto-suave"> ({ocupacao(local.animais, local.capacidade)})</span> : null}
            </Dado>
            <Dado rotulo="Responsável">{lote.responsavel ?? "—"}</Dado>
          </dl>
          {lote.observacoes ? (
            <div className="observacoes">
              <h3>Observações</h3>
              <p>{lote.observacoes}</p>
            </div>
          ) : null}
        </section>

        <section className="bloco" aria-labelledby="t-resumo">
          <h2 id="t-resumo">Resumo</h2>
          <dl className="lista-dados">
            <Dado rotulo="Animais ativos">
              <span className="valor-dado">{contagemAnimais(resumo.animais)}</span>
            </Dado>
            <Dado rotulo="Peso médio">
              <span className="valor-dado">{pesoMedioTexto(resumo.pesoMedioKg, resumo.animaisPesados)}</span>
              {resumo.animaisPesados > 0 ? <span className="texto-suave"> de {contagemAnimais(resumo.animaisPesados).toLowerCase()} pesados</span> : null}
            </Dado>
            <Dado rotulo="GMD médio">
              {resumo.gmdMedioKgDia !== null && resumo.gmdMedioKgDia !== undefined ? (
                <>
                  <span className="valor-dado">{gmdTexto(resumo.gmdMedioKgDia)}</span>
                  <span className="texto-suave"> de {contagemAnimais(resumo.animaisComGmd ?? 0).toLowerCase()} com duas pesagens</span>
                </>
              ) : (
                <span className="texto-suave">Precisa de animais com duas pesagens válidas</span>
              )}
            </Dado>
            <Dado rotulo="Última pesagem">
              {resumo.ultimaPesagem ? (
                <>
                  {data(resumo.ultimaPesagem.data)}
                  <span className="texto-suave"> · {contagemAnimais(resumo.ultimaPesagem.animais).toLowerCase()}</span>
                </>
              ) : (
                <span className="texto-suave">Sem pesagem</span>
              )}
            </Dado>
            <Dado rotulo="Consumo de ração">
              <span className="valor-dado">{kg(consumo.totalKg)}</span>
            </Dado>
            <Dado rotulo="Custo de alimentação">
              <span className="valor-dado">{moeda(custoAlimentacao.totalCentavos)}</span>
            </Dado>
          </dl>
          {r.dados.custoConsolidado ? (
            <>
              <h3>Custo consolidado (estimado)</h3>
              <dl className="lista-dados">
                <Dado rotulo="Aquisição">
                  <span className="valor-dado">{moeda(r.dados.custoConsolidado.aquisicaoCentavos)}</span>
                  {r.dados.custoConsolidado.animaisComprados > 0 ? (
                    <span className="texto-suave"> · {contagemAnimais(r.dados.custoConsolidado.animaisComprados).toLowerCase()} comprados para o lote</span>
                  ) : null}
                </Dado>
                <Dado rotulo="Alimentação">
                  <span className="valor-dado">{moeda(r.dados.custoConsolidado.alimentacaoCentavos)}</span>
                </Dado>
                <Dado rotulo="Sanidade">
                  <span className="valor-dado">{moeda(r.dados.custoConsolidado.sanidadeCentavos)}</span>
                </Dado>
                <Dado rotulo="Outros custos">
                  <span className="valor-dado">{moeda(r.dados.custoConsolidado.outrosCentavos)}</span>
                </Dado>
                <Dado rotulo="Total">
                  <strong className="valor-dado">{moeda(r.dados.custoConsolidado.totalCentavos)}</strong>
                </Dado>
                {r.dados.custoConsolidado.vendas.animais > 0 ? (
                  <Dado rotulo="Vendas do lote">
                    <span className="valor-dado">{moeda(r.dados.custoConsolidado.vendas.receitaCentavos)}</span>
                    <span className="texto-suave"> · {contagemAnimais(r.dados.custoConsolidado.vendas.animais).toLowerCase()} vendidos</span>
                  </Dado>
                ) : null}
              </dl>
              <p className="bloco-nota">{r.dados.custoConsolidado.nota}</p>
            </>
          ) : null}
        </section>
      </div>

      <section className="bloco" aria-labelledby="t-animais">
        <h2 id="t-animais">Animais do lote</h2>
        {ativo ? (
          <p className="bloco-descricao">Marque os animais e toque em “Transferir selecionados”. A transferência é tudo ou nada: se um animal não puder ir, nada é gravado.</p>
        ) : (
          <p className="bloco-descricao">Lote encerrado: não tem animais nem recebe.</p>
        )}
        <SelecaoAnimais loteId={lote.id} animais={animais} podeTransferir={ativo} />
      </section>

      <div className="grade-ficha">
        <section className="bloco" aria-labelledby="t-lancamentos">
          <h2 id="t-lancamentos">Lançamentos do lote</h2>
          {lancamentos.length === 0 ? (
            <p className="lista-vazia">Nenhum lançamento ligado a este lote.</p>
          ) : (
            <ol className="lista">
              {lancamentos.map((l) => (
                <li key={l.id} className="item-atividade">
                  <time dateTime={l.data} className="item-data">
                    {data(l.data)}
                  </time>
                  <div>
                    <p>{l.descricao}</p>
                    <p className="item-meta">
                      {l.tipo === "receita" ? "Receita" : "Despesa"} · {l.categoria} ·{" "}
                      <span className="valor-dado">
                        {l.tipo === "despesa" ? "−" : ""}
                        {moeda(l.valorCentavos)}
                      </span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="bloco" aria-labelledby="t-consumo">
          <h2 id="t-consumo">Custo de alimentação</h2>
          {custoAlimentacao.produtos.length === 0 ? (
            <p className="lista-vazia">Nenhum fornecimento registrado para este lote.</p>
          ) : (
            <ul className="lista">
              {custoAlimentacao.produtos.map((p) => (
                <li key={p.produtoId} className="item-linha">
                  <span>
                    {p.nome} <span className="texto-suave">· {qtd(p.quantidade, p.unidade)}</span>
                  </span>
                  <span className="valor-dado">{moeda(p.custoCentavos)}</span>
                </li>
              ))}
              <li className="item-linha">
                <strong>
                  Total{" "}
                  <span className="texto-suave">
                    · {custoAlimentacao.fornecimentos === 1 ? "1 fornecimento" : `${custoAlimentacao.fornecimentos} fornecimentos`}
                  </span>
                </strong>
                <strong className="valor-dado">{moeda(custoAlimentacao.totalCentavos)}</strong>
              </li>
            </ul>
          )}
          <p className="bloco-nota">Custo médio móvel de cada fornecimento. O consumo não lança despesa: ela entrou na compra do estoque.</p>
          <div className="acoes-linha">
            {ativo ? (
              <Link href={hrefConsumo(null, lote.id)} className="botao botao-secundario botao-pequeno">
                Registrar consumo
              </Link>
            ) : null}
            <Link href={`/manejo/alimentacao?lote=${encodeURIComponent(String(lote.id))}`} className="botao botao-secundario botao-pequeno">
              Ver fornecimentos
            </Link>
          </div>
        </section>
      </div>

      <section className="bloco" aria-labelledby="t-historico">
        <h2 id="t-historico">Histórico de alterações</h2>
        <HistoricoAlteracoes
          registros={auditoria}
          formatar={(campo, valor) => valorAuditoriaLote(campo, valor, nomesLocais)}
          vazio="Nenhuma alteração registrada. O lote veio dos dados fictícios da demo."
        />
      </section>
    </div>
  );
}
