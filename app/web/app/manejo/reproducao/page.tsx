import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarReproducao } from "../../../lib/api.ts";
import { data, numero } from "../../../lib/formato.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { avisoManejoSalvo } from "../../../lib/manejo.ts";
import BotaoVoltar from "../../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Reprodução — Fazenda Horizonte" };

const ficha = (c: string) => `/animais/${encodeURIComponent(c)}?aba=genealogia`;

// Reprodução (Parte 8, spec 11): coberturas, diagnósticos e partos, com as previsões de parto.
// Só registro: sem cálculo reprodutivo.
export default async function Reproducao({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const salvo = avisoManejoSalvo((await searchParams).salvo);
  const lista = await buscarReproducao();
  return (
    <div className="pagina pagina-lotes">
      <BotaoVoltar />
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Reprodução</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href="/manejo/reproducao/novo" className="botao botao-principal">
              Registrar evento
            </Link>
          </div>
        </div>
        <p className="texto-suave">Cobertura, inseminação, diagnóstico de prenhez e parto. Pai e mãe ficam na genealogia da ficha de cada animal.</p>
      </header>
      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards" aria-label="Resumo da reprodução">
            <div className="card">
              <h3>Eventos registrados</h3>
              <p className="card-valor">{numero(lista.resumo.eventos)}</p>
            </div>
            <div className="card">
              <h3>Partos previstos</h3>
              <p className="card-valor">{numero(lista.resumo.prenhezes)}</p>
              <p className="card-aux">prenhezes em andamento</p>
            </div>
          </section>
          {lista.previstos.length > 0 ? (
            <section className="bloco" aria-labelledby="t-previstos">
              <h2 id="t-previstos">Partos previstos</h2>
              <ul className="lista">
                {lista.previstos.map((p) => (
                  <li key={p.eventoId} className="item-linha">
                    <Link href={ficha(p.femeaCodigo)}>{p.femeaCodigo}</Link>
                    <span>parto previsto para {data(p.previsaoParto)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <section className="bloco" aria-labelledby="t-eventos">
            <h2 id="t-eventos">Eventos</h2>
            {lista.eventos.length === 0 ? (
              <p className="lista-vazia">Nenhum evento registrado.</p>
            ) : (
              <ol className="lista">
                {lista.eventos.map((e) => (
                  <li key={e.id} className="item-atividade">
                    <time dateTime={e.data} className="item-data">
                      {data(e.data)}
                    </time>
                    <div>
                      <p>
                        <strong>{e.tipoRotulo}</strong> · <Link href={ficha(e.femeaCodigo)}>{e.femeaCodigo}</Link>
                        {e.machoCodigo ? (
                          <>
                            {" "}
                            com <Link href={ficha(e.machoCodigo)}>{e.machoCodigo}</Link>
                          </>
                        ) : null}
                      </p>
                      <p className="item-meta">
                        {[e.resultadoRotulo, e.previsaoParto ? `parto previsto ${data(e.previsaoParto)}` : null, e.filhoteCodigo ? `filhote ${e.filhoteCodigo}` : null, e.responsavel, e.observacao]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  );
}
