import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarLotes } from "../../lib/api.ts";
import { ROTULO_ESPECIE, contagemAnimais } from "../../lib/animais.ts";
import { hrefLote, pesoMedioTexto, rotuloObjetivo } from "../../lib/lotes.ts";
import type { LoteDaLista } from "../../lib/tipos.ts";
import { EtiquetaLote } from "../../components/lotes/EtiquetaLote";
import BotaoVoltar from "../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Lotes — Fazenda Horizonte" };

function Acoes({ l }: { l: LoteDaLista }) {
  return (
    <div className="acoes-linha">
      <Link href={hrefLote(l.id)} className="botao botao-secundario botao-pequeno" aria-label={`Ver lote ${l.nome}`}>
        Ver lote
      </Link>
      <Link href={`${hrefLote(l.id)}/editar`} className="botao botao-secundario botao-pequeno so-admin" aria-label={`Editar lote ${l.nome}`}>
        Editar
      </Link>
    </div>
  );
}

// Lista de lotes (servidor, sem cache). Tabela no conteúdo largo e cartões no estreito, como
// a lista de animais. Nome, local e responsável vêm do usuário: sempre como texto.
export default async function Lotes() {
  await connection();
  const lista = await buscarLotes();

  return (
    <div className="pagina pagina-lotes">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Lotes</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <Link href="/lotes/novo" className="botao botao-principal so-admin">
            Novo lote
          </Link>
        </div>
        <p className="texto-suave">O lote nunca é apagado: vazio, pode ser encerrado. Peso médio = última pesagem de cada animal ativo.</p>
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : lista.total === 0 ? (
        <p className="aviso" role="status">
          Nenhum lote cadastrado.
        </p>
      ) : (
        <section aria-labelledby="titulo-lotes" className="resultado-animais">
          <h2 id="titulo-lotes" className="contagem">
            {lista.total === 1 ? "1 lote" : `${lista.total} lotes`}
          </h2>
          <div className="lista-animais">
            <table className="tabela-animais">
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
                      <Link href={hrefLote(l.id)}>{l.nome}</Link>
                    </th>
                    <td>{ROTULO_ESPECIE[l.especie]}</td>
                    <td>{rotuloObjetivo(l.objetivo)}</td>
                    <td className="col-nome">{l.localNome ?? <span className="texto-suave">—</span>}</td>
                    <td className="col-numero valor-dado">{l.animais}</td>
                    <td className="col-numero">{pesoMedioTexto(l.pesoMedioKg, l.animaisPesados)}</td>
                    <td>
                      <EtiquetaLote status={l.status} />
                    </td>
                    <td>
                      <Acoes l={l} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="cartoes-animais">
              {lista.itens.map((l) => (
                <li key={l.id} className="cartao-animal">
                  <div className="cartao-topo">
                    <Link href={hrefLote(l.id)} className="cartao-nome">
                      {l.nome}
                    </Link>
                    <EtiquetaLote status={l.status} />
                  </div>
                  <p className="cartao-meta">
                    {ROTULO_ESPECIE[l.especie]} · {rotuloObjetivo(l.objetivo)}
                    {l.localNome ? ` · ${l.localNome}` : ""}
                  </p>
                  <p className="cartao-peso">
                    {contagemAnimais(l.animais)} · {pesoMedioTexto(l.pesoMedioKg, l.animaisPesados)}
                  </p>
                  <Acoes l={l} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
