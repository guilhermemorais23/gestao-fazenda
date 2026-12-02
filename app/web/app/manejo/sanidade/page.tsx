import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { buscarManejos, buscarOpcoesManejo, buscarSessao } from "../../../lib/api.ts";
import { data, moeda, numero } from "../../../lib/formato.ts";
import { avisoManejoSalvo, hrefNovoManejo } from "../../../lib/manejo.ts";
import { paginar } from "../../../lib/paginacao.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { perfilDaSessao } from "../../../lib/listaAnimais.ts";
import { acoesDoManejo, abasTipo, cardsSanidade, dosesMarcadas, filtrarManejos, hrefSanidade, iconeDoTipo, lerFiltrosSanidade, nomeManejo, noPeriodo, notaDose, POR_PAGINA_SANIDADE, situacaoDose, textoDose, tomDoTipo } from "../../../lib/listaSanidade.ts";
import type { CardSanidade, FiltrosSanidade } from "../../../lib/listaSanidade.ts";
import type { Manejo } from "../../../lib/tipos.ts";
import BotaoVoltar from "../../../components/BotaoVoltar";
import Icone from "../../../components/Icone";
import Paginacao from "../../../components/Paginacao";
import AvatarAnimal from "../../../components/animais/AvatarAnimal";
import AbasManejo from "../../../components/manejo/AbasManejo";
import FiltrosSanidadeForm from "../../../components/manejo/sanidade/FiltrosSanidade";
import IconeSanidade from "../../../components/manejo/sanidade/IconeSanidade";
import MenuEvento from "../../../components/manejo/agenda/MenuEvento";
import Cartao from "../../../components/visao/Cartao";
import "./sanidade.css";
import VazioSimples from "../../../components/VazioSimples";

export const metadata: Metadata = { title: "Sanidade — Fazenda Horizonte" };

const ICONES: Record<CardSanidade["chave"], ReactNode> = {
  aplicacoes: <IconeSanidade nome="vacina" tamanho={23} />,
  proximas: <Icone nome="calendario" tamanho={23} />,
  atrasadas: <Icone nome="alerta" tamanho={23} />,
  custo: <Icone nome="dinheiro" tamanho={23} />,
  alvos: <Icone nome="rebanho" tamanho={23} />,
};

function Card({ c, ativo }: { c: CardSanidade; ativo: boolean }) {
  const conteudo = (
    <>
      <span className={`vg-card-icone tom-${c.tom}`}>{ICONES[c.chave]}</span>
      <span className="vg-card-textos">
        <span className="vg-card-titulo">{c.titulo}</span>
        <span className="vg-card-valor san-card-valor">{c.valor}</span>
        <span className="san-card-aux">{c.aux}</span>
      </span>
    </>
  );
  const classe = `vg-card san-card san-card-${c.tom}${ativo ? " san-card-ativo" : ""}`;
  return c.href ? <Link href={c.href} scroll={false} className={classe} aria-current={ativo ? "page" : undefined}>{conteudo}</Link> : <div className={classe}>{conteudo}</div>;
}
function Animal({ m, compacto = false }: { m: Manejo; compacto?: boolean }) {
  if (!m.animalCodigo) return <span className="san-alvo-lote"><Icone nome="lote" tamanho={18} />{m.alvo}</span>;
  const especie = m.animalEspecie;
  return (
    <span className="animal-celula san-animal">
      {especie ? <AvatarAnimal especie={especie} raca={m.animalRaca ?? null} codigo={m.animalCodigo} tamanho={compacto ? 40 : 36} /> : null}
      <span className="animal-textos">
        <Link href={`/animais/${encodeURIComponent(m.animalCodigo)}?aba=manejo`} className="codigo-animal">{m.animalCodigo}</Link>
        <span className="texto-suave texto-pequeno animal-sub">{m.alvo}</span>
      </span>
    </span>
  );
}

function Proxima({ m, hoje }: { m: Manejo; hoje: string }) {
  if (!m.proximaData) return <span className="texto-suave">—</span>;
  const situacao = situacaoDose(m, hoje);
  return <span className={`san-proxima san-proxima-${situacao}`}><time dateTime={m.proximaData}>{data(m.proximaData)}</time><span>{notaDose(m, hoje)}</span></span>;
}

function Linha({ m, hoje, admin, cartao = false }: { m: Manejo; hoje: string; admin: boolean; cartao?: boolean }) {
  const conteudo = (
    <>
      <span className={`san-tipo-icone san-tipo-${tomDoTipo(m.tipo)}`}><IconeSanidade nome={iconeDoTipo(m.tipo)} tamanho={20} /></span>
      <span className="san-linha-principal">
        <Link href={`/manejo/sanidade/${m.id}`} className="san-nome">{nomeManejo(m)}</Link>
        <span className="san-meta">{m.responsavel ? `Responsável: ${m.responsavel}` : "Sem responsável"}{m.veterinario ? ` · Vet.: ${m.veterinario}` : ""}</span>
      </span>
    </>
  );
  return cartao ? (
    <li className="san-cartao-linha" data-anulado={m.anulado || undefined}>
      <div className="san-cartao-topo">{conteudo}<MenuEvento acoes={acoesDoManejo(m, hoje)} quem={nomeManejo(m)} /></div>
      <div className="san-cartao-alvo"><Animal m={m} compacto /></div>
      <dl className="san-cartao-dados">
        <div><dt>Data</dt><dd><time dateTime={m.data}>{data(m.data)}</time></dd></div>
        <div><dt>Dose</dt><dd>{textoDose(m)}</dd></div>
        <div><dt>Próxima dose</dt><dd><Proxima m={m} hoje={hoje} /></dd></div>
        {admin ? <div><dt>Custo atribuído</dt><dd>{moeda(m.custoCentavos)}</dd></div> : null}
      </dl>
      {m.anulado ? <p className="san-anulacao">Anulado · {m.anuladoMotivo}</p> : null}
    </li>
  ) : (
    <tr data-anulado={m.anulado || undefined}>
      <td><span className="san-data"><time dateTime={m.data}>{data(m.data)}</time>{m.anulado ? <span className="etiqueta etiqueta-lanc-cancelado">Anulado</span> : null}</span></td>
      <td><span className="san-tipo-celula">{conteudo}</span></td>
      <td><Animal m={m} /></td>
      <td>{textoDose(m)}</td>
      <td><Proxima m={m} hoje={hoje} /></td>
      {admin ? <td className="col-num">{moeda(m.custoCentavos)}</td> : null}
      <td><MenuEvento acoes={acoesDoManejo(m, hoje)} quem={nomeManejo(m)} /></td>
    </tr>
  );
}

// A API mantém a lista ordenada do mais novo para o mais antigo. O período e a busca são filtros
// locais; os cards não mudam por causa da busca ou da situação selecionada.
export default async function Sanidade({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const salvo = avisoManejoSalvo(params.salvo);
  const [opcoes, lista, sessao] = await Promise.all([buscarOpcoesManejo(), buscarManejos(null), buscarSessao()]);
  const tipos = opcoes?.tipos ?? [];
  const filtros = lerFiltrosSanidade(params, tipos.map((x) => x.valor));
  const hoje = opcoes?.hoje ?? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const admin = perfilDaSessao(sessao) === "administrador";

  return (
    <div className="dashboard visao animais-v3 san-tela">
      <BotaoVoltar />
      {salvo ? <p className="aviso aviso-sucesso" role="status">{salvo}</p> : null}
      <header className="visao-cabecalho">
        <div><h1>Manejo</h1><p className="visao-subtitulo">Sanidade: vacinas, tratamentos, exames e ocorrências</p></div>
        <Link href={hrefNovoManejo()} className="botao botao-principal"><Icone nome="mais" tamanho={18} />Registrar manejo</Link>
      </header>
      <AbasManejo atual="/manejo/sanidade" />
      <VazioSimples tela="sanidade" />
      {lista === null ? <p className="aviso aviso-erro" role="alert">Não foi possível carregar os dados da demo. A API está ligada?</p> : (
        <Conteudo manejos={lista.manejos} tipos={tipos} filtros={filtros} params={params} hoje={hoje} admin={admin} />
      )}
      <footer className="rodape-dados"><span className="so-demo">Dados fictícios · </span>o sistema registra; não prescreve protocolos nem doses</footer>
    </div>
  );
}

function Conteudo({ manejos, tipos, filtros, params, hoje, admin }: { manejos: Manejo[]; tipos: { valor: string; rotulo: string }[]; filtros: FiltrosSanidade; params: ParametrosUrl; hoje: string; admin: boolean }) {
  const periodo = noPeriodo(manejos, filtros.periodo, hoje);
  const abas = abasTipo(periodo, tipos, filtros.tipo);
  const cards = cardsSanidade(manejos, filtros, hoje, admin);
  const lista = filtrarManejos(manejos, filtros, hoje);
  const pagina = paginar(lista, params.pagina, POR_PAGINA_SANIDADE);
  const doses = dosesMarcadas(manejos, filtros.tipo, hoje);
  return (
    <>
      <section className="grade-resumo san-cards" aria-label="Resumo da sanidade">{cards.map((c) => <Card key={c.chave} c={c} ativo={(c.chave === "proximas" && filtros.situacao === "a-vencer") || (c.chave === "atrasadas" && filtros.situacao === "atrasados")} />)}</section>
      {doses.length ? <Cartao titulo="Próximas doses" id="san-proximas-titulo" className="san-doses" extra={<span className="san-pilula">{doses.length} marcadas</span>}><ul>{doses.map((m) => <li key={m.id}><span className={`san-mini-icone san-tipo-${tomDoTipo(m.tipo)}`}><IconeSanidade nome={iconeDoTipo(m.tipo)} tamanho={18} /></span><span className="san-dose-texto"><Link href={`/manejo/sanidade/${m.id}`}>{nomeManejo(m)}</Link><span>{m.alvo}</span></span><Proxima m={m} hoje={hoje} /></li>)}</ul></Cartao> : null}
      <div className="san-barra"><nav className="san-abas" aria-label="Tipo de manejo">{abas.map((a) => { const href = hrefSanidade({ ...filtros, tipo: a.valor, q: "" }); return <Link key={a.valor || "todos"} href={href} scroll={false} className="san-aba" aria-current={a.valor === filtros.tipo ? "page" : undefined}>{a.rotulo}<span>({numero(a.n)})</span></Link>; })}</nav><FiltrosSanidadeForm atuais={filtros} desligado={false} /></div>
      <Cartao titulo="Histórico de manejos" id="san-lista-titulo" className="san-lista" extra={<span className="san-pilula">{numero(lista.length)} registros</span>}>
        {lista.length === 0 ? <p className="lista-vazia">{manejos.length ? "Nenhum manejo corresponde a esses filtros." : "Nenhum manejo registrado."}</p> : (
          <div className="san-tabela-rolavel"><table className="tabela-animais tabela-animais-v3 san-tabela"><caption className="sr-only">Manejos sanitários do mais recente para o mais antigo</caption><thead><tr><th>Data</th><th>Manejo</th><th>Animal ou lote</th><th>Dose</th><th>Próxima dose</th>{admin ? <th className="col-num">Custo</th> : null}<th><span className="sr-only">Ações</span></th></tr></thead><tbody>{pagina.itens.map((m) => <Linha key={m.id} m={m} hoje={hoje} admin={admin} />)}</tbody></table><ul className="san-cartoes">{pagina.itens.map((m) => <Linha key={m.id} m={m} hoje={hoje} admin={admin} cartao />)}</ul><Paginacao p={pagina} base="/manejo/sanidade" params={params} unidade={pagina.total === 1 ? "manejo" : "manejos"} comTexto /></div>
        )}
      </Cartao>
    </>
  );
}
