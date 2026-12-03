import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { connection } from "next/server";
import { buscarEquipe } from "../../lib/api.ts";
import { data, numero } from "../../lib/formato.ts";
import { horas, hrefFuncionario } from "../../lib/manejo.ts";
import { iniciais } from "../../lib/menu.ts";
import {
  LIMITE_BUSCA_EQUIPE,
  POR_PAGINA_EQUIPE,
  abasEquipe,
  filtrarEquipe,
  hrefEquipe,
  lerFiltrosEquipe,
  resumoEquipe,
  textoPendencias,
  textoPontoHoje,
} from "../../lib/listaEquipe.ts";
import { paginar } from "../../lib/paginacao.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import type { FuncionarioDaLista } from "../../lib/tipos.ts";
import Icone from "../../components/Icone";
import Paginacao from "../../components/Paginacao";
import VazioSimples from "../../components/VazioSimples";
import CabecalhoTela from "../../components/visual/CabecalhoTela";
import CardIndicador from "../../components/visual/CardIndicador";
import "./equipe.css";

export const metadata: Metadata = { title: "Equipe — Fazenda Horizonte" };

function Status({ f }: { f: FuncionarioDaLista }) {
  return <span className={`etiqueta ${f.status === "ativo" ? "etiqueta-lanc-pago" : "etiqueta-neutra"}`}>{f.status === "ativo" ? "Ativo" : "Inativo"}</span>;
}

function Nome({ f }: { f: FuncionarioDaLista }) {
  return (
    <span className="eqp-nome">
      <span className="eqp-avatar" aria-hidden="true">
        {iniciais(f.nome)}
      </span>
      <span className="eqp-nome-textos">
        <Link href={hrefFuncionario(f.id)} className="eqp-nome-link">
          {f.nome}
        </Link>
        <span className="eqp-nome-sub">{f.funcao}</span>
      </span>
    </span>
  );
}

function Acoes({ f }: { f: FuncionarioDaLista }) {
  return (
    <div className="acoes-linha">
      <Link href={hrefFuncionario(f.id)} className="botao-linha" aria-label={`Ver ficha de ${f.nome}`} title="Ver ficha">
        <Icone nome="olho" tamanho={18} />
      </Link>
      {f.status === "ativo" ? (
        <Link href={`${hrefFuncionario(f.id)}#ponto`} className="botao-linha" aria-label={`Registrar ponto de ${f.nome}`} title="Registrar ponto">
          <Icone nome="calendario" tamanho={18} />
        </Link>
      ) : null}
      <Link href={`${hrefFuncionario(f.id)}/editar`} className="botao-linha" aria-label={`Editar ${f.nome}`} title="Editar">
        <Icone nome="lapis" tamanho={18} />
      </Link>
    </div>
  );
}

const semana = (f: FuncionarioDaLista) => `${horas(f.minutosSemana)} em ${f.diasSemana} ${f.diasSemana === 1 ? "dia" : "dias"}`;

// Equipe (Parte 8, spec 16; visual novo na Parte 12): funcionários, função, perfil de acesso, ponto
// da semana e atividades pendentes de cada um. Só o Administrador abre esta tela. Abas (?status=),
// busca (?q=) e página (?pagina=) vêm da URL e filtram só na tela, sobre a lista da API (D2).
export default async function Equipe({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const params = await searchParams;
  const e = await buscarEquipe();
  const todos = e?.funcionarios ?? [];
  const filtros = lerFiltrosEquipe(params);
  const filtrados = filtrarEquipe(todos, filtros);
  const abas = abasEquipe(todos, filtros);
  const resumo = resumoEquipe(todos);
  const pagina = paginar(filtrados, params.pagina, POR_PAGINA_EQUIPE);

  return (
    <div className="pagina animais-v3 eqp-lista">
      <CabecalhoTela
        titulo="Equipe"
        subtitulo="Funcionários, ponto simplificado e atividades. Quem sai fica inativo, nunca é apagado."
        acoes={
          <Link href="/equipe/novo" className="botao botao-principal">
            <Icone nome="mais" tamanho={18} />
            Cadastrar funcionário
          </Link>
        }
      />
      <VazioSimples tela="equipe" />
      {e === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-resumo eqp-resumo" aria-label="Resumo da equipe">
            <CardIndicador icone="rebanho" tom="verde" titulo="Funcionários ativos" valor={numero(resumo.ativos)} sub={todos.length === 1 ? "de 1 cadastrado" : `de ${numero(todos.length)} cadastrados`} />
            <CardIndicador icone="tarefa" tom="azul" titulo="No trabalho hoje" valor={numero(resumo.noTrabalho)} sub="com entrada e sem saída" />
            <CardIndicador
              icone="calendario"
              tom="amarelo"
              titulo="Horas na semana"
              valor={horas(resumo.minutosSemana)}
              sub={`${data(e.periodoPonto.inicio)} a ${data(e.periodoPonto.fim)}`}
            />
          </section>

          <nav className="abas-especie eqp-abas" aria-label="Situação dos funcionários">
            {abas.map((a) => (
              <Link key={a.valor} href={hrefEquipe({ ...filtros, status: a.valor })} className="aba-especie" aria-current={filtros.status === a.valor ? "page" : undefined} scroll={false}>
                {a.rotulo}
                <span className="aba-especie-num">({a.n})</span>
              </Link>
            ))}
          </nav>

          <div className="eqp-barra">
            <Form action="/equipe" role="search" className="busca-v3 eqp-busca" scroll={false}>
              <label htmlFor="busca-equipe" className="sr-only">
                Buscar funcionário por nome ou função
              </label>
              <span className="busca-v3-lupa" aria-hidden="true">
                <Icone nome="busca" tamanho={18} />
              </span>
              <input
                id="busca-equipe"
                name="q"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={LIMITE_BUSCA_EQUIPE}
                placeholder="Buscar por nome ou função..."
                defaultValue={filtros.q}
                key={filtros.q}
              />
              {filtros.status !== "ativo" ? <input type="hidden" name="status" value={filtros.status} /> : null}
            </Form>
            {filtros.q ? (
              <Link href={hrefEquipe({ ...filtros, q: "" })} className="link-acao" scroll={false}>
                Limpar busca
              </Link>
            ) : null}
          </div>

          <section aria-labelledby="titulo-equipe" className="resultado-animais">
            <h2 id="titulo-equipe" className="sr-only" aria-live="polite">
              {filtrados.length === 1 ? "1 funcionário" : `${filtrados.length} funcionários`}
            </h2>
            {todos.length === 0 ? (
              <p className="aviso" role="status">
                Nenhum funcionário cadastrado.
              </p>
            ) : filtrados.length === 0 ? (
              <p className="aviso" role="status">
                Nenhum funcionário nesta lista.{" "}
                <Link href="/equipe?status=todos" className="link-acao" scroll={false}>
                  Ver todos
                </Link>
              </p>
            ) : (
              <div className="lista-animais">
                <div className="cartao-tabela">
                  <table className="tabela-animais tabela-animais-v3 eqp-tabela">
                    <caption className="sr-only">Funcionários da fazenda</caption>
                    <thead>
                      <tr>
                        <th scope="col">Funcionário</th>
                        <th scope="col">Perfil de acesso</th>
                        <th scope="col">Ponto hoje</th>
                        <th scope="col" className="col-numero">
                          Horas na semana
                        </th>
                        <th scope="col">Pendências</th>
                        <th scope="col" className="col-centro">
                          Status
                        </th>
                        <th scope="col" className="col-centro">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagina.itens.map((f) => (
                        <tr key={f.id} data-cancelado={f.status === "inativo" || undefined}>
                          <th scope="row">
                            <Nome f={f} />
                          </th>
                          <td>{f.perfilRotulo}</td>
                          <td className="valor-dado">{textoPontoHoje(f.pontoHoje)}</td>
                          <td className="col-numero valor-dado">{semana(f)}</td>
                          <td>{textoPendencias(f.atividadesPendentes)}</td>
                          <td className="col-centro">
                            <Status f={f} />
                          </td>
                          <td>
                            <Acoes f={f} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <ul className="cartoes-animais eqp-cartoes">
                    {pagina.itens.map((f) => (
                      <li key={f.id} className="cartao-animal" data-cancelado={f.status === "inativo" || undefined}>
                        <div className="cartao-topo">
                          <Nome f={f} />
                          <Status f={f} />
                        </div>
                        <p className="cartao-meta">Acesso: {f.perfilRotulo}</p>
                        <dl className="cartao-numeros">
                          <div>
                            <dt>Ponto hoje</dt>
                            <dd>{textoPontoHoje(f.pontoHoje)}</dd>
                          </div>
                          <div>
                            <dt>Semana</dt>
                            <dd>{semana(f)}</dd>
                          </div>
                          <div>
                            <dt>Pendências</dt>
                            <dd>{textoPendencias(f.atividadesPendentes)}</dd>
                          </div>
                        </dl>
                        <Acoes f={f} />
                      </li>
                    ))}
                  </ul>

                  <Paginacao p={pagina} base="/equipe" params={params} sempreMostrando unidade={pagina.total === 1 ? "funcionário" : "funcionários"} comTexto />
                </div>
              </div>
            )}
          </section>

          <p className="texto-suave eqp-nota">Para registrar a entrada e a saída, abra a ficha do funcionário (ícone do calendário). {e.nota}</p>
        </>
      )}
    </div>
  );
}
