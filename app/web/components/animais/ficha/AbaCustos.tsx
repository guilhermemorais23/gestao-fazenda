import Link from "next/link";
import { data, moeda } from "../../../lib/formato.ts";
import { hrefLancamento, hrefVenda } from "../../../lib/financeiro.ts";
import { hrefLote } from "../../../lib/lotes.ts";
import type { FichaAnimal } from "../../../lib/tipos.ts";
import { Dado, Painel } from "./Comum";

// Custos (só administrador; a página nem mostra a aba para o Campo): aquisição + alimentação
// rateada + sanidade + outros, e o resultado estimado se o animal foi vendido (Parte 7).
export default function AbaCustos({ f }: { f: FichaAnimal }) {
  const c = f.custoConsolidado;
  const partes = [
    { rotulo: "Aquisição", valor: c.aquisicaoCentavos },
    { rotulo: "Alimentação (rateada)", valor: c.alimentacaoCentavos },
    { rotulo: "Sanidade", valor: c.sanidadeCentavos },
    { rotulo: "Outros custos", valor: c.outrosCentavos },
  ];
  return (
    <div className="fa-coluna">
      <div className="fa-mini-cards">
        {partes.map((p) => (
          <div className="fa-mini" key={p.rotulo}>
            <span className="fa-mini-rotulo">{p.rotulo}</span>
            <span className="fa-mini-valor">{moeda(p.valor)}</span>
          </div>
        ))}
        <div className="fa-mini fa-mini-total">
          <span className="fa-mini-rotulo">Total estimado</span>
          <span className="fa-mini-valor">{moeda(c.totalCentavos)}</span>
        </div>
      </div>

      <div className="fa-duas">
        <Painel titulo="Composição do custo" id="t-composicao" icone="etiqueta">
          <dl className="fa-dados">
            <Dado rotulo="Aquisição">
              {f.custoAquisicaoCentavos !== null ? moeda(f.custoAquisicaoCentavos) : <span className="texto-suave">Sem custo: o animal não veio de compra.</span>}
            </Dado>
            <Dado rotulo="Alimentação">
              {f.custoAlimentacao.fornecimentos > 0 ? (
                <>
                  {moeda(f.custoAlimentacao.totalCentavos)} <span className="texto-suave">{f.custoAlimentacao.rotulo}</span>
                </>
              ) : (
                <span className="texto-suave">Nenhum fornecimento ao lote enquanto o animal estava nele.</span>
              )}
            </Dado>
            <Dado rotulo="Sanidade">{moeda(c.sanidadeCentavos)}</Dado>
            <Dado rotulo="Outros custos">{moeda(c.outrosCentavos)}</Dado>
            <Dado rotulo="Total">
              <strong>{moeda(c.totalCentavos)}</strong>
            </Dado>
          </dl>
          {c.venda ? (
            <p className="resultado-venda">
              <Link href={hrefVenda(c.venda.id)}>Venda de {data(c.venda.data)}</Link> para {c.venda.comprador}: receita {moeda(c.venda.receitaCentavos)}
              {c.venda.despesasCentavos > 0 ? `, despesas ${moeda(c.venda.despesasCentavos)}` : ""}. Resultado estimado:{" "}
              <strong className={c.venda.resultadoCentavos < 0 ? "valor-negativo" : "valor-receita"}>{moeda(c.venda.resultadoCentavos)}</strong>
            </p>
          ) : null}
          <p className="fa-nota">{c.nota}</p>
        </Painel>

        <Painel titulo="Alimentação por lote" id="t-alim-lote" icone="lote">
          {f.custoAlimentacao.porLote.length === 0 ? (
            <p className="fa-vazio">Nenhum fornecimento ao lote enquanto o animal estava nele.</p>
          ) : (
            <ul className="fa-itens-valor">
              {f.custoAlimentacao.porLote.map((l) => (
                <li key={l.loteId}>
                  <span>
                    <Link href={hrefLote(l.loteId)}>{l.loteNome}</Link>
                    <span className="texto-suave"> · {l.fornecimentos === 1 ? "1 fornecimento" : `${l.fornecimentos} fornecimentos`}</span>
                  </span>
                  <span className="fa-valor">{moeda(l.custoCentavos)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="fa-nota">Estimado: em cada fornecimento ao lote, o custo dividido pelos animais que estavam nele naquele dia.</p>
          {c.outros.length > 0 ? (
            <>
              <h4 className="fa-subtitulo">Outros custos</h4>
              <ul className="fa-itens-valor">
                {c.outros.map((o) => (
                  <li key={o.lancamentoId}>
                    <span>
                      <Link href={hrefLancamento(o.lancamentoId)}>{o.descricao}</Link>
                      <span className="texto-suave">
                        {" "}
                        · {o.categoria} · {data(o.data)}
                        {o.rateado ? " · parte do lote" : ""}
                      </span>
                    </span>
                    <span className="fa-valor">{moeda(o.valorCentavos)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Painel>
      </div>
    </div>
  );
}
