import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarRelatorio } from "../../../lib/api.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data } from "../../../lib/formato.ts";
import { PERIODOS_RELATORIO, celulaRelatorio, hrefCsv, lerPeriodoRelatorio } from "../../../lib/manejo.ts";
import FiltrosUrl from "../../../components/FiltrosUrl";

export const metadata: Metadata = { title: "Relatório — Fazenda Horizonte" };

const RE_CHAVE = /^[a-z]{3,20}$/;

// Um relatório na tela, com o mesmo conteúdo do CSV. Tabela com rolagem lateral no celular.
export default async function UmRelatorio({ params, searchParams }: { params: Promise<{ chave: string }>; searchParams: Promise<ParametrosUrl> }) {
  const { chave } = await params;
  if (!RE_CHAVE.test(chave)) notFound();
  const periodo = lerPeriodoRelatorio((await searchParams).periodo);
  const r = await buscarRelatorio(chave, periodo);
  if (r && "naoEncontrado" in r) notFound();
  if (r === null) {
    return (
      <div className="pagina">
        <h1>Relatório</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }
  const rel = r.dados;
  const per = rel.periodo ? periodo : null;
  return (
    <div className="pagina pagina-relatorio">
      <p>
        <Link href="/relatorios" className="link-acao">
          ← Voltar para os relatórios
        </Link>
      </p>
      <header className="cabecalho">
        <div className="cabecalho-linha">
          <div className="cabecalho-titulo">
            <h1>{rel.titulo}</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <div className="acoes-cabecalho">
            <a href={hrefCsv(rel.chave, per)} className="botao botao-principal" download>
              Baixar CSV
            </a>
          </div>
        </div>
        <p className="texto-suave">
          {rel.descricao}
          {rel.inicio ? ` De ${data(rel.inicio)} a ${data(rel.fim)}.` : ""}
        </p>
        {rel.periodo ? <FiltrosUrl base={`/relatorios/${rel.chave}`} campos={[{ nome: "periodo", rotulo: "Período", valor: periodo, padrao: "90", opcoes: PERIODOS_RELATORIO }]} /> : null}
      </header>
      <p className="resumo-relatorio">{[`${rel.linhas.length} ${rel.linhas.length === 1 ? "linha" : "linhas"}`, ...rel.resumo].join(" · ")}</p>
      {rel.linhas.length > 0 && rel.colunas.length > 3 ? <p className="dica-rolagem so-estreito">Arraste a tabela para o lado para ver todas as colunas →</p> : null}
      {rel.linhas.length === 0 ? (
        <p className="lista-vazia">Nada no período.</p>
      ) : (
        <div className="tabela-rolavel">
          <table className="tabela-financeiro tabela-relatorio">
            <thead>
              <tr>
                {rel.colunas.map((c) => (
                  <th key={c.chave} scope="col" className={c.tipo === "moeda" || c.tipo === "numero" ? "num" : undefined}>
                    {c.rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rel.linhas.map((l, i) => (
                <tr key={i}>
                  {rel.colunas.map((c) => (
                    <td key={c.chave} className={c.tipo === "moeda" || c.tipo === "numero" ? "num" : undefined}>
                      {celulaRelatorio(l[c.chave], c.tipo)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
