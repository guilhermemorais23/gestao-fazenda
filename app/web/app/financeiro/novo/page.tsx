import type { Metadata } from "next";
import { buscarOpcoesFinanceiro } from "../../../lib/api.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import FormLancamento from "../../../components/financeiro/FormLancamento";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Novo lançamento — Financeiro — Fazenda Horizonte" };

// Lançamento manual (Parte 7): ?tipo=receita já escolhe receita.
export default async function NovoLancamento({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const { tipo } = await searchParams;
  const opcoes = await buscarOpcoesFinanceiro();
  const receita = tipo === "receita";
  const titulo = receita ? "Nova receita" : "Nova despesa";
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Financeiro", href: "/financeiro" }, { rotulo: titulo }]}
        voltar={{ href: "/financeiro", rotulo: "Voltar para o financeiro" }}
        titulo={titulo}
        subtitulo="Para gastos e entradas que não vêm de compra, venda ou estoque: diesel, mão de obra, veterinário, manutenção, venda de produtos."
      />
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
