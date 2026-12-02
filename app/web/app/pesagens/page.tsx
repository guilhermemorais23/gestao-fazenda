import type { Metadata } from "next";
import Link from "next/link";
import { buscarDashboard, buscarInicio, buscarOpcoesPesagens, buscarPesagens } from "../../lib/api.ts";
import { mostrarBoasVindas, temFiltroNaUrl } from "../../lib/boasVindas.ts";
import BoasVindas from "../../components/BoasVindas";
import { contagemAnimais, hrefAba, textoGmd } from "../../lib/animais.ts";
import { lerFiltros } from "../../lib/filtros.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { data, kg, numero } from "../../lib/formato.ts";
import { hrefPesarLote, hrefRegistrarPesagem } from "../../lib/pesagens.ts";
import {
  abasPesagens,
  cardsPesagens,
  filtrosDaAba,
  hrefListaPesagens,
  lerBuscaPesagens,
  origemPesagem,
  podeAnular,
  quemPesou,
  statusPesagem,
  textoPesoAnterior,
} from "../../lib/listaPesagens.ts";
import type { CardPesagens } from "../../lib/listaPesagens.ts";
import type { NomeIcone } from "../../lib/painel.ts";
import { lerPaginaUrl } from "../../lib/paginacao.ts";
import type { Pagina } from "../../lib/paginacao.ts";
import type { PesagemDaLista } from "../../lib/tipos.ts";
import { descricaoDoPeso, notaDoPeso } from "../../lib/peso.ts";
import BotaoVoltar from "../../components/BotaoVoltar";
import Icone from "../../components/Icone";
import Paginacao from "../../components/Paginacao";
import Recolhivel from "../../components/Recolhivel";
import Linha from "../../components/graficos/Linha";
import AvatarAnimal from "../../components/animais/AvatarAnimal";
import AnularPesagem from "../../components/pesagens/AnularPesagem";
import FiltrosPesagens from "../../components/pesagens/FiltrosPesagens";
import "./pesagens.css";

export const metadata: Metadata = { title: "Pesagens — Fazenda Horizonte" };

const ICONE_CARD: Record<CardPesagens["chave"], NomeIcone> = { pesagens: "pesagem", peso: "peso", gmd: "relatorio", sem: "alerta" };

function Card({ c }: { c: CardPesagens }) {
  const dentro = (
    <>
      <span className={`vg-card-icone tom-${c.tom}`}>
        <Icone nome={ICONE_CARD[c.chave]} tamanho={24} />
      </span>
      <span className="vg-card-textos">
        <span className="vg-card-titulo">{c.titulo}</span>
        <span className="vg-card-valor pes-card-valor">{c.valor}</span>
        <span className="pes-card-aux">{c.aux}</span>
      </span>
    </>
  );
  const classe = `vg-card pes-card pes-card-${c.tom}`;
  if (!c.href) return <div className={classe}>{dentro}</div>;
  return (
    <Link href={c.href} className={classe} title="Ver os alertas de animais sem pesagem">
      {dentro}
    </Link>
  );
}

function Dia({ p }: { p: PesagemDaLista }) {
  return (
    <span className="ultima-pesagem pes-dia">
      <Icone nome="calendario" tamanho={16} />
      <span className="valor-dado">{data(p.data)}</span>
    </span>
  );
}

function Animal({ p, tamanho }: { p: PesagemDaLista; tamanho: number }) {
  return (
    <span className="animal-celula pes-animal">
      <AvatarAnimal especie={p.especie} raca={p.raca ?? null} codigo={p.codigo} tamanho={tamanho} />
      <span className="animal-textos">
        <Link href={hrefAba(p.codigo, "pesagens")} className="codigo-animal">
          {p.codigo}
        </Link>
        <span className="texto-suave texto-pequeno animal-sub">
          Brinco: {p.brinco ?? "—"}
          {p.animalNome ? ` · ${p.animalNome}` : ""}
        </span>
      </span>
    </span>
  );
}

/** GMD (D6): verde com "+" quando ganha, âmbar com "−" quando perde; "—" sem base. */
function Gmd({ p, curto }: { p: PesagemDaLista; curto: boolean }) {
  const g = textoGmd(p.gmdDesdeAnterior);
  return (
    <span className="valor-dado gmd" data-sinal={g.sinal ?? undefined} title={p.diasDesdeAnterior ? `${p.diasDesdeAnterior} dias desde a pesagem anterior` : undefined}>
      {curto ? g.texto.replace(" kg/dia", "") : g.texto}
    </span>
  );
}

function Origem({ p }: { p: PesagemDaLista }) {
  const o = origemPesagem(p);
  return (
    <span className="pes-origem">
      <span>{o.tipo}</span>
      <span className="texto-suave texto-pequeno">{o.metodo}</span>
    </span>
  );
}

function Status({ p }: { p: PesagemDaLista }) {
  const s = statusPesagem(p);
  return (
    <span className="pes-status">
      <span className={s.chave === "anulada" ? "etiqueta etiqueta-anulada" : `etiqueta pes-sit pes-sit-${s.chave}`}>{s.rotulo}</span>
      {p.anulada && p.anulacao?.motivo ? (
        <span className="motivo-anulacao">
          Motivo: {p.anulacao.motivo}
          {p.anulacao.usuario ? ` · por ${p.anulacao.usuario}` : ""}
        </span>
      ) : null}
    </span>
  );
}

// Pesagens no visual novo (mesmo princípio de Animais e Estoque): cards do período, abas por
// espécie, busca e filtros numa linha, a evolução do peso por lote num cartão que recolhe e a
// lista num cartão com paginação numerada (cartões no celular). A API pagina no banco e manda o
// GMD (só intervalo positivo), o resumo e as contagens; searchParams é assíncrono no Next 16.
// Anulada (D3) nunca some: fica marcada, com o motivo, e fora das contas. Não há R$ nesta tela.
export default async function Pesagens({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const [opcoes, inicio] = await Promise.all([buscarOpcoesPesagens(), buscarInicio()]);
  // Parte 11: nenhuma pesagem na fazenda do cliente = boas-vindas (sem animais, o botão é cadastrar animal).
  if (inicio && mostrarBoasVindas("pesagens", inicio, temFiltroNaUrl(params))) return <BoasVindas tela="pesagens" contagens={inicio.contagens} />;
  const filtros = lerFiltros(params, opcoes ? opcoes.lotes.map((l) => l.id) : null);
  const q = lerBuscaPesagens(params);
  // A evolução do peso por lote (antes no Dashboard) mora aqui desde a Visão geral nova.
  const [lista, painel] = opcoes ? await Promise.all([buscarPesagens(filtros, lerPaginaUrl(params.pagina), q), buscarDashboard(filtros)]) : [null, null];
  const peso = painel?.blocos.peso ?? null;
  // A API já devolve só a página pedida; aqui só monta o "Mostrando 1 a 20 de N".
  const pagina: Pagina<PesagemDaLista> | null = lista
    ? {
        itens: lista.itens,
        pagina: lista.pagina,
        paginas: lista.paginas,
        total: lista.total,
        inicio: lista.total ? (lista.pagina - 1) * lista.porPagina + 1 : 0,
        fim: (lista.pagina - 1) * lista.porPagina + lista.itens.length,
      }
    : null;
  const lotesParaPesar = (opcoes?.lotes ?? []).filter((l) => l.animais > 0 && (filtros.especie === null || l.especie === filtros.especie));
  const pesarLote = filtros.lote !== null ? hrefPesarLote(filtros.lote) : "#pesar-lote";

  return (
    <div className="pagina pagina-animais animais-v3 pesagens-v2">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-animais">
            <span className="kpi-icone" aria-hidden="true">
              <Icone nome="pesagem" tamanho={26} />
            </span>
            <div>
              <h1>Pesagens</h1>
              <p className="cabecalho-subtitulo">Registro de pesos e ganho médio diário do rebanho</p>
            </div>
          </div>
          <div className="acoes-cabecalho">
            <Link href={pesarLote} className="botao botao-secundario">
              <Icone nome="lote" tamanho={18} />
              Pesar lote
            </Link>
            <Link href={hrefRegistrarPesagem()} className="botao botao-principal">
              <Icone nome="mais" tamanho={18} />
              Registrar pesagem
            </Link>
          </div>
        </div>
      </header>

      {lista === null || pagina === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-resumo pes-cards" aria-label={`Resumo de ${data(lista.periodo.inicio)} a ${data(lista.periodo.fim)}`}>
            {cardsPesagens(lista).map((c) => (
              <Card key={c.chave} c={c} />
            ))}
          </section>

          <div className="filtros-animais pes-barra">
            <nav className="abas-especie pes-abas" aria-label="Espécie">
              {abasPesagens(lista.porEspecie).map((a) => {
                const ativa = (filtros.especie ?? "") === a.valor;
                return (
                  <Link
                    key={a.valor || "todas"}
                    href={hrefListaPesagens(filtrosDaAba(filtros, a.valor, opcoes?.lotes ?? []), q)}
                    className="aba-especie"
                    aria-current={ativa ? "page" : undefined}
                    scroll={false}
                  >
                    {a.rotulo}
                    {a.n !== null ? <span className="aba-especie-num">({numero(a.n)})</span> : null}
                  </Link>
                );
              })}
            </nav>
            <FiltrosPesagens opcoes={opcoes} atuais={filtros} q={q} />
          </div>

          {peso && peso.series.length ? (
            <Recolhivel className="vg-painel bloco-recolhivel pes-painel" aberto resumo={<h2>Evolução do peso por lote</h2>}>
              <p className="pes-painel-descricao">{peso.janela ? descricaoDoPeso(peso.janela.meses) : "Peso médio mês a mês de cada lote."}</p>
              <p className="pes-painel-nota">{notaDoPeso(peso.minimoPesagens)}</p>
              <Linha series={peso.series} janela={peso.janela} />
            </Recolhivel>
          ) : null}

          <section aria-labelledby="t-lista" className="resultado-animais">
            <h2 id="t-lista" className="sr-only" aria-live="polite">
              Pesagens do período: {numero(lista.total)}
            </h2>
            {lista.itens.length === 0 ? (
              <p className="aviso" role="status">
                Nenhuma pesagem com esses filtros{q ? ` e a busca “${q}”` : ""}.
              </p>
            ) : (
              <div className="lista-animais">
                <div className="cartao-tabela pes-cartao">
                  <table className="tabela-animais tabela-animais-v3 pes-tabela">
                    <caption className="sr-only">Pesagens, da mais recente para a mais antiga</caption>
                    <thead>
                      <tr>
                        <th scope="col">Data</th>
                        <th scope="col">Animal</th>
                        <th scope="col">Lote</th>
                        <th scope="col">Peso</th>
                        <th scope="col">Peso anterior</th>
                        <th scope="col">GMD (kg/dia)</th>
                        <th scope="col">Origem</th>
                        <th scope="col">Status</th>
                        <th scope="col">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lista.itens.map((p) => (
                        <tr key={p.id} data-anulada={p.anulada || undefined}>
                          <td>
                            <Dia p={p} />
                          </td>
                          <th scope="row">
                            <Animal p={p} tamanho={36} />
                          </th>
                          <td>{p.loteNome ?? "Sem lote"}</td>
                          <td className="valor-dado pes-peso">{kg(p.pesoKg)}</td>
                          <td className="valor-dado">{textoPesoAnterior(p)}</td>
                          <td>
                            <Gmd p={p} curto />
                          </td>
                          <td>
                            <Origem p={p} />
                          </td>
                          <td className="col-situacao">
                            <Status p={p} />
                          </td>
                          <td className="col-situacao">
                            <div className="acoes-linha pes-acoes">
                              <Link href={hrefAba(p.codigo, "pesagens")} className="botao-linha" aria-label={`Ver ficha de ${quemPesou(p)}`} title="Ver ficha">
                                <Icone nome="olho" tamanho={18} />
                              </Link>
                              {podeAnular(p) ? <AnularPesagem id={p.id} dataPesagem={p.data} pesoKg={p.pesoKg} /> : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <ul className="cartoes-animais pes-cartoes">
                    {lista.itens.map((p) => (
                      <li key={p.id} className="cartao-animal" data-anulada={p.anulada || undefined}>
                        <div className="cartao-topo">
                          <Animal p={p} tamanho={44} />
                          <Status p={p} />
                        </div>
                        <p className="cartao-meta">
                          <Dia p={p} /> · {p.loteNome ?? "Sem lote"}
                        </p>
                        <dl className="cartao-numeros">
                          <div>
                            <dt>Peso</dt>
                            <dd className="valor-dado">{kg(p.pesoKg)}</dd>
                          </div>
                          <div>
                            <dt>Peso anterior</dt>
                            <dd className="valor-dado">{textoPesoAnterior(p)}</dd>
                          </div>
                          <div>
                            <dt>GMD</dt>
                            <dd>
                              <Gmd p={p} curto={false} />
                            </dd>
                          </div>
                          <div>
                            <dt>Origem</dt>
                            <dd>
                              <Origem p={p} />
                            </dd>
                          </div>
                        </dl>
                        <div className="acoes-linha">
                          <Link href={hrefAba(p.codigo, "pesagens")} className="botao botao-secundario botao-pequeno" aria-label={`Ver ficha de ${quemPesou(p)}`}>
                            <Icone nome="olho" tamanho={18} />
                            <span>Ver ficha</span>
                          </Link>
                          {podeAnular(p) ? <AnularPesagem id={p.id} dataPesagem={p.data} pesoKg={p.pesoKg} /> : null}
                        </div>
                      </li>
                    ))}
                  </ul>

                  <Paginacao p={pagina} base="/pesagens" params={params} sempreMostrando unidade={pagina.total === 1 ? "pesagem" : "pesagens"} comTexto />
                </div>
              </div>
            )}
            <p className="texto-suave pes-nota">
              GMD = (peso − peso anterior válido) ÷ dias entre as pesagens, só com intervalo positivo. A pesagem anulada continua na lista, com o motivo, mas não entra no GMD
              nem no peso médio.
            </p>
          </section>

          <section className="vg-painel pes-pesar" aria-labelledby="pesar-lote" id="pesar-lote-bloco">
            <header className="vg-painel-topo">
              <h2 id="pesar-lote" tabIndex={-1}>
                Pesar lote
              </h2>
            </header>
            {lotesParaPesar.length === 0 ? (
              <p className="lista-vazia">Nenhum lote ativo com animais{filtros.especie ? " desta espécie" : ""}.</p>
            ) : (
              <ul className="pes-lotes">
                {lotesParaPesar.map((l) => (
                  <li key={l.id} className="pes-lote">
                    <span className="pes-lote-textos">
                      <span className="pes-lote-nome">{l.nome}</span>
                      <span className="texto-suave texto-pequeno">{contagemAnimais(l.animais)} ativos</span>
                    </span>
                    <Link href={hrefPesarLote(l.id)} className="botao botao-secundario botao-pequeno" aria-label={`Pesar o lote ${l.nome}`}>
                      <Icone nome="pesagem" tamanho={16} />
                      Pesar
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
