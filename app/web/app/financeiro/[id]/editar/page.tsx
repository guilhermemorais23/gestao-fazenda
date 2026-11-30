import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarLancamento, buscarOpcoesFinanceiro } from "../../../../lib/api.ts";
import { hrefLancamento } from "../../../../lib/financeiro.ts";
import { idValido } from "../../../../lib/lotes.ts";
import FormLancamento from "../../../../components/financeiro/FormLancamento";

export const metadata: Metadata = { title: "Editar lançamento — Financeiro — Fazenda Horizonte" };

export default async function EditarLancamento({ params }: { params: Promise<{ id: string }> }) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const [r, opcoes] = await Promise.all([buscarLancamento(id), buscarOpcoesFinanceiro()]);
  if (r && "naoEncontrado" in r) notFound();
  const l = r?.dados.lancamento;
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href={hrefLancamento(id)} className="link-acao">
          ← Voltar para o lançamento
        </Link>
      </p>
      <header className="cabecalho">
        <h1>{l?.automatico ? "Atualizar pagamento" : "Editar lançamento"}</h1>
        <p className="texto-suave">
          {l?.automatico
            ? "Este lançamento veio de uma compra ou venda: aqui mudam só o status, o pagamento e a observação."
            : "Para desfazer um lançamento errado, mude o status para Cancelado: ele sai das contas e fica no histórico."}
        </p>
      </header>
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
