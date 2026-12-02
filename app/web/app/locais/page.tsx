import type { Metadata } from "next";
import Link from "next/link";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { buscarLocais } from "../../lib/api.ts";
import { avisoLocalSalvo, ocupacao, ocupacaoLonga, rotuloTipoLocal } from "../../lib/locais.ts";
import { hrefLote } from "../../lib/lotes.ts";
import type { LocalDaLista } from "../../lib/tipos.ts";
import { EtiquetaCapacidade, EtiquetaLocal } from "../../components/lotes/EtiquetaLote";
import BotaoVoltar from "../../components/BotaoVoltar";
import VazioSimples from "../../components/VazioSimples";

export const metadata: Metadata = { title: "Locais — Fazenda Horizonte" };

const hrefEditar = (id: number) => `/locais/${encodeURIComponent(String(id))}/editar`;

function area(l: LocalDaLista) {
  return l.areaHa === null ? "—" : `${String(l.areaHa).replace(".", ",")} ha`;
}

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

// Lista de locais (servidor, sem cache): ocupação "animais/capacidade", tipo e status.
export default async function Locais({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const busca = await searchParams;
  const salvo = avisoLocalSalvo(busca.salvo);
  const lista = await buscarLocais();

  return (
    <div className="pagina pagina-locais">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Locais</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <Link href="/locais/novo" className="botao botao-principal so-admin">
            Novo local
          </Link>
        </div>
        <p className="texto-suave">Ocupação = animais ativos/capacidade. Passar da capacidade só avisa. O local nunca é apagado: sem uso, pode ser desativado.</p>
      </header>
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
        <section aria-labelledby="titulo-locais" className="resultado-animais">
          <h2 id="titulo-locais" className="contagem">
            {lista.total === 1 ? "1 local" : `${lista.total} locais`}
          </h2>
          <div className="lista-animais">
            <table className="tabela-animais">
              <caption className="sr-only">Locais da fazenda</caption>
              <thead>
                <tr>
                  <th scope="col">Local</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Ocupação</th>
                  <th scope="col" className="col-numero">
                    Área
                  </th>
                  <th scope="col">Lotes</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lista.itens.map((l) => (
                  <tr key={l.id}>
                    <th scope="row" className="col-nome">
                      {l.nome}
                    </th>
                    <td>{rotuloTipoLocal(l.tipo)}</td>
                    <td>
                      <Ocupacao l={l} />
                    </td>
                    <td className="col-numero">{area(l)}</td>
                    <td className="col-nome">
                      <Lotes l={l} />
                    </td>
                    <td>
                      <EtiquetaLocal status={l.status} />
                    </td>
                    <td>
                      <div className="acoes-linha">
                        <Link href={hrefEditar(l.id)} className="botao botao-secundario botao-pequeno so-admin" aria-label={`Editar ${l.nome}`}>
                          Editar
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="cartoes-animais">
              {lista.itens.map((l) => (
                <li key={l.id} className="cartao-animal">
                  <div className="cartao-topo">
                    <span className="cartao-nome">{l.nome}</span>
                    <EtiquetaLocal status={l.status} />
                  </div>
                  <p className="cartao-meta">
                    {rotuloTipoLocal(l.tipo)} · {area(l)}
                  </p>
                  <p className="cartao-peso">
                    <Ocupacao l={l} />
                  </p>
                  {l.lotes.length ? (
                    <p className="cartao-meta">
                      Lotes: <Lotes l={l} />
                    </p>
                  ) : null}
                  <div className="acoes-linha">
                    <Link href={hrefEditar(l.id)} className="botao botao-secundario botao-pequeno so-admin" aria-label={`Editar ${l.nome}`}>
                      Editar
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
