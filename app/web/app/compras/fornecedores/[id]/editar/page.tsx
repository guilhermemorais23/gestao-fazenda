import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarFornecedor } from "../../../../../lib/api.ts";
import { hrefFornecedor } from "../../../../../lib/financeiro.ts";
import { idValido } from "../../../../../lib/lotes.ts";
import FormFornecedor from "../../../../../components/financeiro/FormFornecedor";

export const metadata: Metadata = { title: "Editar fornecedor — Fazenda Horizonte" };

export default async function EditarFornecedor({ params }: { params: Promise<{ id: string }> }) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const r = await buscarFornecedor(id);
  if (r && "naoEncontrado" in r) notFound();
  const d = r?.dados;
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href={hrefFornecedor(id)} className="link-acao">
          ← Voltar para o fornecedor
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Editar fornecedor</h1>
        <p className="texto-suave">O fornecedor nunca é apagado: sem uso, fica inativo.</p>
      </header>
      {d ? (
        <FormFornecedor categorias={d.categorias} limites={d.limites} fornecedor={d.fornecedor} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
