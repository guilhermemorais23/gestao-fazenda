import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { buscarFornecedor } from "../../../../lib/api.ts";
import { avisoFinanceiroSalvo, hrefFornecedor, hrefLancamento, valorComSinal } from "../../../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../../../lib/filtros.ts";
import { data, moeda } from "../../../../lib/formato.ts";
import { idValido } from "../../../../lib/lotes.ts";
import HistoricoAlteracoes from "../../../../components/HistoricoAlteracoes";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };
export const metadata: Metadata = { title: "Fornecedor — Compras — Fazenda Horizonte" };

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default async function DetalheDoFornecedor({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const busca = await searchParams;
  const r = await buscarFornecedor(id);
  if (r && "naoEncontrado" in r) notFound();
  const salvo = avisoFinanceiroSalvo(busca.salvo);
  const d = r?.dados;
  return (
    <div className="pagina pagina-ficha">
      <p>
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
          <header className="cabecalho">
            <div className="cabecalho-linha">
              <div className="cabecalho-titulo">
                <h1>{d.fornecedor.nome}</h1>
                {d.fornecedor.status === "inativo" ? <span className="etiqueta etiqueta-neutra">Inativo</span> : null}
              </div>
              <div className="acoes-cabecalho">
                <Link href={`${hrefFornecedor(id)}/editar`} className="botao botao-principal">
                  Editar
                </Link>
              </div>
            </div>
            <p className="ficha-sub">{d.fornecedor.categoriaRotulo}</p>
          </header>
          <div className="grade-ficha">
            <section className="bloco" aria-labelledby="t-dados">
              <h2 id="t-dados">Dados</h2>
              <dl className="lista-dados">
                <Dado rotulo="CPF/CNPJ">{d.fornecedor.documento ?? "—"}</Dado>
                <Dado rotulo="Contato">{d.fornecedor.contato ?? "—"}</Dado>
                <Dado rotulo="Telefone">{d.fornecedor.telefone ?? "—"}</Dado>
                <Dado rotulo="E-mail">{d.fornecedor.email ?? "—"}</Dado>
                <Dado rotulo="Compras">
                  <span className="valor-dado">{moeda(d.totais.comprasCentavos)}</span>
                </Dado>
              </dl>
              {d.fornecedor.observacoes ? (
                <div className="observacoes">
                  <h3>Observações</h3>
                  <p>{d.fornecedor.observacoes}</p>
                </div>
              ) : null}
            </section>
            <section className="bloco" aria-labelledby="t-hist">
              <h2 id="t-hist">Histórico de alterações</h2>
              <HistoricoAlteracoes registros={d.auditoria} formatar={(_c, v) => (v === null || v === undefined || v === "" ? "—" : String(v))} vazio="Nenhuma alteração registrada. O cadastro veio dos dados fictícios da demo." />
            </section>
          </div>
          <section className="bloco" aria-labelledby="t-compras">
            <h2 id="t-compras">Compras deste fornecedor</h2>
            {d.compras.length === 0 ? (
              <p className="lista-vazia">Nenhuma compra com este nome de fornecedor.</p>
            ) : (
              <ul className="lista">
                {d.compras.map((c) => (
                  <li key={c.id} className="item-linha">
                    <span>
                      {data(c.data)} · <Link href={c.href}>{c.descricao}</Link>
                    </span>
                    <span className="valor-dado">{moeda(c.valorCentavos)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="bloco" aria-labelledby="t-lanc">
            <h2 id="t-lanc">Lançamentos no financeiro</h2>
            {d.lancamentos.length === 0 ? (
              <p className="lista-vazia">Nenhum lançamento com este fornecedor.</p>
            ) : (
              <ul className="lista">
                {d.lancamentos.map((l) => (
                  <li key={l.id} className="item-linha">
                    <span>
                      {data(l.data)} · <Link href={hrefLancamento(l.id)}>{l.descricao}</Link>
                      <span className="texto-suave"> · {l.statusRotulo}</span>
                    </span>
                    <span className={`valor-dado valor-${l.tipo}`}>{valorComSinal(l.tipo, l.valorCentavos)}</span>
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
