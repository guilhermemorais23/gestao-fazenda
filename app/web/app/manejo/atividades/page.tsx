import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { buscarAtividades, buscarSessao } from "../../../lib/api.ts";
import { data, numero } from "../../../lib/formato.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { avisoManejoSalvo } from "../../../lib/manejo.ts";
import {
  acoesDaAtividade,
  alvosDaAtividade,
  cardsAtividades,
  filtrarAtividades,
  hrefVerAtividade,
  iconeDaAtividade,
  lerFiltrosAtividades,
  opcoesDosFiltros,
  prazoDaAtividade,
  POR_PAGINA_ATIVIDADES,
  resumoAtividades,
  ROTULO_STATUS_ATIVIDADE,
  statusDaAtividade,
} from "../../../lib/listaAtividades.ts";
import type { CardAtividades } from "../../../lib/listaAtividades.ts";
import { paginar } from "../../../lib/paginacao.ts";
import { perfilDaSessao } from "../../../lib/listaAnimais.ts";
import type { Perfil, Tarefa } from "../../../lib/tipos.ts";
import BotaoAcao from "../../../components/BotaoAcao";
import BotaoVoltar from "../../../components/BotaoVoltar";
import FormPonto from "../../../components/equipe/FormPonto";
import Icone from "../../../components/Icone";
import Paginacao from "../../../components/Paginacao";
import AbasManejo from "../../../components/manejo/AbasManejo";
import FiltrosAtividades from "../../../components/manejo/FiltrosAtividades";
import IconeAgenda from "../../../components/manejo/agenda/IconeAgenda";
import MenuEvento from "../../../components/manejo/agenda/MenuEvento";
import Cartao from "../../../components/visao/Cartao";
import "./atividades.css";
import VazioSimples from "../../../components/VazioSimples";

export const metadata: Metadata = { title: "Atividades — Fazenda Horizonte" };

const ICONE_CARD: Record<CardAtividades["chave"], ReactNode> = {
  pendentes: <Icone nome="tarefa" tamanho={23} />,
  atrasadas: <Icone nome="alerta" tamanho={23} />,
  concluidas: <IconeAgenda nome="tarefa" tamanho={23} />,
  responsaveis: <Icone nome="rebanho" tamanho={23} />,
};

function Card({ card }: { card: CardAtividades }) {
  const conteudo = (
    <>
      <span className={`vg-card-icone tom-${card.tom}`}>{ICONE_CARD[card.chave]}</span>
      <span className="vg-card-textos">
        <span className="vg-card-titulo">{card.titulo}</span>
        <span className="vg-card-valor atv-card-valor">{numero(card.valor)}</span>
        <span className="atv-card-aux">{card.aux}</span>
      </span>
    </>
  );
  const classe = `vg-card atv-card atv-card-${card.tom}${card.ativo ? " atv-card-ativo" : ""}`;
  return card.href ? (
    <Link href={card.href} scroll={false} className={classe} aria-current={card.ativo ? "page" : undefined}>
      {conteudo}
    </Link>
  ) : (
    <div className={classe}>{conteudo}</div>
  );
}

function Acoes({ tarefa, perfil }: { tarefa: Tarefa; perfil: Perfil }) {
  const acoes = acoesDaAtividade(tarefa, perfil);
  return (
    <div className="acoes-linha atv-acoes">
      <Link href={hrefVerAtividade(tarefa)} className="botao-linha" aria-label={`Ver ${tarefa.titulo} na agenda`} title="Ver na agenda">
        <Icone nome="olho" tamanho={18} />
      </Link>
      <BotaoAcao
        url={`/api/atividades/${tarefa.id}`}
        corpo={{ status: tarefa.status === "concluida" ? "pendente" : "concluida" }}
        rotulo={tarefa.status === "concluida" ? "Reabrir" : "Concluir"}
        rotuloAria={`${tarefa.status === "concluida" ? "Reabrir" : "Concluir"}: ${tarefa.titulo}`}
        principal={tarefa.status === "pendente"}
      />
      {acoes.length ? <MenuEvento acoes={acoes} quem={tarefa.titulo} /> : null}
    </div>
  );
}

function Alvos({ tarefa }: { tarefa: Tarefa }) {
  const alvos = alvosDaAtividade(tarefa);
  return alvos.length ? (
    <span className="atv-alvos">
      {alvos.map((a) => (
        <span key={`${a.rotulo}-${a.nome}`} className="atv-alvo">
          <span>{a.rotulo}</span> {a.nome}
        </span>
      ))}
    </span>
  ) : (
    <span className="texto-suave">Sem alvo</span>
  );
}

function Item({ tarefa, hoje, perfil, cartao = false }: { tarefa: Tarefa; hoje: string; perfil: Perfil; cartao?: boolean }) {
  const estado = statusDaAtividade(tarefa);
  const prazo = prazoDaAtividade(tarefa, hoje);
  const conteudo = (
    <>
      <span className={`atv-icone atv-icone-${estado}`}>
        <IconeAgenda nome={iconeDaAtividade(tarefa.tipo)} tamanho={20} />
      </span>
      <span className="atv-titulo-bloco">
        <span className="atv-titulo">{tarefa.titulo}</span>
        <span className="atv-tipo">{tarefa.tipoRotulo}</span>
      </span>
      <span className={`etiqueta atv-status atv-status-${estado}`}>{ROTULO_STATUS_ATIVIDADE[estado]}</span>
    </>
  );

  if (cartao) {
    return (
      <li className="atv-cartao" data-concluida={estado === "concluida" || undefined}>
        <div className="atv-cartao-cabecalho">{conteudo}</div>
        <div className={`atv-prazo${prazo.atrasada ? " atv-prazo-atrasado" : ""}`}>
          <IconeAgenda nome="relogio" tamanho={15} />
          <time dateTime={tarefa.data}>{tarefa.hora ? `${data(tarefa.data)} · ${tarefa.hora}` : data(tarefa.data)}</time>
          <span>{prazo.apoio}</span>
        </div>
        <div className="atv-cartao-detalhes">
          <div><span>Responsável</span><strong>{tarefa.responsavelNome ?? "Sem responsável"}</strong></div>
          <div><span>Alvo</span><Alvos tarefa={tarefa} /></div>
        </div>
        {tarefa.descricao ? <p className="atv-descricao">{tarefa.descricao}</p> : null}
        <Acoes tarefa={tarefa} perfil={perfil} />
      </li>
    );
  }

  return (
    <tr data-concluida={estado === "concluida" || undefined}>
      <td>
        <span className={`atv-prazo${prazo.atrasada ? " atv-prazo-atrasado" : ""}`}>
          <time dateTime={tarefa.data}>{tarefa.hora ? `${data(tarefa.data)} · ${tarefa.hora}` : data(tarefa.data)}</time>
          <span>{prazo.apoio}</span>
        </span>
      </td>
      <th scope="row"><span className="atv-celula-atividade">{conteudo}</span>{tarefa.descricao ? <span className="atv-descricao atv-descricao-tabela">{tarefa.descricao}</span> : null}</th>
      <td>{tarefa.responsavelNome ?? <span className="texto-suave">Sem responsável</span>}</td>
      <td><Alvos tarefa={tarefa} /></td>
      <td><Acoes tarefa={tarefa} perfil={perfil} /></td>
    </tr>
  );
}

export default async function Atividades({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const filtros = lerFiltrosAtividades(params);
  const salvo = avisoManejoSalvo(params.salvo);
  const [lista, sessao] = await Promise.all([buscarAtividades(null), buscarSessao()]);
  const perfil = perfilDaSessao(sessao);

  return (
    <div className="dashboard visao animais-v3 atv-tela">
      <BotaoVoltar />
      {salvo ? <p className="aviso aviso-sucesso" role="status">{salvo}</p> : null}
      <header className="visao-cabecalho">
        <div><h1>Manejo</h1><p className="visao-subtitulo">Atividades: tarefas da equipe, prazos e responsáveis</p></div>
        <Link href="/manejo/atividades/nova" className="botao botao-principal"><Icone nome="mais" tamanho={18} />Nova atividade</Link>
      </header>
      <AbasManejo atual="/manejo/atividades" />
      <VazioSimples tela="atividades" />
      {lista === null ? <p className="aviso aviso-erro" role="alert">Não foi possível carregar os dados da demo. A API está ligada?</p> : (
        <>
          {sessao?.usuario.funcionarioId ? (
            <Cartao titulo="Meu ponto" id="atv-meu-ponto" className="atv-ponto">
              <p className="atv-ponto-intro">{sessao.usuario.nome}: registre a entrada ao chegar e a saída ao terminar o dia.</p>
              <FormPonto url="/api/ponto/meu" funcionarioId={null} hoje={lista.hoje} titulo="Registrar meu ponto" />
            </Cartao>
          ) : null}
          <Conteudo atividades={lista.atividades} hoje={lista.hoje} perfil={perfil} filtros={filtros} params={params} />
        </>
      )}
      <footer className="rodape-dados"><span className="so-demo">Dados fictícios · </span>tarefas da equipe; concluir uma atividade atrasada também resolve o alerta</footer>
    </div>
  );
}

function Conteudo({ atividades, hoje, perfil, filtros, params }: { atividades: Tarefa[]; hoje: string; perfil: Perfil; filtros: ReturnType<typeof lerFiltrosAtividades>; params: ParametrosUrl }) {
  const semStatus = filtrarAtividades(atividades, filtros, hoje, false);
  const lista = filtrarAtividades(atividades, filtros, hoje);
  const resumo = resumoAtividades(semStatus, hoje);
  const cards = cardsAtividades(resumo, filtros);
  const opcoes = opcoesDosFiltros(atividades);
  const pagina = paginar(lista, params.pagina, POR_PAGINA_ATIVIDADES);

  return (
    <>
      <section className="grade-resumo atv-cards" aria-label="Resumo das atividades">
        {cards.map((card) => <Card key={card.chave} card={card} />)}
      </section>
      <FiltrosAtividades atuais={filtros} opcoes={opcoes} desligado={false} />
      <Cartao titulo="Lista de atividades" id="atv-lista" className="atv-lista" extra={<span className="atv-contador">{numero(lista.length)} {lista.length === 1 ? "atividade" : "atividades"}</span>}>
        {lista.length === 0 ? <p className="lista-vazia">{atividades.length ? "Nenhuma atividade corresponde a esses filtros." : "Nenhuma atividade registrada."}</p> : (
          <div className="atv-tabela-wrap">
            <table className="tabela-animais tabela-animais-v3 atv-tabela">
              <caption className="sr-only">Atividades com prazo mais próximo primeiro</caption>
              <thead><tr><th scope="col">Prazo</th><th scope="col">Atividade</th><th scope="col">Responsável</th><th scope="col">Alvo</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead>
              <tbody>{pagina.itens.map((t) => <Item key={t.id} tarefa={t} hoje={hoje} perfil={perfil} />)}</tbody>
            </table>
            <ul className="atv-cartoes">{pagina.itens.map((t) => <Item key={t.id} tarefa={t} hoje={hoje} perfil={perfil} cartao />)}</ul>
            <Paginacao p={pagina} base="/manejo/atividades" params={params} unidade={pagina.total === 1 ? "atividade" : "atividades"} comTexto />
          </div>
        )}
      </Cartao>
    </>
  );
}
