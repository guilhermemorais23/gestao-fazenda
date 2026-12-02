import type { Metadata } from "next";
import Link from "next/link";
import { buscarRelatorios, buscarSessao } from "../../lib/api.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { perfilDaSessao } from "../../lib/listaAnimais.ts";
import { hrefCsv, hrefRelatorio } from "../../lib/manejo.ts";
import { abasRelatorios, etiquetasDoRelatorio, extraDoRelatorio, filtrarPorAssunto, hrefRelatorios, lerAssunto } from "../../lib/relatorios.ts";
import BotaoVoltar from "../../components/BotaoVoltar";
import Icone from "../../components/Icone";
import "./relatorios.css";
import VazioSimples from "../../components/VazioSimples";

export const metadata: Metadata = { title: "Relatórios — Fazenda Horizonte" };

// Relatórios (Parte 8, spec 19) no visual novo: abas-pílula por assunto (?assunto= na URL) e um
// cartão por relatório, com ícone, etiquetas do que ele traz, "Abrir" e "CSV" (abre no Excel em
// português). A API só lista ao Campo os relatórios sem R$, e as etiquetas de R$ somem para ele.
// PDF: Futuro (texto, nunca botão). searchParams é assíncrono no Next 16.
export default async function Relatorios({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const [r, sessao] = await Promise.all([buscarRelatorios(), buscarSessao()]);
  const admin = perfilDaSessao(sessao) === "administrador";
  const todos = r?.relatorios ?? [];
  const abas = abasRelatorios(todos);
  const assunto = lerAssunto(params.assunto, abas);
  const lista = filtrarPorAssunto(todos, assunto);

  return (
    <div className="pagina animais-v3 rel-pagina">
      <BotaoVoltar />
      <header className="rel-cabecalho">
        <div className="rel-cabecalho-titulo">
          <div className="rel-titulo-linha">
            <h1>Relatórios</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <p className="cabecalho-subtitulo">Relatórios gerenciais da fazenda, prontos para conferir e exportar</p>
        </div>
      </header>
      <VazioSimples tela="relatorios" />

      {r === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <nav className="abas-especie rel-abas" aria-label="Assuntos dos relatórios">
            {abas.map((a) => (
              <Link key={a.valor || "todos"} href={hrefRelatorios(a.valor || null)} className="aba-especie" aria-current={(assunto ?? "") === a.valor ? "page" : undefined} scroll={false}>
                {a.rotulo}
                <span className="aba-especie-num">({a.n})</span>
              </Link>
            ))}
          </nav>

          <p className="texto-suave rel-nota">
            Abra na tela ou baixe em CSV (abre no Excel em português). Exportar em PDF: <em>Futuro</em>.
          </p>

          {lista.length === 0 ? (
            <p className="aviso" role="status">
              Nenhum relatório disponível.
            </p>
          ) : (
            <ul className="rel-grade" aria-label={`${lista.length} ${lista.length === 1 ? "relatório" : "relatórios"}`}>
              {lista.map((x) => {
                const extra = extraDoRelatorio(x.chave);
                const idTitulo = `rel-titulo-${x.chave}`;
                return (
                  <li key={x.chave} className="rel-cartao" aria-labelledby={idTitulo}>
                    <div className="rel-cartao-topo">
                      <span className={`rel-cartao-icone tom-${extra.tom}`}>
                        <Icone nome={extra.icone} tamanho={24} />
                      </span>
                      <div className="rel-cartao-textos">
                        <h2 id={idTitulo}>
                          <Link href={hrefRelatorio(x.chave)}>{x.titulo}</Link>
                        </h2>
                        <p className="rel-cartao-descricao">{x.descricao}</p>
                      </div>
                    </div>
                    <ul className="rel-etiquetas" aria-label="O que o relatório traz">
                      {etiquetasDoRelatorio(x, admin).map((e, i) => (
                        <li key={e} className={i === 0 ? "etiqueta rel-etiqueta rel-etiqueta-periodo" : "etiqueta rel-etiqueta"}>
                          {e}
                        </li>
                      ))}
                    </ul>
                    <div className="rel-cartao-acoes">
                      <Link href={hrefRelatorio(x.chave)} className="botao botao-principal">
                        Abrir
                      </Link>
                      <a
                        href={hrefCsv(x.chave, x.periodo ? "90" : null)}
                        className="botao botao-secundario"
                        download
                        title={x.periodo ? "Baixar CSV dos últimos 90 dias" : "Baixar CSV"}
                        aria-label={`Baixar CSV de ${x.titulo}${x.periodo ? " (90 dias)" : ""}`}
                      >
                        <Icone nome="download" tamanho={18} />
                        CSV{x.periodo ? <span className="rel-csv-dias"> · 90 dias</span> : null}
                      </a>
                      <span className="rel-futuro">
                        PDF: <em>Futuro</em>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
