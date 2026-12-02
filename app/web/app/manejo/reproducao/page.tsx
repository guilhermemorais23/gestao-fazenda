import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { buscarOpcoesReproducao, buscarReproducao } from "../../../lib/api.ts";
import { data, hojeLocal, numero } from "../../../lib/formato.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { avisoManejoSalvo } from "../../../lib/manejo.ts";
import { paginar } from "../../../lib/paginacao.ts";
import {
  abasReproducao,
  acoesReproducao,
  cardsReproducao,
  emAndamento,
  especieValida,
  filtrarEventos,
  hrefFemea,
  hrefNovoEvento,
  hrefReproducao,
  JANELA_PARTOS_DIAS,
  lerFiltrosReproducao,
  prazoDoParto,
  rotuloEspecie,
  rotuloTipo,
  textoEmDias,
  tomResultado,
} from "../../../lib/reproducao.ts";
import type { CardReproducao, Previsto } from "../../../lib/reproducao.ts";
import { diferencaDias } from "../../../lib/agenda.ts";
import { hrefAba } from "../../../lib/animais.ts";
import type { EventoReprodutivo } from "../../../lib/tipos.ts";
import BotaoVoltar from "../../../components/BotaoVoltar";
import Icone from "../../../components/Icone";
import Paginacao from "../../../components/Paginacao";
import Cartao from "../../../components/visao/Cartao";
import AvatarAnimal from "../../../components/animais/AvatarAnimal";
import AbasManejo from "../../../components/manejo/AbasManejo";
import IconeAgenda from "../../../components/manejo/agenda/IconeAgenda";
import MenuEvento from "../../../components/manejo/agenda/MenuEvento";
import FiltroTipoReproducao from "../../../components/manejo/reproducao/FiltroTipoReproducao";
import "./reproducao.css";
import VazioSimples from "../../../components/VazioSimples";

export const metadata: Metadata = { title: "Reprodução — Fazenda Horizonte" };

const ICONE_CARD: Record<CardReproducao["chave"], ReactNode> = {
  matrizes: <Icone nome="rebanho" tamanho={24} />,
  prenhes: <IconeAgenda nome="reproducao" tamanho={24} />,
  partos: <Icone nome="calendario" tamanho={24} />,
  nascimentos: <Icone nome="ovino" tamanho={24} />,
};

function Card({ c }: { c: CardReproducao }) {
  return (
    <div className={`vg-card rep-card rep-card-${c.tom}`}>
      <span className={`vg-card-icone tom-${c.tom}`}>{ICONE_CARD[c.chave]}</span>
      <span className="vg-card-textos">
        <span className="vg-card-titulo">{c.titulo}</span>
        <span className="vg-card-valor rep-card-valor">{c.valor}</span>
        <span className="rep-card-aux">{c.aux}</span>
      </span>
    </div>
  );
}

function Femea({ codigo, brinco, nome, especie, raca, tamanho }: { codigo: string; brinco: string | null; nome: string | null; especie: string; raca: string | null; tamanho: number }) {
  const e = especieValida(especie);
  return (
    <span className="animal-celula rep-femea">
      {e ? <AvatarAnimal especie={e} raca={raca} codigo={codigo} tamanho={tamanho} /> : null}
      <span className="animal-textos">
        <Link href={hrefFemea(codigo)} className="codigo-animal">
          {codigo}
        </Link>
        <span className="texto-suave texto-pequeno animal-sub">
          Brinco: {brinco ?? "—"}
          {nome ? ` · ${nome}` : ""}
        </span>
      </span>
    </span>
  );
}

const FemeaDoEvento = ({ e, tamanho }: { e: EventoReprodutivo; tamanho: number }) => (
  <Femea codigo={e.femeaCodigo} brinco={e.femeaBrinco ?? null} nome={e.femeaNome} especie={e.especie} raca={e.femeaRaca ?? null} tamanho={tamanho} />
);

function Dia({ iso }: { iso: string }) {
  return (
    <span className="ultima-pesagem rep-dia">
      <Icone nome="calendario" tamanho={16} />
      <time dateTime={iso} className="valor-dado">
        {data(iso)}
      </time>
    </span>
  );
}

function Evento({ e }: { e: EventoReprodutivo }) {
  return (
    <span className="rep-evento">
      <span className={`etiqueta rep-tipo rep-tipo-${e.tipo}`} title={e.tipoRotulo}>
        {rotuloTipo(e.tipo, e.tipoRotulo)}
      </span>
      {e.machoCodigo ? (
        <span className="texto-suave texto-pequeno">
          com <Link href={hrefAba(e.machoCodigo, "manejo")}>{e.machoCodigo}</Link>
        </span>
      ) : null}
    </span>
  );
}

function Resultado({ e }: { e: EventoReprodutivo }) {
  return (
    <span className="rep-resultado">
      {e.resultadoRotulo ? <span className={`etiqueta rep-res rep-res-${tomResultado(e.resultado)}`}>{e.resultadoRotulo}</span> : <span className="texto-suave">—</span>}
      {e.filhoteCodigo ? (
        <span className="texto-suave texto-pequeno">
          filhote <Link href={hrefAba(e.filhoteCodigo, "resumo")}>{e.filhoteCodigo}</Link>
        </span>
      ) : null}
    </span>
  );
}

function PartoPrevisto({ e, previstos, hoje }: { e: EventoReprodutivo; previstos: readonly Previsto[]; hoje: string }) {
  const p = prazoDoParto(e, previstos, hoje);
  if (!e.previsaoParto || !p) return <span className="texto-suave">—</span>;
  return (
    <span className={`rep-previsao rep-previsao-${p.tom}`}>
      <span className="valor-dado">{data(e.previsaoParto)}</span>
      <span className="rep-previsao-prazo">{p.texto}</span>
    </span>
  );
}

function Responsavel({ e }: { e: EventoReprodutivo }) {
  return (
    <span className="rep-responsavel">
      <span>{e.responsavel ?? <span className="texto-suave">—</span>}</span>
      {e.observacao ? <span className="texto-suave texto-pequeno rep-obs">{e.observacao}</span> : null}
    </span>
  );
}

function Acoes({ e, previstos, cartao }: { e: EventoReprodutivo; previstos: readonly Previsto[]; cartao: boolean }) {
  const andamento = emAndamento(e, previstos);
  return (
    <div className="acoes-linha rep-acoes">
      <Link
        href={hrefFemea(e.femeaCodigo)}
        className={cartao ? "botao botao-secundario botao-pequeno" : "botao-linha"}
        aria-label={`Ver a fêmea ${e.femeaCodigo} (reprodução na aba Manejo da ficha)`}
        title="Ver fêmea"
      >
        <Icone nome="olho" tamanho={18} />
        {cartao ? <span>Ver fêmea</span> : null}
      </Link>
      {andamento ? (
        <Link
          href={hrefNovoEvento(e.femeaCodigo, "parto")}
          className={cartao ? "botao botao-secundario botao-pequeno" : "botao-linha rep-botao-parto"}
          aria-label={`Registrar o parto da ${e.femeaCodigo}`}
          title="Registrar parto"
        >
          <IconeAgenda nome="reproducao" tamanho={18} />
          {cartao ? <span>Registrar parto</span> : null}
        </Link>
      ) : null}
      <MenuEvento acoes={acoesReproducao(e)} quem={`${rotuloTipo(e.tipo, e.tipoRotulo)} da ${e.femeaCodigo} em ${data(e.data)}`} />
    </div>
  );
}

// Manejo › Reprodução no visual novo (mesmo princípio de Agenda, Animais e Pesagens): cabeçalho
// com as abas do Manejo, 4 cards da API, os partos previstos, abas por espécie + tipo de evento
// e a lista numa tabela em cartão (cartões no celular) com paginação. searchParams é Promise no
// Next 16 (ler já deixa a página dinâmica). Só registro: a previsão de parto é a informada. Sem R$:
// o perfil Campo vê a mesma tela (lê e registra reprodução; a API confere).
export default async function Reproducao({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const salvo = avisoManejoSalvo(params.salvo);
  const filtros = lerFiltrosReproducao(params);
  const [lista, opcoes] = await Promise.all([buscarReproducao(), buscarOpcoesReproducao()]);
  const hoje = opcoes?.hoje ?? hojeLocal();

  return (
    <div className="dashboard visao animais-v3 rep-tela">
      <BotaoVoltar />
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      <header className="visao-cabecalho">
        <div>
          <h1>Manejo</h1>
          <p className="visao-subtitulo">Reprodução: cobertura, inseminação, diagnóstico de prenhez e parto</p>
        </div>
        <Link href={hrefNovoEvento()} className="botao botao-principal">
          <Icone nome="mais" tamanho={18} /> Registrar evento
        </Link>
      </header>

      <AbasManejo atual="/manejo/reproducao" />
      <VazioSimples tela="reproducao" />

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <Conteudo lista={lista} filtros={filtros} params={params} hoje={hoje} femeas={opcoes?.femeas ?? null} />
      )}

      <footer className="rodape-dados"><span className="so-demo">Dados fictícios · </span>só registro: a previsão de parto é a informada por quem registrou · pai e mãe ficam na genealogia da ficha</footer>
    </div>
  );
}

type PropsConteudo = {
  lista: NonNullable<Awaited<ReturnType<typeof buscarReproducao>>>;
  filtros: ReturnType<typeof lerFiltrosReproducao>;
  params: ParametrosUrl;
  hoje: string;
  femeas: NonNullable<Awaited<ReturnType<typeof buscarOpcoesReproducao>>>["femeas"] | null;
};

function Conteudo({ lista, filtros, params, hoje, femeas }: PropsConteudo) {
  const eventos = filtrarEventos(lista.eventos, filtros);
  const pagina = paginar(eventos, params.pagina);
  const especieDe = new Map(lista.eventos.map((e) => [e.id, e]));
  const previstos = lista.previstos.filter((p) => filtros.especie === null || especieDe.get(p.eventoId)?.especie === filtros.especie);

  return (
    <>
      <section className="grade-resumo rep-cards" aria-label={filtros.especie ? `Resumo da reprodução: ${rotuloEspecie(filtros.especie).toLowerCase()}s` : "Resumo da reprodução"}>
        {cardsReproducao({ lista, femeas, hoje, especie: filtros.especie }).map((c) => (
          <Card key={c.chave} c={c} />
        ))}
      </section>

      <Cartao titulo="Partos previstos" id="t-previstos" extra={<span className="rep-contador">{numero(previstos.length)} em andamento</span>}>
        {previstos.length === 0 ? (
          <p className="lista-vazia">Nenhuma prenhez em andamento{filtros.especie ? " nesta espécie" : ""}.</p>
        ) : (
          <ul className="rep-previstos">
            {previstos.map((p) => {
              const e = especieDe.get(p.eventoId);
              const dias = Math.max(0, diferencaDias(hoje, p.previsaoParto));
              return (
                <li key={p.eventoId} className="rep-previsto" data-proximo={dias <= JANELA_PARTOS_DIAS || undefined}>
                  <Femea codigo={p.femeaCodigo} brinco={e?.femeaBrinco ?? null} nome={e?.femeaNome ?? null} especie={e?.especie ?? ""} raca={e?.femeaRaca ?? null} tamanho={40} />
                  <span className="rep-previsto-quando">
                    <span>
                      parto previsto para <strong>{data(p.previsaoParto)}</strong>
                    </span>
                    <span className="rep-previsao-prazo">{textoEmDias(dias)}</span>
                  </span>
                  <Link href={hrefNovoEvento(p.femeaCodigo, "parto")} className="botao botao-secundario botao-pequeno" aria-label={`Registrar o parto da ${p.femeaCodigo}`}>
                    <IconeAgenda nome="reproducao" tamanho={16} />
                    Registrar parto
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Cartao>

      <div className="rep-barra">
        <nav className="abas-especie rep-abas" aria-label="Espécie">
          {abasReproducao(lista.eventos, filtros.tipo).map((a) => (
            <Link
              key={a.valor || "todas"}
              href={hrefReproducao({ ...filtros, especie: a.valor || null })}
              className="aba-especie"
              aria-current={(filtros.especie ?? "") === a.valor ? "page" : undefined}
              scroll={false}
            >
              {a.rotulo}
              <span className="aba-especie-num">({numero(a.n)})</span>
            </Link>
          ))}
        </nav>
        <FiltroTipoReproducao atuais={filtros} />
      </div>

      <section aria-labelledby="t-eventos" className="resultado-animais rep-resultado-lista">
        <h2 id="t-eventos" className="sr-only" aria-live="polite">
          Eventos reprodutivos: {numero(eventos.length)} de {numero(lista.resumo.eventos)} registrados
        </h2>
        {eventos.length === 0 ? (
          <p className="aviso" role="status">
            {lista.eventos.length === 0 ? "Nenhum evento registrado." : "Nenhum evento com esses filtros."}
          </p>
        ) : (
          <div className="cartao-tabela rep-cartao">
            <table className="tabela-animais tabela-animais-v3 rep-tabela">
              <caption className="sr-only">Eventos reprodutivos, do mais recente para o mais antigo</caption>
              <thead>
                <tr>
                  <th scope="col">Fêmea</th>
                  <th scope="col">Espécie</th>
                  <th scope="col">Evento</th>
                  <th scope="col">Data</th>
                  <th scope="col">Resultado</th>
                  <th scope="col">Parto previsto</th>
                  <th scope="col">Responsável</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {pagina.itens.map((e) => (
                  <tr key={e.id}>
                    <th scope="row">
                      <FemeaDoEvento e={e} tamanho={36} />
                    </th>
                    <td>{rotuloEspecie(e.especie)}</td>
                    <td>
                      <Evento e={e} />
                    </td>
                    <td>
                      <Dia iso={e.data} />
                    </td>
                    <td>
                      <Resultado e={e} />
                    </td>
                    <td>
                      <PartoPrevisto e={e} previstos={lista.previstos} hoje={hoje} />
                    </td>
                    <td>
                      <Responsavel e={e} />
                    </td>
                    <td>
                      <Acoes e={e} previstos={lista.previstos} cartao={false} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="cartoes-animais rep-cartoes">
              {pagina.itens.map((e) => (
                <li key={e.id} className="cartao-animal">
                  <div className="cartao-topo">
                    <FemeaDoEvento e={e} tamanho={44} />
                    <Evento e={e} />
                  </div>
                  <p className="cartao-meta">
                    <Dia iso={e.data} /> · {rotuloEspecie(e.especie)}
                  </p>
                  <dl className="cartao-numeros">
                    <div>
                      <dt>Resultado</dt>
                      <dd>
                        <Resultado e={e} />
                      </dd>
                    </div>
                    <div>
                      <dt>Parto previsto</dt>
                      <dd>
                        <PartoPrevisto e={e} previstos={lista.previstos} hoje={hoje} />
                      </dd>
                    </div>
                    <div>
                      <dt>Responsável</dt>
                      <dd>
                        <Responsavel e={e} />
                      </dd>
                    </div>
                  </dl>
                  <Acoes e={e} previstos={lista.previstos} cartao />
                </li>
              ))}
            </ul>

            <Paginacao p={pagina} base="/manejo/reproducao" params={params} sempreMostrando unidade={pagina.total === 1 ? "evento" : "eventos"} comTexto />
          </div>
        )}
      </section>
    </>
  );
}
