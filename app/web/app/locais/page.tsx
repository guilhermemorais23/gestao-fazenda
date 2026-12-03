import type { Metadata } from "next";
import Link from "next/link";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { buscarLocais } from "../../lib/api.ts";
import { numero } from "../../lib/formato.ts";
import { abasLocais, areaTexto, avisoLocalSalvo, hrefLocais, lerTipoLocal, ocupacao, ocupacaoLonga, resumoLocais, rotuloTipoLocal } from "../../lib/locais.ts";
import { hrefLote } from "../../lib/lotes.ts";
import type { LocalDaLista } from "../../lib/tipos.ts";
import { EtiquetaCapacidade, EtiquetaLocal } from "../../components/lotes/EtiquetaLote";
import Icone from "../../components/Icone";
import VazioSimples from "../../components/VazioSimples";
import CabecalhoTela from "../../components/visual/CabecalhoTela";
import CardIndicador from "../../components/visual/CardIndicador";
import "./locais.css";

export const metadata: Metadata = { title: "Locais — Fazenda Horizonte" };

const hrefEditar = (id: number) => `/locais/${encodeURIComponent(String(id))}/editar`;

/** "32/30" com a frase completa para o leitor de tela; acima da capacidade ganha a etiqueta (D3). */
function Ocupacao({ l }: { l: LocalDaLista }) {
  if (!l.recebeAnimal) return <span className="texto-suave">Não recebe animal</span>;
  return (
    <>
      <span className="valor-dado" aria-hidden="true">
        {ocupacao(l.animais, l.capacidade)}
      </span>
      <span className="sr-only">{ocupacaoLonga(l.animais, l.capacidade)}</span>
      {l.acimaDaCapacidade ? (
        <>
          {" "}
          <EtiquetaCapacidade />
        </>
      ) : null}
    </>
  );
}

function Lotes({ l }: { l: LocalDaLista }) {
  if (l.lotes.length === 0) return <span className="texto-suave">—</span>;
  return (
    <>
      {l.lotes.map((x, i) => (
        <span key={x.id}>
          {i > 0 ? ", " : ""}
          <Link href={hrefLote(x.id)}>{x.nome}</Link>
        </span>
      ))}
    </>
  );
}

function Nome({ l }: { l: LocalDaLista }) {
  return (
    <span className="loc-nome">
      <span className="loc-nome-icone" aria-hidden="true">
        <Icone nome={l.tipo === "deposito" ? "estoque" : l.tipo === "confinamento" ? "confinamento" : "colinas"} tamanho={20} />
      </span>
      <span className="loc-nome-textos">
        <span className="loc-nome-texto">{l.nome}</span>
        <span className="loc-nome-sub">{rotuloTipoLocal(l.tipo)}</span>
      </span>
    </span>
  );
}

function Editar({ l }: { l: LocalDaLista }) {
  return (
    <Link href={hrefEditar(l.id)} className="botao-linha so-admin" aria-label={`Editar ${l.nome}`} title="Editar">
      <Icone nome="lapis" tamanho={18} />
    </Link>
  );
}

// Lista de locais (servidor, sem cache) no visual novo: cards (locais, área, ocupação), abas por
// tipo (?tipo=, lista fechada vinda da API) e tabela num cartão; cartões no celular. O filtro é só
// na tela (D2). Novo/Editar levam so-admin (o Campo não vê); as páginas de cadastro exigem admin.
export default async function Locais({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const busca = await searchParams;
  const salvo = avisoLocalSalvo(busca.salvo);
  const lista = await buscarLocais();
  const todos = lista?.itens ?? [];
  const tipo = lerTipoLocal(busca.tipo, (lista?.tipos ?? []).map((t) => t.valor));
  const filtrados = tipo ? todos.filter((l) => l.tipo === tipo) : todos;
  const abas = abasLocais(todos, lista?.tipos ?? [], tipo);
  const resumo = resumoLocais(todos);

  return (
    <div className="pagina animais-v3 loc-lista">
      <CabecalhoTela
        titulo="Locais"
        subtitulo="Ocupação = animais ativos/capacidade. Passar da capacidade só avisa. O local nunca é apagado: sem uso, pode ser desativado."
        acoes={
          <Link href="/locais/novo" className="botao botao-principal so-admin">
            <Icone nome="mais" tamanho={18} />
            Novo local
          </Link>
        }
      />
      <VazioSimples tela="locais" />

      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : lista.total === 0 ? (
        <p className="aviso" role="status">
          Nenhum local cadastrado.
        </p>
      ) : (
        <>
          <section className="grade-resumo loc-resumo" aria-label="Resumo dos locais">
            <CardIndicador icone="colinas" tom="verde" titulo="Locais ativos" valor={numero(resumo.ativos)} sub={lista.total === 1 ? "de 1 cadastrado" : `de ${numero(lista.total)} cadastrados`} />
            <CardIndicador
              icone="inicio"
              tom="azul"
              titulo="Área total"
              valor={areaTexto(resumo.areaHa)}
              sub={resumo.semArea ? `${resumo.semArea === 1 ? "1 local" : `${resumo.semArea} locais`} sem área informada` : "Dos locais ativos"}
            />
            <CardIndicador
              icone="rebanho"
              tom={resumo.acima ? "laranja" : "amarelo"}
              titulo="Ocupação"
              valor={ocupacao(resumo.animais, resumo.capacidade)}
              sub={resumo.acima ? `${resumo.acima === 1 ? "1 local acima" : `${resumo.acima} locais acima`} da capacidade (só aviso)` : "Animais ativos/capacidade"}
            />
          </section>

          <nav className="abas-especie loc-abas" aria-label="Tipo de local">
            {abas.map((a) => (
              <Link key={a.valor || "todos"} href={hrefLocais(a.valor || null)} className="aba-especie" aria-current={(tipo ?? "") === a.valor ? "page" : undefined} scroll={false}>
                {a.rotulo}
                <span className="aba-especie-num">({a.n})</span>
              </Link>
            ))}
          </nav>

          <section aria-labelledby="titulo-locais" className="resultado-animais">
            <h2 id="titulo-locais" className="sr-only" aria-live="polite">
              {filtrados.length === 1 ? "1 local" : `${filtrados.length} locais`}
            </h2>
            {filtrados.length === 0 ? (
              <p className="aviso" role="status">
                Nenhum local deste tipo.{" "}
                <Link href="/locais" className="link-acao" scroll={false}>
                  Ver todos
                </Link>
              </p>
            ) : (
              <div className="lista-animais">
                <div className="cartao-tabela">
                  <table className="tabela-animais tabela-animais-v3 loc-tabela">
                    <caption className="sr-only">Locais da fazenda</caption>
                    <thead>
                      <tr>
                        <th scope="col">Local</th>
                        <th scope="col">Ocupação</th>
                        <th scope="col" className="col-numero">
                          Área
                        </th>
                        <th scope="col">Lotes</th>
                        <th scope="col" className="col-centro">
                          Status
                        </th>
                        <th scope="col" className="col-centro">
                          <span className="sr-only">Ações</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtrados.map((l) => (
                        <tr key={l.id}>
                          <th scope="row">
                            <Nome l={l} />
                          </th>
                          <td>
                            <Ocupacao l={l} />
                          </td>
                          <td className="col-numero valor-dado">{areaTexto(l.areaHa)}</td>
                          <td className="col-nome">
                            <Lotes l={l} />
                          </td>
                          <td className="col-centro">
                            <EtiquetaLocal status={l.status} />
                          </td>
                          <td>
                            <div className="acoes-linha">
                              <Editar l={l} />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <ul className="cartoes-animais loc-cartoes">
                    {filtrados.map((l) => (
                      <li key={l.id} className="cartao-animal">
                        <div className="cartao-topo">
                          <Nome l={l} />
                          <EtiquetaLocal status={l.status} />
                        </div>
                        <p className="cartao-meta">Área: {areaTexto(l.areaHa)}</p>
                        <p className="cartao-peso">
                          <Ocupacao l={l} />
                        </p>
                        {l.lotes.length ? (
                          <p className="cartao-meta">
                            Lotes: <Lotes l={l} />
                          </p>
                        ) : null}
                        <div className="acoes-linha">
                          <Editar l={l} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
