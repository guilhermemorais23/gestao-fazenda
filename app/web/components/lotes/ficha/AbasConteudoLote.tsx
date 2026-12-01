import Link from "next/link";
import { contagemAnimais, textoGmd } from "../../../lib/animais.ts";
import { data, kg, moeda } from "../../../lib/formato.ts";
import { qtd, hrefConsumo } from "../../../lib/estoque.ts";
import { hrefEntrada } from "../../../lib/entradas.ts";
import { hrefLancamento } from "../../../lib/financeiro.ts";
import { ROTULO_ESPECIE } from "../../../lib/animais.ts";
import { ocupacao } from "../../../lib/locais.ts";
import { hrefLote, pesoMedioTexto, rotuloObjetivo, valorAuditoriaLote } from "../../../lib/lotes.ts";
import { codigosTexto, hrefLoteAba, textoMovimentacao, tomObjetivo } from "../../../lib/listaLotes.ts";
import { hrefPesarLote } from "../../../lib/pesagens.ts";
import type { DetalheLote, LocalDaLista, MovimentacaoDoLote } from "../../../lib/tipos.ts";
import HistoricoAlteracoes from "../../HistoricoAlteracoes";
import { Dado, Painel, Vazio } from "../../animais/ficha/Comum";
import { EtiquetaLote } from "../EtiquetaLote";
import SelecaoAnimais from "../SelecaoAnimais";
import GraficoPesoLote from "./GraficoPesoLote";

// Conteúdo das abas da ficha do lote. Tudo o que a ficha antiga mostrava continua aqui, só
// separado por aba: dados e resumo (Resumo), seleção e transferência (Animais), consumo e custo de
// ração (Alimentação), custo consolidado e lançamentos (Custos, só administrador), histórico de
// alterações (Histórico). Pesagens e Movimentações são novas, com dados reais da API.

type Base = { d: DetalheLote; admin: boolean };

function Objetivo({ v }: { v: string }) {
  return <span className={`etiqueta etiqueta-cat cat-${tomObjetivo(v)}`}>{rotuloObjetivo(v)}</span>;
}

/** Faixa de números do peso (embaixo do gráfico), igual à da ficha do animal. */
function FaixaPeso({ d }: { d: DetalheLote }) {
  const r = d.resumo;
  const g = textoGmd(r.gmdMedioKgDia ?? null);
  return (
    <dl className="fa-faixa-peso">
      <div>
        <dt>Peso médio atual</dt>
        <dd>{pesoMedioTexto(r.pesoMedioKg, r.animaisPesados)}</dd>
      </div>
      <div>
        <dt>Animais pesados</dt>
        <dd>
          {r.animaisPesados} de {r.animais}
        </dd>
      </div>
      <div>
        <dt>GMD médio</dt>
        <dd data-sinal={g.sinal ?? undefined}>{r.gmdMedioKgDia === null || r.gmdMedioKgDia === undefined ? "—" : g.texto}</dd>
      </div>
      <div>
        <dt>Última pesagem</dt>
        <dd>{r.ultimaPesagem ? data(r.ultimaPesagem.data) : "—"}</dd>
      </div>
    </dl>
  );
}

export function AbaResumoLote({ d, admin, local }: Base & { local: LocalDaLista | null }) {
  const { lote, resumo, consumo, custoAlimentacao } = d;
  const ultimas = d.movimentacoes.slice(0, 3);
  return (
    <div className="fa-resumo">
      <div className="fa-linha-1">
        <Painel titulo="Dados do lote" id="t-dados">
          <dl className="fa-dados">
            <Dado rotulo="Nome">{lote.nome}</Dado>
            <Dado rotulo="Espécie">{ROTULO_ESPECIE[lote.especie]}</Dado>
            <Dado rotulo="Objetivo">
              <Objetivo v={lote.objetivo} />
            </Dado>
            <Dado rotulo="Formação">{data(lote.dataFormacao)}</Dado>
            <Dado rotulo="Local">
              {lote.localNome ?? "—"}
              {local ? <span className="texto-suave"> ({ocupacao(local.animais, local.capacidade)})</span> : null}
            </Dado>
            <Dado rotulo="Responsável">{lote.responsavel ?? "—"}</Dado>
            <Dado rotulo="Status">
              <EtiquetaLote status={lote.status} />
            </Dado>
          </dl>
          {lote.observacoes ? (
            <div className="fa-observacao">
              <strong>Observações</strong>
              <p>{lote.observacoes}</p>
            </div>
          ) : null}
        </Painel>

        <Painel
          titulo="Evolução do peso médio"
          id="t-evolucao"
          extra={
            <Link href={hrefLoteAba(lote.id, "pesagens")} className="link-acao" scroll={false}>
              Ver pesagens
            </Link>
          }
        >
          {d.pesagens.length === 0 ? <Vazio>Nenhuma pesagem válida dos animais do lote.</Vazio> : <GraficoPesoLote nome={lote.nome} pesagens={d.pesagens} />}
          <FaixaPeso d={d} />
          <p className="fa-nota">Cada ponto é a média dos animais do lote pesados naquele dia. GMD médio = média do último GMD de cada animal com duas pesagens.</p>
        </Painel>
      </div>

      <div className="fa-linha-2">
        <Painel
          titulo="Alimentação"
          id="t-alim-resumo"
          icone="lote"
          extra={
            <Link href={hrefLoteAba(lote.id, "alimentacao")} className="link-acao" scroll={false}>
              Ver detalhes
            </Link>
          }
        >
          <dl className="fa-dados">
            <Dado rotulo="Consumo de ração">{kg(consumo.totalKg)}</Dado>
            <Dado rotulo="Fornecimentos">{custoAlimentacao.fornecimentos}</Dado>
            {admin ? <Dado rotulo="Custo de alimentação">{moeda(custoAlimentacao.totalCentavos)}</Dado> : null}
          </dl>
        </Painel>

        {admin ? (
          <Painel
            titulo="Custo consolidado (estimado)"
            id="t-custo-resumo"
            icone="etiqueta"
            extra={
              <Link href={hrefLoteAba(lote.id, "custos")} className="link-acao" scroll={false}>
                Ver custos
              </Link>
            }
          >
            <dl className="fa-dados">
              <Dado rotulo="Total">
                <strong>{moeda(d.custoConsolidado.totalCentavos)}</strong>
              </Dado>
              <Dado rotulo="Animais ativos">{contagemAnimais(resumo.animais)}</Dado>
              {d.custoConsolidado.vendas.animais > 0 ? (
                <Dado rotulo="Vendas do lote">
                  {moeda(d.custoConsolidado.vendas.receitaCentavos)}
                  <span className="texto-suave"> · {contagemAnimais(d.custoConsolidado.vendas.animais).toLowerCase()}</span>
                </Dado>
              ) : null}
            </dl>
          </Painel>
        ) : null}

        <Painel
          titulo="Últimas movimentações"
          id="t-mov-resumo"
          icone="relogio"
          extra={
            <Link href={hrefLoteAba(lote.id, "movimentacoes")} className="link-acao" scroll={false}>
              Ver todas
            </Link>
          }
        >
          {ultimas.length === 0 ? <Vazio>Nenhuma movimentação.</Vazio> : <ListaMovimentacoes itens={ultimas} curta />}
        </Painel>
      </div>
    </div>
  );
}

export function AbaAnimaisLote({ d }: { d: DetalheLote }) {
  const ativo = d.lote.status === "ativo";
  return (
    <Painel titulo="Animais do lote" id="t-animais" icone="animal" extra={<span className="texto-suave">{contagemAnimais(d.animais.length)}</span>}>
      {ativo ? (
        <p className="fa-nota">Marque os animais e toque em “Transferir selecionados”. A transferência é tudo ou nada: se um animal não puder ir, nada é gravado.</p>
      ) : (
        <p className="fa-nota">Lote encerrado: não tem animais nem recebe.</p>
      )}
      <SelecaoAnimais loteId={d.lote.id} animais={d.animais} podeTransferir={ativo} />
    </Painel>
  );
}

export function AbaPesagensLote({ d }: { d: DetalheLote }) {
  const { lote, pesagens } = d;
  const podePesar = lote.status === "ativo" && d.animais.length > 0;
  const novas = [...pesagens].reverse();
  return (
    <div className="fa-coluna">
      <Painel
        titulo="Evolução do peso médio"
        id="t-grafico"
        icone="balanca"
        extra={
          podePesar ? (
            <Link href={hrefPesarLote(lote.id)} className="botao botao-principal">
              Pesar lote
            </Link>
          ) : null
        }
      >
        {pesagens.length === 0 ? <Vazio>Nenhuma pesagem válida dos animais do lote.</Vazio> : <GraficoPesoLote nome={lote.nome} pesagens={pesagens} />}
        <FaixaPeso d={d} />
        <p className="fa-nota">Só pesagens válidas (a anulada sai do gráfico) dos animais que estão hoje no lote. A escala de kg não começa em 0.</p>
      </Painel>

      <Painel
        titulo="Pesagens por dia"
        id="t-pesagens-dia"
        icone="lista"
        extra={
          <Link href={`/pesagens?periodo=365&lote=${encodeURIComponent(String(lote.id))}`} className="link-acao">
            Ver cada pesagem (12 meses)
          </Link>
        }
      >
        {novas.length === 0 ? (
          <Vazio>Nenhuma pesagem registrada.</Vazio>
        ) : (
          <div className="tabela-rolavel">
            <table className="tabela-dados fa-tabela lot-tabela-dias">
              <caption className="sr-only">Pesagens do lote {lote.nome} por dia, da mais nova para a mais antiga</caption>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col" className="col-num">
                    Animais pesados
                  </th>
                  <th scope="col" className="col-num">
                    Peso médio
                  </th>
                </tr>
              </thead>
              <tbody>
                {novas.map((p) => (
                  <tr key={p.data}>
                    <td>{data(p.data)}</td>
                    <td className="col-num">{p.animais}</td>
                    <td className="col-num">{kg(p.pesoMedioKg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </div>
  );
}

export function AbaAlimentacaoLote({ d, admin }: Base) {
  const { lote, custoAlimentacao: c } = d;
  const ativo = lote.status === "ativo";
  return (
    <Painel
      titulo={admin ? "Consumo e custo de alimentação" : "Consumo de ração"}
      id="t-consumo"
      icone="lote"
      extra={
        <span className="lot-acoes-painel">
          {ativo ? (
            <Link href={hrefConsumo(null, lote.id)} className="botao botao-principal">
              Registrar consumo
            </Link>
          ) : null}
          <Link href={`/manejo/alimentacao?lote=${encodeURIComponent(String(lote.id))}`} className="botao botao-secundario">
            Ver fornecimentos
          </Link>
        </span>
      }
    >
      {c.produtos.length === 0 ? (
        <Vazio>Nenhum fornecimento registrado para este lote.</Vazio>
      ) : (
        <ul className="fa-itens-valor">
          {c.produtos.map((p) => (
            <li key={p.produtoId}>
              <span>
                {p.nome} <span className="texto-suave">· {qtd(p.quantidade, p.unidade)}</span>
              </span>
              {admin ? <span className="fa-valor">{moeda(p.custoCentavos)}</span> : null}
            </li>
          ))}
          <li>
            <strong>
              Total <span className="texto-suave">· {c.fornecimentos === 1 ? "1 fornecimento" : `${c.fornecimentos} fornecimentos`}</span>
            </strong>
            {admin ? <strong className="fa-valor">{moeda(c.totalCentavos)}</strong> : <strong className="fa-valor">{kg(d.consumo.totalKg)}</strong>}
          </li>
        </ul>
      )}
      <p className="fa-nota">
        {admin
          ? "Custo médio móvel de cada fornecimento. O consumo não lança despesa: ela entrou na compra do estoque."
          : "O consumo baixa o estoque e o custo vai para o lote."}
      </p>
    </Painel>
  );
}

/** Só administrador (a página não chama para o Campo). */
export function AbaCustosLote({ d }: { d: DetalheLote }) {
  const c = d.custoConsolidado;
  const partes = [
    { rotulo: "Aquisição", valor: c.aquisicaoCentavos },
    { rotulo: "Alimentação", valor: c.alimentacaoCentavos },
    { rotulo: "Sanidade", valor: c.sanidadeCentavos },
    { rotulo: "Outros custos", valor: c.outrosCentavos },
  ];
  return (
    <div className="fa-coluna">
      <div className="fa-mini-cards">
        {partes.map((p) => (
          <div className="fa-mini" key={p.rotulo}>
            <span className="fa-mini-rotulo">{p.rotulo}</span>
            <span className="fa-mini-valor">{moeda(p.valor)}</span>
          </div>
        ))}
        <div className="fa-mini fa-mini-total">
          <span className="fa-mini-rotulo">Total estimado</span>
          <span className="fa-mini-valor">{moeda(c.totalCentavos)}</span>
        </div>
      </div>

      <div className="fa-duas">
        <Painel titulo="Custo consolidado (estimado)" id="t-composicao" icone="etiqueta">
          <dl className="fa-dados">
            <Dado rotulo="Aquisição">
              {moeda(c.aquisicaoCentavos)}
              {c.animaisComprados > 0 ? <span className="texto-suave"> · {contagemAnimais(c.animaisComprados).toLowerCase()} comprados para o lote</span> : null}
            </Dado>
            <Dado rotulo="Alimentação">{moeda(c.alimentacaoCentavos)}</Dado>
            <Dado rotulo="Sanidade">{moeda(c.sanidadeCentavos)}</Dado>
            <Dado rotulo="Outros custos">{moeda(c.outrosCentavos)}</Dado>
            <Dado rotulo="Total">
              <strong>{moeda(c.totalCentavos)}</strong>
            </Dado>
            {c.vendas.animais > 0 ? (
              <Dado rotulo="Vendas do lote">
                {moeda(c.vendas.receitaCentavos)}
                <span className="texto-suave"> · {contagemAnimais(c.vendas.animais).toLowerCase()} vendidos</span>
              </Dado>
            ) : null}
          </dl>
          <p className="fa-nota">{c.nota}</p>
        </Painel>

        <Painel titulo="Lançamentos do lote" id="t-lancamentos" icone="lista">
          {d.lancamentos.length === 0 ? (
            <Vazio>Nenhum lançamento ligado a este lote.</Vazio>
          ) : (
            <ul className="fa-itens-valor">
              {d.lancamentos.map((l) => (
                <li key={l.id}>
                  <span>
                    <Link href={hrefLancamento(l.id)}>{l.descricao}</Link>
                    <span className="texto-suave">
                      {" "}
                      · {l.tipo === "receita" ? "Receita" : "Despesa"} · {l.categoria} · {data(l.data)}
                    </span>
                  </span>
                  <span className="fa-valor">
                    {l.tipo === "despesa" ? "−" : ""}
                    {moeda(l.valorCentavos)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {c.outros.length > 0 ? (
            <>
              <h4 className="fa-subtitulo">Outros custos ligados ao lote</h4>
              <ul className="fa-itens-valor">
                {c.outros.map((o) => (
                  <li key={o.lancamentoId}>
                    <span>
                      <Link href={hrefLancamento(o.lancamentoId)}>{o.descricao}</Link>
                      <span className="texto-suave">
                        {" "}
                        · {o.categoria} · {data(o.data)}
                      </span>
                    </span>
                    <span className="fa-valor">{moeda(o.valorCentavos)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Painel>
      </div>
    </div>
  );
}

const ROTULO_TIPO: Record<MovimentacaoDoLote["tipo"], string> = {
  entrada: "Entrada",
  chegada: "Chegada",
  partida: "Saída",
  local: "Local",
  saida: "Saída do rebanho",
};

function ListaMovimentacoes({ itens, curta = false }: { itens: MovimentacaoDoLote[]; curta?: boolean }) {
  return (
    <ol className="fa-eventos">
      {itens.map((m, i) => {
        const t = textoMovimentacao(m);
        return (
          <li key={`${m.data}-${m.tipo}-${i}`}>
            <time dateTime={m.data} className="fa-evento-data">
              {data(m.data)}
            </time>
            <div>
              <p>
                <span className={`fa-tipo-mov lot-mov-${m.tipo}`}>{ROTULO_TIPO[m.tipo]}</span> <strong>{t.titulo}</strong>
              </p>
              <p>
                {t.detalhe}
                {m.tipo === "chegada" && m.origem?.loteId ? (
                  <>
                    {" · "}
                    <Link href={hrefLote(m.origem.loteId)}>ver lote de origem</Link>
                  </>
                ) : null}
                {m.tipo === "partida" && m.destino?.loteId ? (
                  <>
                    {" · "}
                    <Link href={hrefLote(m.destino.loteId)}>ver lote de destino</Link>
                  </>
                ) : null}
              </p>
              {!curta ? (
                <>
                  <p className="fa-evento-meta">{codigosTexto(m)}</p>
                  {m.tipo === "entrada" && m.entradaId ? (
                    <p className="fa-evento-meta">
                      <Link href={hrefEntrada(m.entradaId)}>Ver resumo da entrada</Link>
                    </p>
                  ) : null}
                  {m.motivo || m.usuario ? (
                    <p className="fa-evento-meta">
                      {m.motivo ? `Motivo: ${m.motivo}` : "Sem motivo informado"}
                      {m.usuario ? ` · por ${m.usuario}` : ""}
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function AbaMovimentacoesLote({ d }: { d: DetalheLote }) {
  return (
    <Painel titulo="Movimentações do lote" id="t-movimentacoes" icone="relogio" extra={<span className="texto-suave">{d.movimentacoes.length === 1 ? "1 registro" : `${d.movimentacoes.length} registros`}</span>}>
      {d.movimentacoes.length === 0 ? <Vazio>Nenhuma entrada, transferência ou saída registrada neste lote.</Vazio> : <ListaMovimentacoes itens={d.movimentacoes} />}
      <p className="fa-nota">Entradas na fazenda direto no lote, transferências (chegadas, saídas e mudanças de local do lote) e saídas do rebanho, da mais nova para a mais antiga.</p>
    </Painel>
  );
}

export function AbaHistoricoLote({ d, nomesLocais }: { d: DetalheLote; nomesLocais: Readonly<Record<number, string>> }) {
  return (
    <Painel titulo="Histórico de alterações" id="t-historico" icone="lapis">
      <HistoricoAlteracoes
        registros={d.auditoria}
        formatar={(campo, valor) => valorAuditoriaLote(campo, valor, nomesLocais)}
        vazio="Nenhuma alteração registrada. O lote veio dos dados fictícios da demo."
      />
    </Painel>
  );
}
