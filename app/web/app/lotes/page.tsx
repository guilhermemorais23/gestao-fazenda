import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { buscarInicio, buscarLotes, buscarSessao } from "../../lib/api.ts";
import { mostrarBoasVindas, temFiltroNaUrl } from "../../lib/boasVindas.ts";
import BoasVindas from "../../components/BoasVindas";
import { ROTULO_ESPECIE, contagemAnimais, textoGmd } from "../../lib/animais.ts";
import { kg, moeda, numero } from "../../lib/formato.ts";
import { ROTULO_OBJETIVO, hrefLote, pesoMedioTexto, rotuloObjetivo } from "../../lib/lotes.ts";
import { POR_PAGINA_LOTES, abasLotes, acoesDoLote, filtrarLotes, hrefLotes, lerFiltrosLotes, resumoLotes, tomObjetivo } from "../../lib/listaLotes.ts";
import { perfilDaSessao } from "../../lib/listaAnimais.ts";
import type { Perfil } from "../../lib/listaAnimais.ts";
import { paginar } from "../../lib/paginacao.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import type { LoteDaListaCompleta } from "../../lib/tipos.ts";
import BotaoVoltar from "../../components/BotaoVoltar";
import Icone from "../../components/Icone";
import Paginacao from "../../components/Paginacao";
import MenuAcoesLote from "../../components/lotes/MenuAcoesLote";
import IconeFicha from "../../components/animais/ficha/IconeFicha";
import { EtiquetaLote } from "../../components/lotes/EtiquetaLote";
import FiltrosLotes from "../../components/lotes/FiltrosLotes";
import "./lotes.css";

export const metadata: Metadata = { title: "Lotes — Fazenda Horizonte" };

const OBJETIVOS = Object.entries(ROTULO_OBJETIVO).map(([valor, rotulo]) => ({ valor, rotulo }));

function Card({ tom, icone, titulo, valor, sub }: { tom: string; icone: ReactNode; titulo: string; valor: string | null; sub: string }) {
  return (
    <div className="vg-card lot-card">
      <span className={`vg-card-icone tom-${tom}`}>{icone}</span>
      <span className="vg-card-textos">
        <span className="vg-card-titulo">{titulo}</span>
        <span className="vg-card-valor">{valor ?? "—"}</span>
        <span className="lot-card-sub">{sub}</span>
      </span>
    </div>
  );
}

function Objetivo({ l }: { l: LoteDaListaCompleta }) {
  return <span className={`etiqueta etiqueta-cat cat-${tomObjetivo(l.objetivo)}`}>{rotuloObjetivo(l.objetivo)}</span>;
}

function Gmd({ l }: { l: LoteDaListaCompleta }) {
  if (l.gmdMedioKgDia === null) return <span className="texto-suave">—</span>;
  const g = textoGmd(l.gmdMedioKgDia);
  return (
    <span className="valor-dado gmd" data-sinal={g.sinal ?? undefined}>
      {g.texto.replace(" kg/dia", "")}
    </span>
  );
}

function Nome({ l }: { l: LoteDaListaCompleta }) {
  return (
    <span className="lot-nome">
      <span className="lot-nome-icone" aria-hidden="true">
        <Icone nome={l.especie} tamanho={20} />
      </span>
      <span className="lot-nome-textos">
        <Link href={hrefLote(l.id)} className="lot-nome-link">
          {l.nome}
        </Link>
        <span className="lot-nome-sub">{l.responsavel ? `Resp.: ${l.responsavel}` : "Sem responsável"}</span>
      </span>
    </span>
  );
}

function Acoes({ l, perfil }: { l: LoteDaListaCompleta; perfil: Perfil }) {
  return (
    <div className="acoes-linha">
      <Link href={hrefLote(l.id)} className="botao-linha" aria-label={`Ver ficha do lote ${l.nome}`} title="Ver ficha">
        <Icone nome="olho" tamanho={18} />
      </Link>
      {perfil === "administrador" ? (
        <Link href={`${hrefLote(l.id)}/editar`} className="botao-linha so-admin" aria-label={`Editar lote ${l.nome}`} title="Editar">
          <Icone nome="lapis" tamanho={18} />
        </Link>
      ) : null}
      <MenuAcoesLote acoes={acoesDoLote(l, perfil)} quem={`lote ${l.nome}`} />
    </div>
  );
}

// Lista de lotes (servidor, sem cache) no visual novo: cards, abas por espécie, busca e filtros
// numa linha, tabela num cartão com ⋯ e paginação numerada; cartões no celular. Filtros e página
// vêm da URL (searchParams é Promise no Next 16). O Campo não vê custo (a API manda null e a tela
// nem desenha a coluna) nem Novo/Editar. Nome, local e responsável vêm do usuário: sempre texto.
export default async function Lotes({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const params = await searchParams;
  const [lista, sessao, inicio] = await Promise.all([buscarLotes(), buscarSessao(), buscarInicio()]);
  // Parte 11: nenhum lote na fazenda do cliente = boas-vindas.
  if (inicio && mostrarBoasVindas("lotes", inicio, temFiltroNaUrl(params))) return <BoasVindas tela="lotes" contagens={inicio.contagens} />;
  const perfil = perfilDaSessao(sessao);
  const admin = perfil === "administrador";
  const todos = lista?.itens ?? [];
  const filtros = lerFiltrosLotes(params, Object.keys(ROTULO_OBJETIVO));
  const filtrados = filtrarLotes(todos, filtros);
  const abas = abasLotes(todos, filtros);
  const resumo = resumoLotes(todos);
  const pagina = paginar(filtrados, params.pagina, POR_PAGINA_LOTES);

  return (
    <div className="pagina animais-v3 lot-lista">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-animais">
            <span className="kpi-icone" aria-hidden="true">
              <Icone nome="lote" tamanho={26} />
            </span>
            <div>
              <h1>Lotes</h1>
              <p className="cabecalho-subtitulo">Grupos de animais por objetivo, local e responsável</p>
            </div>
          </div>
          {admin ? (
            <div className="acoes-cabecalho">
              <Link href="/lotes/novo" className="botao botao-principal so-admin">
                <Icone nome="mais" tamanho={18} />
                Novo lote
              </Link>
            </div>
          ) : null}
        </div>
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-resumo" aria-label="Resumo dos lotes">
            <Card tom="verde" icone={<Icone nome="lote" tamanho={24} />} titulo="Lotes ativos" valor={numero(resumo.ativos)} sub={`de ${lista.total === 1 ? "1 lote" : `${lista.total} lotes`} cadastrados`} />
            <Card tom="azul" icone={<Icone nome="rebanho" tamanho={24} />} titulo="Animais em lotes" valor={numero(resumo.animais)} sub="Ativos nos lotes ativos" />
            <Card
              tom="laranja"
              icone={<IconeFicha nome="balanca" tamanho={24} />}
              titulo="Peso médio"
              valor={resumo.pesoMedioKg === null ? null : kg(resumo.pesoMedioKg)}
              sub={resumo.pesados ? `Última pesagem de ${contagemAnimais(resumo.pesados).toLowerCase()}` : "Sem pesagem"}
            />
            <Card
              tom="amarelo"
              icone={<IconeFicha nome="tendencia" tamanho={24} />}
              titulo="GMD médio"
              valor={resumo.gmdMedioKgDia === null ? null : textoGmd(resumo.gmdMedioKgDia).texto}
              sub={resumo.comGmd ? `De ${contagemAnimais(resumo.comGmd).toLowerCase()} com duas pesagens` : "Precisa de duas pesagens"}
            />
          </section>

          <nav className="abas-especie lot-abas" aria-label="Espécie dos lotes">
            {abas.map((a) => (
              <Link
                key={a.valor || "todos"}
                href={hrefLotes({ ...filtros, esp: a.valor || null })}
                className="aba-especie"
                aria-current={(filtros.esp ?? "") === a.valor ? "page" : undefined}
                scroll={false}
              >
                {a.rotulo}
                <span className="aba-especie-num">({a.n})</span>
              </Link>
            ))}
          </nav>

          <FiltrosLotes atuais={filtros} objetivos={OBJETIVOS} />

          <section aria-labelledby="titulo-lotes" className="resultado-animais">
            <h2 id="titulo-lotes" className="sr-only" aria-live="polite">
              {filtrados.length === 1 ? "1 lote" : `${filtrados.length} lotes`}
            </h2>
            {todos.length === 0 ? (
              <p className="aviso" role="status">
                Nenhum lote cadastrado.
              </p>
            ) : filtrados.length === 0 ? (
              <p className="aviso" role="status">
                Nenhum lote com esses filtros.{" "}
                <Link href="/lotes" className="link-acao" scroll={false}>
                  Limpar filtros
                </Link>
              </p>
            ) : (
              <div className="lista-animais">
                <div className={admin ? "cartao-tabela lot-com-custo" : "cartao-tabela"}>
                  <table className="tabela-animais tabela-animais-v3 lot-tabela">
                    <caption className="sr-only">Lotes da fazenda</caption>
                    <thead>
                      <tr>
                        <th scope="col">Lote</th>
                        <th scope="col">Espécie</th>
                        <th scope="col">Objetivo</th>
                        <th scope="col">Local</th>
                        <th scope="col" className="col-numero">
                          Animais
                        </th>
                        <th scope="col" className="col-numero">
                          Peso médio
                        </th>
                        <th scope="col" className="col-numero">
                          GMD (kg/dia)
                        </th>
                        {admin ? (
                          <th scope="col" className="col-numero">
                            Custo acumulado
                          </th>
                        ) : null}
                        <th scope="col" className="col-centro">
                          Status
                        </th>
                        <th scope="col" className="col-centro">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagina.itens.map((l) => (
                        <tr key={l.id}>
                          <th scope="row">
                            <Nome l={l} />
                          </th>
                          <td>{ROTULO_ESPECIE[l.especie]}</td>
                          <td>
                            <Objetivo l={l} />
                          </td>
                          <td className="col-nome">{l.localNome ?? <span className="texto-suave">—</span>}</td>
                          <td className="col-numero valor-dado">{numero(l.animais)}</td>
                          <td className="col-numero valor-dado">{pesoMedioTexto(l.pesoMedioKg, l.animaisPesados)}</td>
                          <td className="col-numero">
                            <Gmd l={l} />
                          </td>
                          {admin ? <td className="col-numero valor-dado">{moeda(l.custoTotalCentavos)}</td> : null}
                          <td className="col-centro">
                            <EtiquetaLote status={l.status} />
                          </td>
                          <td>
                            <Acoes l={l} perfil={perfil} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <ul className="cartoes-animais lot-cartoes">
                    {pagina.itens.map((l) => (
                      <li key={l.id} className="cartao-animal">
                        <div className="cartao-topo">
                          <Nome l={l} />
                          <MenuAcoesLote acoes={acoesDoLote(l, perfil)} quem={`lote ${l.nome}`} />
                        </div>
                        <div className="cartao-etiquetas">
                          <span className="etiqueta lot-especie">{ROTULO_ESPECIE[l.especie]}</span>
                          <Objetivo l={l} />
                          <EtiquetaLote status={l.status} />
                        </div>
                        <p className="cartao-meta">{l.localNome ?? "Sem local"}</p>
                        <dl className="cartao-numeros">
                          <div>
                            <dt>Animais</dt>
                            <dd>{numero(l.animais)}</dd>
                          </div>
                          <div>
                            <dt>Peso médio</dt>
                            <dd>{pesoMedioTexto(l.pesoMedioKg, l.animaisPesados)}</dd>
                          </div>
                          <div>
                            <dt>GMD (kg/dia)</dt>
                            <dd>
                              <Gmd l={l} />
                            </dd>
                          </div>
                          {admin ? (
                            <div>
                              <dt>Custo acumulado</dt>
                              <dd>{moeda(l.custoTotalCentavos)}</dd>
                            </div>
                          ) : null}
                        </dl>
                      </li>
                    ))}
                  </ul>

                  <Paginacao p={pagina} base="/lotes" params={params} sempreMostrando unidade={pagina.total === 1 ? "lote" : "lotes"} comTexto />
                </div>
              </div>
            )}
          </section>

          <p className="texto-suave lot-nota">
            O lote nunca é apagado: vazio, pode ser encerrado. Peso médio = última pesagem de cada animal ativo; GMD = média do último GMD dos animais com duas
            pesagens.{admin ? " Custo acumulado = aquisição + alimentação + sanidade + outros custos do lote (estimado)." : ""}
          </p>
        </>
      )}
    </div>
  );
}
