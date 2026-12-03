import type { Metadata } from "next";
import { connection } from "next/server";
import { buscarFornecedores } from "../../../../lib/api.ts";
import FormFornecedor from "../../../../components/financeiro/FormFornecedor";
import CabecalhoForm from "../../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Novo fornecedor — Fazenda Horizonte" };

export default async function NovoFornecedor() {
  await connection();
  const lista = await buscarFornecedores();
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Compras", href: "/compras" }, { rotulo: "Novo fornecedor" }]}
        voltar={{ href: "/compras", rotulo: "Voltar para as compras" }}
        titulo="Novo fornecedor"
        subtitulo="Nome, contato e categoria. CPF/CNPJ é opcional na demo."
      />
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
