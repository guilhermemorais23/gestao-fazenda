import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { buscarFornecedor } from "../../../../lib/api.ts";
import { avisoFinanceiroSalvo, hrefFornecedor, hrefLancamento, valorComSinal } from "../../../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../../../lib/filtros.ts";
import { data, moeda, numero } from "../../../../lib/formato.ts";
import { idValido } from "../../../../lib/lotes.ts";
import HistoricoAlteracoes from "../../../../components/HistoricoAlteracoes";
import Icone from "../../../../components/Icone";
import CardIndicador from "../../../../components/visual/CardIndicador";
import Trilha from "../../../../components/visual/Trilha";
import "../../../animais/[codigo]/ficha.css";
import "../../compras.css";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };
export const metadata: Metadata = { title: "Fornecedor — Compras — Fazenda Horizonte" };

const TRILHA = [{ rotulo: "Compras", href: "/compras" }, { rotulo: "Fornecedor" }];

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="fa-dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// Ficha do fornecedor no visual novo (Parte 12): trilha, cabeçalho, cards e painéis. Mesmos dados
// e a mesma ação (Editar) de antes. Nome, contato e observações vêm do usuário: sempre texto.
export default async function DetalheDoFornecedor({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const busca = await searchParams;
  const r = await buscarFornecedor(id);
  if (r && "naoEncontrado" in r) notFound();
  const salvo = avisoFinanceiroSalvo(busca.salvo);
  const d = r?.dados;
  return (
    <div className="pagina fa-pagina cmp-ficha">
      <Trilha itens={TRILHA} />
      <p className="fa-voltar">
        <Link href="/compras" className="link-acao">
          ← Voltar para as compras
        </Link>
      </p>
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      {!d ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <header className="fa-topo">
            <div className="fa-foto cmp-ficha-icone" aria-hidden="true">
              <Icone nome="estoque" tamanho={52} />
            </div>
            <div className="fa-identidade">
              <div className="fa-titulo">
                <h1>{d.fornecedor.nome}</h1>
                {d.fornecedor.status === "inativo" ? <span className="etiqueta etiqueta-neutra">Inativo</span> : <span className="fa-etiqueta-categoria">Ativo</span>}
              </div>
              <p className="fa-nome">{d.fornecedor.categoriaRotulo}</p>
            </div>
            <div className="fa-acoes">
              <Link href={`${hrefFornecedor(id)}/editar`} className="botao botao-principal fa-editar">
                <Icone nome="lapis" tamanho={16} /> Editar
              </Link>
            </div>
          </header>

          <section className="cmp-cards-ficha" aria-label="Indicadores do fornecedor">
            <CardIndicador
              icone="dinheiro"
              tom="verde"
              titulo="Compras"
              valor={moeda(d.totais.comprasCentavos)}
              sub={d.compras.length === 1 ? "1 compra" : `${numero(d.compras.length)} compras`}
            />
            <CardIndicador
              icone="relatorio"
              tom="azul"
              titulo="Lançamentos no financeiro"
              valor={moeda(d.totais.lancamentosCentavos)}
              sub={d.lancamentos.length === 1 ? "1 lançamento" : `${numero(d.lancamentos.length)} lançamentos`}
            />
            <CardIndicador
              icone="calendario"
              tom="amarelo"
              titulo="Última compra"
              valor={d.compras.length ? data(d.compras.reduce((m, c) => (c.data > m ? c.data : m), d.compras[0].data)) : "—"}
              sub={d.compras.length ? "Data da compra mais recente" : "Sem compras"}
            />
          </section>

          <div className="fa-linha-1">
            <div className="fa-coluna">
              <section className="vg-painel" aria-labelledby="t-dados">
                <h2 id="t-dados">Dados</h2>
                <dl className="fa-dados">
                  <Dado rotulo="CPF/CNPJ">{d.fornecedor.documento ?? "—"}</Dado>
                  <Dado rotulo="Contato">{d.fornecedor.contato ?? "—"}</Dado>
                  <Dado rotulo="Telefone">{d.fornecedor.telefone ?? "—"}</Dado>
                  <Dado rotulo="E-mail">{d.fornecedor.email ?? "—"}</Dado>
                  <Dado rotulo="Categoria">{d.fornecedor.categoriaRotulo}</Dado>
                  <Dado rotulo="Compras">
                    <span className="valor-dado">{moeda(d.totais.comprasCentavos)}</span>
                  </Dado>
                </dl>
                {d.fornecedor.observacoes ? (
                  <>
                    <h3>Observações</h3>
                    <p className="fa-observacao">{d.fornecedor.observacoes}</p>
                  </>
                ) : null}
              </section>
              <section className="vg-painel" aria-labelledby="t-hist">
                <h2 id="t-hist">Histórico de alterações</h2>
                <HistoricoAlteracoes registros={d.auditoria} formatar={(_c, v) => (v === null || v === undefined || v === "" ? "—" : String(v))} vazio="Nenhuma alteração registrada. O cadastro veio dos dados fictícios da demo." />
              </section>
            </div>

            <div className="fa-coluna">
              <section className="vg-painel" aria-labelledby="t-compras">
                <h2 id="t-compras">Compras deste fornecedor</h2>
                {d.compras.length === 0 ? (
                  <p className="fa-vazio">Nenhuma compra com este nome de fornecedor.</p>
                ) : (
                  <ul className="cmp-itens">
                    {d.compras.map((c) => (
                      <li key={c.id}>
                        <span>
                          <time dateTime={c.data} className="cmp-data">
                            {data(c.data)}
                          </time>
                          <Link href={c.href}>{c.descricao}</Link>
                        </span>
                        <span className="valor-dado">{moeda(c.valorCentavos)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="vg-painel" aria-labelledby="t-lanc">
                <h2 id="t-lanc">Lançamentos no financeiro</h2>
                {d.lancamentos.length === 0 ? (
                  <p className="fa-vazio">Nenhum lançamento com este fornecedor.</p>
                ) : (
                  <ul className="cmp-itens">
                    {d.lancamentos.map((l) => (
                      <li key={l.id}>
                        <span>
                          <time dateTime={l.data} className="cmp-data">
                            {data(l.data)}
                          </time>
                          <Link href={hrefLancamento(l.id)}>{l.descricao}</Link>
                          <span className="texto-suave"> · {l.statusRotulo}</span>
                        </span>
                        <span className={`valor-dado valor-${l.tipo}`}>{valorComSinal(l.tipo, l.valorCentavos)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
