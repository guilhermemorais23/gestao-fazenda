import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarFornecedores } from "../../../../lib/api.ts";
import FormFornecedor from "../../../../components/financeiro/FormFornecedor";

export const metadata: Metadata = { title: "Novo fornecedor — Fazenda Horizonte" };

export default async function NovoFornecedor() {
  await connection();
  const lista = await buscarFornecedores();
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href="/compras" className="link-acao">
          ← Voltar para as compras
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Novo fornecedor</h1>
        <p className="texto-suave">Nome, contato e categoria. CPF/CNPJ é opcional na demo.</p>
      </header>
      {lista === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <FormFornecedor categorias={lista.categorias} limites={lista.limites} fornecedor={null} />
      )}
    </div>
  );
}
