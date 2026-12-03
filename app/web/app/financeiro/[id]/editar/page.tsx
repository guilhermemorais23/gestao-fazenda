import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buscarLancamento, buscarOpcoesFinanceiro } from "../../../../lib/api.ts";
import { hrefLancamento } from "../../../../lib/financeiro.ts";
import { idValido } from "../../../../lib/lotes.ts";
import FormLancamento from "../../../../components/financeiro/FormLancamento";
import CabecalhoForm from "../../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Editar lançamento — Financeiro — Fazenda Horizonte" };

export default async function EditarLancamento({ params }: { params: Promise<{ id: string }> }) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const [r, opcoes] = await Promise.all([buscarLancamento(id), buscarOpcoesFinanceiro()]);
  if (r && "naoEncontrado" in r) notFound();
  const l = r?.dados.lancamento;
  const titulo = l?.automatico ? "Atualizar pagamento" : "Editar lançamento";
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Financeiro", href: "/financeiro" }, { rotulo: "Lançamento", href: hrefLancamento(id) }, { rotulo: titulo }]}
        voltar={{ href: hrefLancamento(id), rotulo: "Voltar para o lançamento" }}
        titulo={titulo}
        subtitulo={
          l?.automatico
            ? "Este lançamento veio de uma compra ou venda: aqui mudam só o status, o pagamento e a observação."
            : "Para desfazer um lançamento errado, mude o status para Cancelado: ele sai das contas e fica no histórico."
        }
      />
      {l && opcoes ? (
        <FormLancamento opcoes={opcoes} lancamento={l} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
