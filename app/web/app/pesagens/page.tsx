import type { Metadata } from "next";
import Link from "next/link";
import { buscarDashboard, buscarOpcoesPesagens, buscarPesagens } from "../../lib/api.ts";
import { contagemAnimais, gmdTexto, hrefAba } from "../../lib/animais.ts";
import { lerFiltros } from "../../lib/filtros.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { data, kg, numero } from "../../lib/formato.ts";
import { hrefPesarLote, hrefRegistrarPesagem, rotuloTipoPesagem } from "../../lib/pesagens.ts";
import Filtros from "../../components/Filtros";
import Paginacao from "../../components/Paginacao";
import Recolhivel from "../../components/Recolhivel";
import { lerPaginaUrl } from "../../lib/paginacao.ts";
import BotaoVoltar from "../../components/BotaoVoltar";
import Linha from "../../components/graficos/Linha";
import { descricaoDoPeso, notaDoPeso } from "../../lib/peso.ts";

export const metadata: Metadata = { title: "Pesagens — Fazenda Horizonte" };

// Pesagens (Parte 5): as pesagens recentes com filtros de espécie, lote (o lote atual do animal) e
// período, e o resumo. Anuladas (D3) aparecem marcadas e ficam fora do resumo.
export default async function Pesagens({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const opcoes = await buscarOpcoesPesagens();
  const filtros = lerFiltros(params, opcoes ? opcoes.lotes.map((l) => l.id) : null);
  // A evolução do peso por lote (antes no Dashboard) mora aqui desde a Visão geral nova.
  const [lista, painel] = opcoes ? await Promise.all([buscarPesagens(filtros, lerPaginaUrl(params.pagina)), buscarDashboard(filtros)]) : [null, null];
  const peso = painel?.blocos.peso ?? null;
  // A API já devolve só a página pedida; aqui só monta o "Mostrando 1–20 de N".
  const pagina = lista
    ? {
        itens: lista.itens,
        pagina: lista.pagina,
        paginas: lista.paginas,
        total: lista.total,
        inicio: lista.total ? (lista.pagina - 1) * lista.porPagina + 1 : 0,
        fim: (lista.pagina - 1) * lista.porPagina + lista.itens.length,
      }
    : null;
  const lotesParaPesar = (opcoes?.lotes ?? []).filter((l) => l.animais > 0 && (filtros.especie === null || l.especie === filtros.especie));

  return (
    <div className="pagina pagina-animais">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>Pesagens</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <Link href={hrefRegistrarPesagem()} className="botao botao-principal">
              Registrar pesagem
            </Link>
            {filtros.lote !== null ? (
              <Link href={hrefPesarLote(filtros.lote)} className="botao botao-secundario">
                Pesar lote
              </Link>
            ) : (
              <a href="#pesar-lote" className="botao botao-secundario">
                Pesar lote
              </a>
            )}
          </div>
        </div>
        <Filtros opcoes={opcoes} atuais={filtros} base="/pesagens" />
      </header>

      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <section className="grade-cards" aria-label="Resumo do período">
            <div className="card">
              <h3>Pesagens</h3>
              <p className="card-valor">{numero(lista.resumo.pesagens)}</p>
              <p className="card-aux">
                de {data(lista.periodo.inicio)} a {data(lista.periodo.fim)}
              </p>
            </div>
            <div className="card">
              <h3>Animais pesados</h3>
              <p className="card-valor">{numero(lista.resumo.animais)}</p>
            </div>
            <div className="card">
              <h3>Peso médio das pesagens</h3>
              <p className="card-valor">{lista.resumo.pesoMedioKg !== null ? kg(lista.resumo.pesoMedioKg) : "—"}</p>
            </div>
            <div className="card">
              <h3>Anuladas</h3>
              <p className="card-valor">{numero(lista.resumo.anuladas)}</p>
              <p className="card-aux">Ficam na lista, fora das contas.</p>
            </div>
          </section>

          {peso && peso.series.length ? (
            <Recolhivel className="bloco bloco-recolhivel" resumo={<h2>Evolução do peso por lote</h2>}>
              <p className="bloco-descricao">{peso.janela ? descricaoDoPeso(peso.janela.meses) : "Peso médio mês a mês de cada lote."}</p>
              <p className="bloco-nota">{notaDoPeso(peso.minimoPesagens)}</p>
              <Linha series={peso.series} janela={peso.janela} />
            </Recolhivel>
          ) : null}

          <Recolhivel className="bloco bloco-recolhivel" aberto resumo={<h2 id="t-lista">Pesagens do período ({numero(lista.total)})</h2>}>
            {lista.itens.length === 0 ? (
              <p className="lista-vazia">Nenhuma pesagem com esses filtros.</p>
            ) : (
              <div className="tabela-rolavel">
                <table className="tabela-dados tabela-pesagens">
                  <caption className="sr-only">Pesagens, da mais recente para a mais antiga</caption>
                  <thead>
                    <tr>
                      <th scope="col">Data</th>
                      <th scope="col">Animal</th>
                      <th scope="col">Lote</th>
                      <th scope="col" className="col-num">Peso</th>
                      <th scope="col">Tipo</th>
                      <th scope="col" className="col-num">GMD</th>
                      <th scope="col">Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.itens.map((p) => (
                      <tr key={p.id} data-anulada={p.anulada || undefined}>
                        <th scope="row">{data(p.data)}</th>
                        <td className="col-texto">
                          <Link href={hrefAba(p.codigo, "pesagens")}>{p.codigo}</Link>
                          {p.animalNome ? ` ${p.animalNome}` : ""}
                        </td>
                        <td className="col-texto">{p.loteNome ?? "Sem lote"}</td>
                        <td>{kg(p.pesoKg)}</td>
                        <td className="col-texto">{p.tipoRotulo ?? rotuloTipoPesagem(p.tipo)}</td>
                        <td>{gmdTexto(p.gmdDesdeAnterior)}</td>
                        <td className="col-texto col-situacao">
                          {p.anulada ? (
                            <>
                              <span className="etiqueta etiqueta-anulada">Anulada</span>
                              {p.anulacao?.motivo ? <span className="motivo-anulacao">Motivo: {p.anulacao.motivo}</span> : null}
                            </>
                          ) : p.discrepanciaConfirmada ? (
                            <span className="etiqueta etiqueta-neutra">Discrepância confirmada</span>
                          ) : (
                            "Válida"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {pagina ? <Paginacao p={pagina} base="/pesagens" params={params} /> : null}
            <p className="bloco-descricao">GMD = (peso − peso anterior válido) ÷ dias entre as pesagens. A pesagem anulada não entra no GMD nem no peso médio.</p>
          </Recolhivel>

          <section className="bloco" aria-labelledby="pesar-lote" id="pesar-lote-bloco">
            <h2 id="pesar-lote" tabIndex={-1}>
              Pesar lote
            </h2>
            {lotesParaPesar.length === 0 ? (
              <p className="lista-vazia">Nenhum lote ativo com animais{filtros.especie ? " desta espécie" : ""}.</p>
            ) : (
              <ul className="lista-selecao">
                {lotesParaPesar.map((l) => (
                  <li key={l.id} className="item-selecao">
                    <div className="item-selecao-texto">
                      <span className="codigo-animal">{l.nome}</span>
                      <span className="cartao-meta bloco-linha">{contagemAnimais(l.animais)} ativos</span>
                    </div>
                    <Link href={hrefPesarLote(l.id)} className="botao botao-secundario botao-pequeno" aria-label={`Pesar o lote ${l.nome}`}>
                      Pesar
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
