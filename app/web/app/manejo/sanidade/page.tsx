import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarManejos, buscarOpcoesManejo } from "../../../lib/api.ts";
import { data, moeda, numero } from "../../../lib/formato.ts";
import { hrefManejo, hrefNovoManejo } from "../../../lib/manejo.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import FiltrosUrl from "../../../components/FiltrosUrl";
import BotaoVoltar from "../../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Sanidade — Fazenda Horizonte" };

// Sanidade (Parte 8, spec 10): vacinas, vermifugações, tratamentos e exames de animais e lotes,
// os próximos manejos e o custo atribuído (sem despesa nova).
export default async function Sanidade({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const p = await searchParams;
  const opcoes = await buscarOpcoesManejo();
  const tipoUrl = typeof p.tipo === "string" ? p.tipo : "";
  const tipo = opcoes?.tipos.some((t) => t.valor === tipoUrl) ? tipoUrl : "";
  const lista = await buscarManejos(tipo || null);
  return (
    <div className="pagina pagina-lotes">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Sanidade</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href={hrefNovoManejo()} className="botao botao-principal">
              Registrar manejo
            </Link>
          </div>
        </div>
        <p className="texto-suave">Vacinas, vermifugações, tratamentos, exames e consultas. O sistema registra; não prescreve protocolo nem dose.</p>
        {opcoes ? (
          <FiltrosUrl base="/manejo/sanidade" campos={[{ nome: "tipo", rotulo: "Tipo", valor: tipo, opcoes: [{ valor: "", rotulo: "Todos" }, ...opcoes.tipos] }]} />
        ) : null}
      </header>
      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards" aria-label="Resumo da sanidade">
            <div className="card">
              <h3>Manejos registrados</h3>
              <p className="card-valor">{numero(lista.resumo.registros)}</p>
              <p className="card-aux">{lista.resumo.vacinacoes === 1 ? "1 vacinação" : `${lista.resumo.vacinacoes} vacinações`}</p>
            </div>
            <div className="card">
              <h3>Próximos manejos</h3>
              <p className="card-valor">{numero(lista.resumo.proximos)}</p>
              <p className="card-aux">com data marcada</p>
            </div>
            <div className="card">
              <h3>Custo atribuído</h3>
              <p className="card-valor">{moeda(lista.resumo.custoCentavos)}</p>
              <p className="card-aux">no custo dos animais e lotes, sem despesa nova</p>
            </div>
          </section>

          {lista.proximos.length > 0 ? (
            <section className="bloco" aria-labelledby="t-proximos">
              <h2 id="t-proximos">Próximos manejos</h2>
              <ol className="lista">
                {lista.proximos.map((x) => (
                  <li key={x.id} className="item-atividade">
                    <time dateTime={x.data} className="item-data">
                      {data(x.data)}
                    </time>
                    <div>
                      <p>
                        <Link href={hrefManejo(x.id)}>
                          {x.tipoRotulo}
                          {x.produto ? `: ${x.produto}` : ""}
                        </Link>
                      </p>
                      <p className="item-meta">{x.alvo}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section className="bloco" aria-labelledby="t-manejos">
            <h2 id="t-manejos">Histórico</h2>
            {lista.manejos.length === 0 ? (
              <p className="lista-vazia">Nenhum manejo com esse filtro.</p>
            ) : (
              <ol className="lista">
                {lista.manejos.map((m) => (
                  <li key={m.id} className="item-atividade" data-cancelado={m.anulado || undefined}>
                    <time dateTime={m.data} className="item-data">
                      {data(m.data)}
                    </time>
                    <div>
                      <p>
                        <Link href={hrefManejo(m.id)}>
                          <strong>{m.tipoRotulo}</strong>
                          {m.produto ? `: ${m.produto}` : ""}
                        </Link>
                        {m.anulado ? <span className="etiqueta etiqueta-lanc-cancelado"> Anulado</span> : null}
                      </p>
                      <p className="item-meta">
                        {m.alvo}
                        {m.custoCentavos > 0 ? (
                          <>
                            {" "}
                            · <span className="valor-dado">{moeda(m.custoCentavos)}</span>
                          </>
                        ) : null}
                        {m.proximaData ? ` · próximo em ${data(m.proximaData)}` : ""}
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
