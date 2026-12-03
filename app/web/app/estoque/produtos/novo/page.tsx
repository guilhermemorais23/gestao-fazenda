import type { Metadata } from "next";
import { connection } from "next/server";
import { buscarOpcoesEstoque, exigirAdministrador } from "../../../../lib/api.ts";
import FormProduto from "../../../../components/estoque/FormProduto";
import CabecalhoForm from "../../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Novo produto — Estoque — Fazenda Horizonte" };

// Novo produto (Parte 6). O produto nasce ativo e com saldo zero; o saldo vem das entradas.
export default async function NovoProduto() {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  await connection();
  const opcoes = await buscarOpcoesEstoque();
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Estoque", href: "/estoque" }, { rotulo: "Novo produto" }]}
        voltar={{ href: "/estoque", rotulo: "Voltar para o estoque" }}
        titulo="Novo produto"
        subtitulo="Ração, suplemento, sal mineral ou outro insumo. O saldo começa em zero e sobe com as entradas por compra."
      />
      {opcoes ? (
        <FormProduto modo="criar" opcoes={opcoes} produto={null} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
