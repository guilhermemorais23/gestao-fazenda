import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarRelatorio } from "../../../lib/api.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data } from "../../../lib/formato.ts";
import { PERIODOS_RELATORIO, celulaRelatorio, hrefCsv, lerPeriodoRelatorio } from "../../../lib/manejo.ts";
import { paginar } from "../../../lib/paginacao.ts";
import { POR_PAGINA_RELATORIO, cardsDoResumo, colunaNumerica, etiquetaDaCelula, extraDoRelatorio, larguraDaTabela, textoLinhas } from "../../../lib/relatorios.ts";
import type { ColunaRelatorio, Relatorio } from "../../../lib/tipos.ts";
import FiltrosUrl from "../../../components/FiltrosUrl";
import Icone from "../../../components/Icone";
import Paginacao from "../../../components/Paginacao";
import "../relatorios.css";

export const metadata: Metadata = { title: "Relatório — Fazenda Horizonte" };

const RE_CHAVE = /^[a-z]{3,20}$/;

type Linha = Relatorio["linhas"][number];

function Celula({ c, l }: { c: ColunaRelatorio; l: Linha }) {
  const valor = l[c.chave];
  const texto = celulaRelatorio(valor, c.tipo);
  const tom = etiquetaDaCelula(c.chave, valor);
  return tom ? <span className={`etiqueta rel-tag rel-tag-${tom}`}>{texto}</span> : <>{texto}</>;
}

function Trilha({ titulo }: { titulo: string }) {
  return (
    <nav className="rel-trilha" aria-label="Você está em">
      <ol>
        <li>
          <Link href="/relatorios">Relatórios</Link>
        </li>
        <li aria-current="page">{titulo}</li>
      </ol>
    </nav>
  );
}

// Um relatório na tela, com o mesmo conteúdo do CSV: trilha, cabeçalho com "Exportar CSV", cards
// a partir do `resumo` da API, o filtro de período, a tabela num cartão (cartões no celular e no
// tablet, sem rolagem para o lado) e a paginação numerada feita aqui (a API manda tudo).
// O Campo já recebe da API sem as colunas e os resumos em R$. params/searchParams são Promises.
export default async function UmRelatorio({ params, searchParams }: { params: Promise<{ chave: string }>; searchParams: Promise<ParametrosUrl> }) {
  const { chave } = await params;
  if (!RE_CHAVE.test(chave)) notFound();
  const sp = await searchParams;
  const periodo = lerPeriodoRelatorio(sp.periodo);
  const r = await buscarRelatorio(chave, periodo);
  if (r && "naoEncontrado" in r) notFound();
  if (r === null) {
    return (
      <div className="pagina rel-pagina">
        <Trilha titulo="Relatório" />
        <h1>Relatório</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }
  const rel = r.dados;
  const per = rel.periodo ? periodo : null;
  const extra = extraDoRelatorio(rel.chave);
  const { cards, notas } = cardsDoResumo(rel.resumo, rel.linhas.length);
  const pagina = paginar(rel.linhas, sp.pagina, POR_PAGINA_RELATORIO);
  const base = `/relatorios/${encodeURIComponent(rel.chave)}`;
  const [primeira, ...resto] = rel.colunas;
  const colunasEtiqueta = resto.filter((c) => rel.linhas.some((l) => etiquetaDaCelula(c.chave, l[c.chave]) !== null));
  const colunasNumeros = resto.filter((c) => !colunasEtiqueta.includes(c));

  return (
    <div className="pagina animais-v3 rel-pagina rel-aberto">
      <Trilha titulo={rel.titulo} />
      <header className="rel-cabecalho">
        <div className="rel-cabecalho-titulo">
          <div className="rel-titulo-linha">
            <span className={`rel-cartao-icone tom-${extra.tom}`} aria-hidden="true">
              <Icone nome={extra.icone} tamanho={22} />
            </span>
            <h1>{rel.titulo}</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <p className="cabecalho-subtitulo">
            {rel.descricao}
            {rel.inicio ? ` De ${data(rel.inicio)} a ${data(rel.fim)}.` : ""}
          </p>
        </div>
        <div className="rel-acoes">
          <a href={hrefCsv(rel.chave, per)} className="botao botao-principal" download>
            <Icone nome="download" tamanho={18} />
            Exportar CSV
          </a>
          <span className="rel-futuro">
            PDF: <em>Futuro</em>
          </span>
        </div>
      </header>

      <section className="grade-resumo rel-cards" aria-label="Resumo do relatório" data-n={cards.length}>
        {cards.map((c) => (
          <div key={c.titulo} className={`vg-card rel-card rel-card-${c.tom}`}>
            <span className={`vg-card-icone rel-icone-${c.tom}`}>
              <Icone nome={c.tom === "azul" ? "relatorio" : c.valor.includes("R$") ? "dinheiro" : extra.icone} tamanho={24} />
            </span>
            <span className="vg-card-textos">
              <span className="vg-card-valor" data-negativo={c.negativo || undefined}>
                {c.valor}
              </span>
              <span className="vg-card-titulo">{c.titulo}</span>
            </span>
          </div>
        ))}
      </section>
      {notas.length > 0 ? (
        <p className="texto-suave rel-nota" role="note">
          {notas.join(" ")}
        </p>
      ) : null}

      {rel.periodo ? (
        <div className="rel-filtros animais-v3-campos">
          <FiltrosUrl base={base} campos={[{ nome: "periodo", rotulo: "Período", valor: periodo, padrao: "90", opcoes: PERIODOS_RELATORIO }]} />
        </div>
      ) : null}

      <section aria-labelledby="rel-titulo-linhas" className="resultado-animais">
        <h2 id="rel-titulo-linhas" className="sr-only" aria-live="polite">
          {textoLinhas(rel.linhas.length)}
        </h2>
        {rel.linhas.length === 0 ? (
          <p className="aviso" role="status">
            Nada no período.
          </p>
        ) : (
          <div className="lista-animais">
            <div className="cartao-tabela rel-cartao-tabela" data-largura={larguraDaTabela(rel.colunas.length)}>
              <table className="tabela-animais tabela-animais-v3 rel-tabela">
                <caption className="sr-only">{rel.titulo}</caption>
                <thead>
                  <tr>
                    {rel.colunas.map((c) => (
                      <th key={c.chave} scope="col" className={colunaNumerica(c) ? "rel-num" : undefined}>
                        {c.rotulo}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pagina.itens.map((l, i) => (
                    <tr key={pagina.inicio + i}>
                      {rel.colunas.map((c, j) =>
                        j === 0 ? (
                          <th key={c.chave} scope="row" className={colunaNumerica(c) ? "rel-num" : undefined}>
                            <Celula c={c} l={l} />
                          </th>
                        ) : (
                          <td key={c.chave} className={colunaNumerica(c) ? "rel-num" : undefined}>
                            <Celula c={c} l={l} />
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>

              <ul className="cartoes-animais rel-cartoes">
                {pagina.itens.map((l, i) => (
                  <li key={pagina.inicio + i} className="cartao-animal">
                    <div className="cartao-topo">
                      <span className="cartao-nome">
                        <span className="sr-only">{primeira.rotulo}: </span>
                        <Celula c={primeira} l={l} />
                      </span>
                    </div>
                    {colunasEtiqueta.length > 0 ? (
                      <div className="rel-cartao-etiquetas">
                        {colunasEtiqueta.map((c) => (
                          <span key={c.chave} className="rel-cartao-etiqueta">
                            <span className="rel-rotulo-mini">{c.rotulo}:</span> <Celula c={c} l={l} />
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <dl className="cartao-numeros">
                      {colunasNumeros.map((c) => (
                        <div key={c.chave}>
                          <dt>{c.rotulo}</dt>
                          <dd>{celulaRelatorio(l[c.chave], c.tipo)}</dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>

              <div className="rel-rodape">
                <Paginacao p={pagina} base={base} params={sp} sempreMostrando unidade={pagina.total === 1 ? "linha" : "linhas"} comTexto />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
