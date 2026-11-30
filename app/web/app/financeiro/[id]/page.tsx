import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { ReactNode } from "react";
import { buscarLancamento } from "../../../lib/api.ts";
import { avisoFinanceiroSalvo, hrefLancamento, valorComSinal } from "../../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, moeda } from "../../../lib/formato.ts";
import { hrefLote, idValido } from "../../../lib/lotes.ts";
import HistoricoAlteracoes from "../../../components/HistoricoAlteracoes";
import EtiquetaLancamento from "../../../components/financeiro/EtiquetaLancamento";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

const lancamentoDoId = cache(buscarLancamento);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idValido((await params).id);
  if (id === null) return { title: NAO_ENCONTRADA };
  const r = await lancamentoDoId(id);
  if (r && "naoEncontrado" in r) return { title: NAO_ENCONTRADA };
  return { title: `Lançamento ${id} — Financeiro — Fazenda Horizonte` };
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const formatar = (campo: string, valor: unknown): string => {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (campo === "valorCentavos" && typeof valor === "number") return moeda(valor);
  if ((campo === "dataCompetencia" || campo === "dataPagamento") && typeof valor === "string") return data(valor);
  return String(valor);
};

// Detalhe do lançamento: valores, de onde veio (compra, venda, manual), pagamento e histórico.
export default async function DetalheDoLancamento({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const busca = await searchParams;
  const r = await lancamentoDoId(id);
  if (r && "naoEncontrado" in r) notFound();
  const salvo = avisoFinanceiroSalvo(busca.salvo);

  return (
    <div className="pagina pagina-ficha">
      <p>
        <Link href="/financeiro" className="link-acao">
          ← Voltar para o financeiro
        </Link>
      </p>
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      {r === null ? (
        <>
          <h1>Lançamento {id}</h1>
          <p className="aviso aviso-erro" role="alert">
            Não foi possível carregar os dados da demo. A API está ligada?
          </p>
        </>
      ) : (
        (() => {
          const l = r.dados.lancamento;
          return (
            <>
              <header className="cabecalho">
                <div className="cabecalho-linha">
                  <div className="cabecalho-titulo">
                    <h1>{l.descricao}</h1>
                    <EtiquetaLancamento l={l} />
                  </div>
                  <div className="acoes-cabecalho">
                    <Link href={`${hrefLancamento(l.id)}/editar`} className="botao botao-principal">
                      {l.automatico ? "Atualizar pagamento" : "Editar ou cancelar"}
                    </Link>
                  </div>
                </div>
                <p className="ficha-sub">
                  {l.tipo === "receita" ? "Receita" : "Despesa"} · {l.categoria} · <span className={`valor-dado valor-${l.tipo}`}>{valorComSinal(l.tipo, l.valorCentavos)}</span>
                </p>
              </header>
              <div className="grade-ficha">
                <section className="bloco" aria-labelledby="t-dados">
                  <h2 id="t-dados">Dados do lançamento</h2>
                  <dl className="lista-dados">
                    <Dado rotulo="Valor">
                      <span className="valor-dado">{moeda(l.valorCentavos)}</span>
                    </Dado>
                    <Dado rotulo="Competência">{data(l.dataCompetencia)}</Dado>
                    <Dado rotulo="Status">{l.statusRotulo}</Dado>
                    <Dado rotulo="Pagamento">{l.dataPagamento ? data(l.dataPagamento) : "—"}</Dado>
                    <Dado rotulo="Forma">{l.formaPagamentoRotulo ?? "—"}</Dado>
                    <Dado rotulo={l.tipo === "receita" ? "Cliente" : "Fornecedor"}>{l.contraparte ?? "—"}</Dado>
                    <Dado rotulo="Origem">{l.origem.href ? <Link href={l.origem.href}>{l.origem.rotulo}</Link> : l.origem.rotulo}</Dado>
                    <Dado rotulo="Animal/lote">
                      {l.animalCodigo ? (
                        <Link href={`/animais/${encodeURIComponent(l.animalCodigo)}`}>{l.animalCodigo}</Link>
                      ) : l.loteId && l.loteNome ? (
                        <Link href={hrefLote(l.loteId)}>{l.loteNome}</Link>
                      ) : (
                        "—"
                      )}
                    </Dado>
                    <Dado rotulo="Registrado por">{l.usuario}</Dado>
                  </dl>
                  {l.observacao ? (
                    <div className="observacoes">
                      <h3>Observação</h3>
                      <p>{l.observacao}</p>
                    </div>
                  ) : null}
                  {l.automatico ? (
                    <p className="bloco-nota">Criado automaticamente pela operação de origem: valor e data mudam só lá. Aqui mudam o status e o pagamento.</p>
                  ) : (
                    <p className="bloco-nota">Nada é apagado: o lançamento errado é cancelado, sai das contas e continua aqui.</p>
                  )}
                </section>
                <section className="bloco" aria-labelledby="t-hist">
                  <h2 id="t-hist">Histórico de alterações</h2>
                  <HistoricoAlteracoes registros={r.dados.auditoria} formatar={formatar} vazio="Nenhuma alteração registrada. O lançamento veio dos dados fictícios da demo ou da operação de origem." />
                </section>
              </div>
            </>
          );
        })()
      )}
    </div>
  );
}
