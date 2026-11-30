import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { ReactNode } from "react";
import { buscarFicha, buscarOpcoesAnimais } from "../../../lib/api.ts";
import {
  ABAS_FICHA,
  ROTULO_ESPECIE,
  ROTULO_SEXO,
  avisoSalvo,
  codigoValido,
  gmdTexto,
  hrefAba,
  lerLoteDeOrigem,
  lerAba,
  rotuloCategoria,
  textoIdade,
  valorDeAuditoria,
} from "../../../lib/animais.ts";
import type { ChaveAba, NomesPorId } from "../../../lib/animais.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, kg, moeda } from "../../../lib/formato.ts";
import { hrefEntrada } from "../../../lib/entradas.ts";
import { hrefRegistrarPesagem, pesagensValidas, rotuloTipoPesagem } from "../../../lib/pesagens.ts";
import { hrefLote } from "../../../lib/lotes.ts";
import { hrefTransferir } from "../../../lib/transferencia.ts";
import { hrefLancamento, hrefNovaVenda, hrefVenda } from "../../../lib/financeiro.ts";
import { hrefManejo, hrefNovoManejo } from "../../../lib/manejo.ts";
import type { FichaAnimal, MovimentacaoDaFicha, OpcoesAnimais, Parente } from "../../../lib/tipos.ts";
import AbasFicha from "../../../components/animais/AbasFicha";
import HistoricoAlteracoes from "../../../components/HistoricoAlteracoes";
import GraficoPesoAnimal from "../../../components/animais/GraficoPesoAnimal";
import LinhaDoTempo from "../../../components/animais/LinhaDoTempo";
import { EtiquetaStatus } from "../../../components/animais/TabelaAnimais";
import AnularPesagem from "../../../components/pesagens/AnularPesagem";

type Props = { params: Promise<{ codigo: string }>; searchParams: Promise<ParametrosUrl> };

// Título e página pedem a mesma ficha: o fetch tem signal (sem memoização do Next), então cache().
const fichaDoCodigo = cache(buscarFicha);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  if (!codigoValido(codigo)) return { title: NAO_ENCONTRADA };
  const resultado = await fichaDoCodigo(codigo);
  // API fora do ar (null): a página mostra o aviso com o código, então o título também.
  if (resultado && "naoEncontrado" in resultado) return { title: NAO_ENCONTRADA };
  return { title: `${codigo} — Animais — Fazenda Horizonte` };
}

const ficha = (codigo: string) => `/animais/${encodeURIComponent(codigo)}`;

// Ficha do animal (servidor). params e searchParams são Promises no Next 16. Código fora do
// formato ou que a API não conhece -> notFound() (a página 404 do app), antes de qualquer HTML.
export default async function FichaDoAnimal({ params, searchParams }: Props) {
  const { codigo } = await params;
  if (!codigoValido(codigo)) notFound();
  const busca = await searchParams;
  const [resultado, opcoes] = await Promise.all([fichaDoCodigo(codigo), buscarOpcoesAnimais()]);
  if (resultado && "naoEncontrado" in resultado) notFound();

  if (resultado === null) {
    return (
      <div className="pagina pagina-ficha">
        <p>
          <Link href="/animais" className="link-acao">
            ← Voltar para a lista
          </Link>
        </p>
        <h1>{codigo}</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }

  const f = resultado.dados;
  const a = f.animal;
  const aba = lerAba(busca.aba);
  const salvo = avisoSalvo(busca.salvo);
  const rotuloAba = ABAS_FICHA.find((x) => x.chave === aba)?.rotulo ?? "Resumo";
  // Veio do detalhe de um lote (?lote=3): o "Voltar" leva de volta a ele, não à lista de animais.
  const loteOrigem = lerLoteDeOrigem(busca.lote);

  return (
    <div className="pagina pagina-ficha">
      <p>
        <Link href={loteOrigem !== null ? `/lotes/${loteOrigem}` : "/animais"} className="link-acao">
          {loteOrigem !== null ? "← Voltar para o lote" : "← Voltar para a lista"}
        </Link>
      </p>

      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}

      <header className="cabecalho-ficha">
        {/* D2: sem foto. O selo mostra a espécie e o código, sem fingir uma imagem. */}
        <div className={`selo-animal selo-${a.especie}`} aria-hidden="true">
          <span className="selo-animal-especie">{ROTULO_ESPECIE[a.especie]}</span>
          <span className="selo-animal-codigo">{a.codigo}</span>
        </div>
        <div className="cabecalho-ficha-texto">
          <h1>
            {a.codigo}
            {a.nome ? <span className="ficha-nome"> · {a.nome}</span> : null}
          </h1>
          <p className="ficha-sub">
            {ROTULO_ESPECIE[a.especie]} · {rotuloCategoria(a.categoria)} · {ROTULO_SEXO[a.sexo]}
            {a.raca ? ` · ${a.raca}` : ""}
          </p>
          <div className="ficha-etiquetas">
            <EtiquetaStatus status={a.status} />
            {a.brinco ? <span className="etiqueta etiqueta-neutra">Brinco {a.brinco}</span> : null}
          </div>
        </div>
        <div className="acoes-cabecalho">
          {a.status === "ativo" ? (
            <>
              <Link href={hrefRegistrarPesagem(a.codigo)} className="botao botao-secundario">
                Registrar pesagem
              </Link>
              <Link href={hrefTransferir([a.codigo])} className="botao botao-secundario">
                Transferir
              </Link>
              <Link href={hrefNovaVenda([a.codigo])} className="botao botao-secundario">
                Vender
              </Link>
            </>
          ) : null}
          <Link href={`${ficha(a.codigo)}/editar`} className="botao botao-principal so-admin">
            Editar
          </Link>
        </div>
      </header>

      <AbasFicha codigo={a.codigo} atual={aba} lote={loteOrigem} />

      <section className="conteudo-aba" aria-labelledby="titulo-aba">
        <h2 id="titulo-aba">{rotuloAba}</h2>
        <ConteudoDaAba aba={aba} f={f} opcoes={opcoes} lote={loteOrigem} />
      </section>
    </div>
  );
}

function ConteudoDaAba({ aba, f, opcoes, lote }: { aba: ChaveAba; f: FichaAnimal; opcoes: OpcoesAnimais | null; lote: number | null }) {
  switch (aba) {
    case "resumo":
      return <Resumo f={f} opcoes={opcoes} lote={lote} />;
    case "pesagens":
      return <Pesagens f={f} />;
    case "movimentacoes":
      return <Movimentacoes f={f} />;
    case "genealogia":
      return <Genealogia f={f} />;
    case "manejo":
      return <Manejo f={f} />;
    case "custos":
      return <Custos f={f} />;
    case "documentos":
      return <EmBreve texto="Fora do MVP desta demo" detalhe="Upload de documentos e fotos não está nesta demonstração." />;
  }
}

/** Função que ainda não existe: só texto, nunca botão. */
function EmBreve({ texto, detalhe }: { texto: string; detalhe?: string }) {
  return (
    <div className="em-breve">
      <p className="aviso-pagina-parte">{texto}</p>
      {detalhe ? <p className="texto-suave">{detalhe}</p> : null}
    </div>
  );
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function LinkParente({ p }: { p: Parente | null }) {
  if (!p) return <span className="texto-suave">Não informado</span>;
  return (
    <Link href={ficha(p.codigo)}>
      {p.codigo}
      {p.nome ? ` — ${p.nome}` : ""}
    </Link>
  );
}

function Resumo({ f, opcoes, lote }: { f: FichaAnimal; opcoes: OpcoesAnimais | null; lote: number | null }) {
  const a = f.animal;
  const nomes: NomesPorId = {
    lotes: Object.fromEntries((opcoes?.lotes ?? []).map((l) => [l.id, l.nome])),
    locais: Object.fromEntries((opcoes?.locais ?? []).map((l) => [l.id, l.nome])),
  };
  // Peso atual e data: só pesagens válidas (a anulada fica na tabela, fora das contas, D3).
  const ultima = pesagensValidas(f.pesagens).at(-1);
  return (
    <div className="resumo-ficha">
      <div className="grade-ficha">
        <section className="bloco" aria-labelledby="t-dados">
          <h3 id="t-dados">Dados do animal</h3>
          <dl className="lista-dados">
            <Dado rotulo="Brinco/RFID">{a.brinco ?? "—"}</Dado>
            <Dado rotulo="Nome">{a.nome ?? "—"}</Dado>
            <Dado rotulo="Raça">{a.raca ?? "—"}</Dado>
            <Dado rotulo="Nascimento">
              {a.nascimento ? `${data(a.nascimento)}${a.nascimentoEstimado ? " (estimada)" : ""}` : "—"}
            </Dado>
            <Dado rotulo="Idade">{textoIdade(a.idadeMeses)}</Dado>
            <Dado rotulo="Origem">{a.origemRotulo}</Dado>
            <Dado rotulo="Data de entrada">{data(a.dataEntrada)}</Dado>
            {a.entrada ? (
              <Dado rotulo="Entrada">
                <LinkEntrada e={a.entrada} />
              </Dado>
            ) : null}
            <Dado rotulo="Lote">{a.loteNome ?? "Sem lote"}</Dado>
            <Dado rotulo="Local">{a.localNome ?? "—"}</Dado>
            {a.dataSaida ? (
              <Dado rotulo="Saída">
                {data(a.dataSaida)}
                {a.motivoSaida ? ` — ${a.motivoSaida}` : ""}
              </Dado>
            ) : null}
            {a.venda ? (
              <Dado rotulo="Venda">
                <Link href={hrefVenda(a.venda.id)}>
                  {data(a.venda.data)} · {a.venda.comprador}
                </Link>
                <span className="texto-suave"> · {moeda(a.venda.valorCentavos)}</span>
              </Dado>
            ) : null}
            <Dado rotulo="Pai">
              <LinkParente p={a.pai} />
            </Dado>
            <Dado rotulo="Mãe">
              <LinkParente p={a.mae} />
            </Dado>
          </dl>
          {a.observacoes ? (
            <div className="observacoes">
              <h4>Observações</h4>
              <p>{a.observacoes}</p>
            </div>
          ) : null}
        </section>

        <section className="bloco" aria-labelledby="t-peso">
          <h3 id="t-peso">Peso e custo</h3>
          <dl className="lista-dados">
            <Dado rotulo="Peso atual">
              {f.pesoAtualKg !== null ? (
                <>
                  <span className="valor-dado">{kg(f.pesoAtualKg)}</span>
                  {ultima ? <span className="texto-suave"> em {data(ultima.data)}</span> : null}
                </>
              ) : (
                "Sem pesagem"
              )}
            </Dado>
            <Dado rotulo="Último GMD">
              {f.gmdUltimo !== null ? <span className="valor-dado">{gmdTexto(f.gmdUltimo)}</span> : <span className="texto-suave">GMD precisa de duas pesagens</span>}
            </Dado>
            <Dado rotulo="Custo de aquisição">
              {f.custoAquisicaoCentavos !== null ? <span className="valor-dado">{moeda(f.custoAquisicaoCentavos)}</span> : "—"}
            </Dado>
          </dl>
          <p>
            <Link href={hrefAba(a.codigo, "pesagens", lote)} className="link-acao" scroll={false}>
              Ver pesagens e gráfico
            </Link>
          </p>
        </section>
      </div>

      <div className="grade-ficha">
        <section className="bloco" aria-labelledby="t-tempo">
          <h3 id="t-tempo">Linha do tempo</h3>
          <LinhaDoTempo eventos={f.linhaDoTempo} />
        </section>

        <section className="bloco" aria-labelledby="t-historico">
          <h3 id="t-historico">Histórico de alterações</h3>
          <HistoricoAlteracoes
            registros={f.auditoria}
            formatar={(campo, valor) => valorDeAuditoria(campo, valor, nomes)}
            vazio="Nenhuma alteração registrada. O cadastro veio dos dados fictícios da demo."
          />
        </section>
      </div>
    </div>
  );
}

/** "Compra de 10 animais em 01/10/2026" com link para o resumo da entrada. */
function LinkEntrada({ e }: { e: NonNullable<FichaAnimal["animal"]["entrada"]> }) {
  return (
    <>
      <Link href={hrefEntrada(e.id)}>
        {e.tipoRotulo} {e.quantidade === 1 ? "de 1 animal" : `de ${e.quantidade} animais`} em {data(e.data)}
      </Link>
      {e.fornecedor ? <span className="texto-suave"> · {e.fornecedor}</span> : null}
    </>
  );
}

function Pesagens({ f }: { f: FichaAnimal }) {
  const p = f.pesagens;
  // Gráfico e contagem só com as válidas; a tabela mostra todas, com a anulada marcada (D3).
  const validas = pesagensValidas(p);
  const ativo = f.animal.status === "ativo";
  return (
    <div className="aba-pesagens">
      <section className="bloco" aria-labelledby="t-grafico">
        <header className="bloco-cabecalho">
          <h3 id="t-grafico">Evolução do peso</h3>
          <p className="bloco-descricao">Cada ponto é uma pesagem, na data em que foi feita.</p>
        </header>
        {validas.length === 0 ? (
          <div className="bloco-vazio">
            <p>{p.length === 0 ? "Nenhuma pesagem registrada." : "Nenhuma pesagem válida: as que existem foram anuladas."}</p>
          </div>
        ) : (
          <GraficoPesoAnimal codigo={f.animal.codigo} pesagens={validas} />
        )}
        {validas.length === 1 ? <p className="bloco-nota">GMD precisa de duas pesagens.</p> : null}
        {ativo ? (
          <p>
            <Link href={hrefRegistrarPesagem(f.animal.codigo)} className="botao botao-principal">
              Registrar pesagem
            </Link>
          </p>
        ) : (
          <p className="bloco-nota">Animal fora do rebanho ativo: não recebe pesagem nova.</p>
        )}
      </section>

      {p.length ? (
        <section className="bloco" aria-labelledby="t-tabela">
          <h3 id="t-tabela">Pesagens e GMD</h3>
          <div className="tabela-rolavel">
            <table className="tabela-dados tabela-pesagens">
              <caption className="sr-only">Pesagens de {f.animal.codigo}, da mais antiga para a mais nova</caption>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col" className="col-num">Peso</th>
                  <th scope="col">Tipo</th>
                  <th scope="col" className="col-num">Dias</th>
                  <th scope="col" className="col-num">Ganho</th>
                  <th scope="col" className="col-num">GMD</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {p.map((x) => (
                  <tr key={x.id} data-anulada={x.anulada || undefined}>
                    <th scope="row">{data(x.data)}</th>
                    <td>{kg(x.pesoKg)}</td>
                    <td className="col-texto">{x.tipoRotulo ?? rotuloTipoPesagem(x.tipo)}</td>
                    <td>{x.diasDesdeAnterior ?? "—"}</td>
                    <td>{x.ganhoKg === null ? "—" : `${x.ganhoKg > 0 ? "+" : ""}${kg(x.ganhoKg)}`}</td>
                    <td>{gmdTexto(x.gmdDesdeAnterior)}</td>
                    <td className="col-texto col-situacao">
                      {x.anulada ? (
                        <>
                          <span className="etiqueta etiqueta-anulada">Anulada</span>
                          {x.anulacao ? (
                            <span className="motivo-anulacao">
                              Motivo: {x.anulacao.motivo}
                              {x.anulacao.usuario ? ` · por ${x.anulacao.usuario}` : ""}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <>
                          {x.discrepanciaConfirmada ? <span className="etiqueta etiqueta-neutra">Discrepância confirmada</span> : "Válida"}
                          {ativo ? <AnularPesagem id={x.id} dataPesagem={x.data} pesoKg={x.pesoKg} /> : null}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="bloco-descricao">
            GMD = (peso − peso anterior válido) ÷ dias entre as pesagens. Só aparece com duas pesagens e intervalo positivo. A pesagem anulada continua aqui, mas sai
            do gráfico, do GMD e do Dashboard.
          </p>
        </section>
      ) : null}
    </div>
  );
}

function Movimentacoes({ f }: { f: FichaAnimal }) {
  const transferencias = f.movimentacoes.filter((m) => m.tipo === "transferencia").length;
  return (
    <div className="aba-simples">
      <ol className="lista">
        {f.movimentacoes.map((m, i) => (
          <li key={`${m.data}-${i}`} className="item-atividade">
            <time dateTime={m.data} className="item-data">
              {data(m.data)}
            </time>
            <div>
              {m.tipo === "transferencia" && m.origem && m.destino ? <Transferencia m={m} /> : <p>{m.texto}</p>}
              {m.valorCentavos !== null && m.tipo === "entrada" ? <p className="item-meta">Custo de aquisição: {moeda(m.valorCentavos)}</p> : null}
              {m.tipo === "entrada" && f.animal.entrada ? (
                <p className="item-meta">
                  <LinkEntrada e={f.animal.entrada} />
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      {transferencias === 0 ? <p className="texto-suave">Nenhuma transferência de lote ou local.</p> : null}
      {f.animal.status === "ativo" ? (
        <p>
          <Link href={hrefTransferir([f.animal.codigo])} className="botao botao-secundario">
            Transferir de lote ou local
          </Link>
        </p>
      ) : null}
    </div>
  );
}

const nomeLote = (p: NonNullable<MovimentacaoDaFicha["origem"]>) => (p.loteNome ? `Lote ${p.loteNome}` : "Sem lote");
const nomeLocal = (p: NonNullable<MovimentacaoDaFicha["origem"]>) => p.localNome ?? "sem local";

/** Origem -> destino de uma transferência, com motivo e quem registrou. Nomes sempre como texto. */
function Transferencia({ m }: { m: MovimentacaoDaFicha }) {
  const o = m.origem!;
  const d = m.destino!;
  return (
    <>
      <p>
        <strong>Transferência</strong>
      </p>
      <p className="transferencia-trecho">
        <span>
          {nomeLote(o)} · {nomeLocal(o)}
        </span>
        <span aria-hidden="true"> → </span>
        <span className="sr-only"> para </span>
        <span>
          {nomeLote(d)} · {nomeLocal(d)}
        </span>
      </p>
      <p className="item-meta">
        {m.motivo ? `Motivo: ${m.motivo}` : "Sem motivo informado"}
        {m.usuario ? ` · por ${m.usuario}` : ""}
      </p>
    </>
  );
}

function Genealogia({ f }: { f: FichaAnimal }) {
  const a = f.animal;
  return (
    <div className="aba-simples">
      <dl className="lista-dados">
        <Dado rotulo="Pai">
          <LinkParente p={a.pai} />
        </Dado>
        <Dado rotulo="Mãe">
          <LinkParente p={a.mae} />
        </Dado>
      </dl>
      <h3>Filhos cadastrados</h3>
      {a.filhos.length === 0 ? (
        <p className="lista-vazia">Nenhum filho cadastrado.</p>
      ) : (
        <ul className="lista">
          {a.filhos.map((x) => (
            <li key={x.codigo}>
              <Link href={ficha(x.codigo)}>
                {x.codigo}
                {x.nome ? ` — ${x.nome}` : ""}
              </Link>
              <span className="item-meta">
                {ROTULO_SEXO[x.sexo]}
                {x.nascimento ? ` · nascido em ${data(x.nascimento)}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Reproducao f={f} />
    </div>
  );
}

function Custos({ f }: { f: FichaAnimal }) {
  return (
    <div className="aba-simples">
      <dl className="lista-dados">
        <Dado rotulo="Custo de aquisição">
          {f.custoAquisicaoCentavos !== null ? (
            <span className="valor-dado">{moeda(f.custoAquisicaoCentavos)}</span>
          ) : (
            <span className="texto-suave">Sem custo de aquisição: o animal não veio de compra.</span>
          )}
        </Dado>
        <Dado rotulo="Custo de alimentação">
          {f.custoAlimentacao.fornecimentos > 0 ? (
            <>
              <span className="valor-dado">{moeda(f.custoAlimentacao.totalCentavos)}</span>
              <span className="texto-suave"> {f.custoAlimentacao.rotulo}</span>
            </>
          ) : (
            <span className="texto-suave">Nenhum fornecimento ao lote enquanto o animal estava nele.</span>
          )}
        </Dado>
      </dl>
      {f.custoAlimentacao.porLote.length > 0 ? (
        <>
          <h3>Alimentação por lote</h3>
          <ul className="lista">
            {f.custoAlimentacao.porLote.map((l) => (
              <li key={l.loteId} className="item-linha">
                <span>
                  <Link href={hrefLote(l.loteId)}>{l.loteNome}</Link>
                  <span className="texto-suave"> · {l.fornecimentos === 1 ? "1 fornecimento" : `${l.fornecimentos} fornecimentos`}</span>
                </span>
                <span className="valor-dado">{moeda(l.custoCentavos)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="bloco-nota">Estimado: em cada fornecimento ao lote, o custo dividido pelos animais que estavam nele naquele dia.</p>
      <CustoConsolidado c={f.custoConsolidado} />
    </div>
  );
}

// Parte 7 (spec 13.6): aquisição + alimentação + sanidade + outros, e o resultado da venda.
function CustoConsolidado({ c }: { c: FichaAnimal["custoConsolidado"] }) {
  return (
    <section className="bloco-consolidado" aria-labelledby="t-consolidado">
      <h3 id="t-consolidado">Custo consolidado (estimado)</h3>
      <dl className="lista-dados">
        <Dado rotulo="Aquisição">
          <span className="valor-dado">{moeda(c.aquisicaoCentavos)}</span>
        </Dado>
        <Dado rotulo="Alimentação">
          <span className="valor-dado">{moeda(c.alimentacaoCentavos)}</span>
        </Dado>
        <Dado rotulo="Sanidade">
          <span className="valor-dado">{moeda(c.sanidadeCentavos)}</span>
        </Dado>
        <Dado rotulo="Outros custos">
          <span className="valor-dado">{moeda(c.outrosCentavos)}</span>
        </Dado>
        <Dado rotulo="Total">
          <strong className="valor-dado">{moeda(c.totalCentavos)}</strong>
        </Dado>
      </dl>
      {c.outros.length > 0 ? (
        <ul className="lista">
          {c.outros.map((o) => (
            <li key={o.lancamentoId} className="item-linha">
              <span>
                <Link href={hrefLancamento(o.lancamentoId)}>{o.descricao}</Link>
                <span className="texto-suave">
                  {" "}
                  · {o.categoria} · {data(o.data)}
                  {o.rateado ? " · parte do lote" : ""}
                </span>
              </span>
              <span className="valor-dado">{moeda(o.valorCentavos)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {c.venda ? (
        <p className="resultado-venda">
          <Link href={hrefVenda(c.venda.id)}>Venda de {data(c.venda.data)}</Link> para {c.venda.comprador}: receita {moeda(c.venda.receitaCentavos)}
          {c.venda.despesasCentavos > 0 ? `, despesas ${moeda(c.venda.despesasCentavos)}` : ""}. Resultado estimado:{" "}
          <strong className={c.venda.resultadoCentavos < 0 ? "valor-negativo" : "valor-receita"}>{moeda(c.venda.resultadoCentavos)}</strong>
        </p>
      ) : null}
      <p className="bloco-nota">{c.nota}</p>
    </section>
  );
}

// Parte 8: manejos sanitários do animal e dos lotes em que ele estava no dia.
function Manejo({ f }: { f: FichaAnimal }) {
  const a = f.animal;
  return (
    <div className="aba-simples">
      {a.status === "ativo" ? (
        <p>
          <Link href={hrefNovoManejo({ animal: a.codigo })} className="botao botao-secundario">
            Registrar manejo
          </Link>
        </p>
      ) : null}
      {f.manejo.length === 0 ? (
        <p className="lista-vazia">Nenhum manejo registrado para este animal.</p>
      ) : (
        <ol className="lista">
          {f.manejo.map((m) => (
            <li key={m.id} className="item-atividade" data-cancelado={m.anulado || undefined}>
              <time dateTime={m.data} className="item-data">
                {data(m.data)}
              </time>
              <div>
                <p>
                  <Link href={hrefManejo(m.id)}>
                    <strong>{m.tipoRotulo}</strong>
                    {m.produto ? `: ${m.produto}` : ""}
                  </Link>
                  {m.anulado ? <span className="etiqueta etiqueta-lanc-cancelado"> Anulado</span> : null}
                </p>
                <p className="item-meta">
                  {m.animalCodigo ? "Neste animal" : `No lote ${m.loteNome}`}
                  {m.veterinario ? ` · ${m.veterinario}` : ""}
                  {m.proximaData ? ` · próximo em ${data(m.proximaData)}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="bloco-nota">O custo dos manejos entra na aba Custos (os do lote, divididos pelos animais do dia).</p>
    </div>
  );
}

function Reproducao({ f }: { f: FichaAnimal }) {
  const a = f.animal;
  return (
    <>
      <h3>Reprodução</h3>
      {f.reproducao.length === 0 ? (
        <p className="lista-vazia">Nenhum evento reprodutivo registrado.</p>
      ) : (
        <ol className="lista">
          {f.reproducao.map((e) => (
            <li key={e.id} className="item-atividade">
              <time dateTime={e.data} className="item-data">
                {data(e.data)}
              </time>
              <div>
                <p>
                  <strong>{e.tipoRotulo}</strong>
                  {e.femeaCodigo !== a.codigo ? ` · fêmea ${e.femeaCodigo}` : ""}
                  {e.machoCodigo && e.machoCodigo !== a.codigo ? ` · reprodutor ${e.machoCodigo}` : ""}
                </p>
                <p className="item-meta">{[e.resultadoRotulo, e.previsaoParto ? `parto previsto ${data(e.previsaoParto)}` : null, e.filhoteCodigo ? `filhote ${e.filhoteCodigo}` : null, e.observacao].filter(Boolean).join(" · ")}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {a.sexo === "F" && a.status === "ativo" ? (
        <p>
          <Link href={`/manejo/reproducao/novo?animal=${encodeURIComponent(a.codigo)}`} className="botao botao-secundario">
            Registrar evento reprodutivo
          </Link>
        </p>
      ) : null}
    </>
  );
}
