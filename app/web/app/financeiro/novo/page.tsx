import type { Metadata } from "next";
import Link from "next/link";
import { buscarOpcoesFinanceiro } from "../../../lib/api.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import FormLancamento from "../../../components/financeiro/FormLancamento";

export const metadata: Metadata = { title: "Novo lançamento — Financeiro — Fazenda Horizonte" };

// Lançamento manual (Parte 7): ?tipo=receita já escolhe receita.
export default async function NovoLancamento({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const { tipo } = await searchParams;
  const opcoes = await buscarOpcoesFinanceiro();
  const receita = tipo === "receita";
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href="/financeiro" className="link-acao">
          ← Voltar para o financeiro
        </Link>
      </p>
      <header className="cabecalho">
        <h1>{receita ? "Nova receita" : "Nova despesa"}</h1>
        <p className="texto-suave">Para gastos e entradas que não vêm de compra, venda ou estoque: diesel, mão de obra, veterinário, manutenção, venda de produtos.</p>
      </header>
      {opcoes === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <FormLancamento opcoes={opcoes} lancamento={null} tipoInicial={receita ? "receita" : "despesa"} />
      )}
    </div>
  );
}
