import type { Metadata } from "next";
import Link from "next/link";
import { buscarOpcoesEstoque, exigirAdministrador } from "../../../lib/api.ts";
import { lerIdDaUrl } from "../../../lib/estoque.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import FormEntradaEstoque from "../../../components/estoque/FormEntradaEstoque";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Entrada no estoque — Fazenda Horizonte" };

// Entrada por compra (Parte 6): ?produto=3 já escolhe o produto. Grava a entrada e UMA despesa.
export default async function EntradaEstoque({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  const params = await searchParams;
  const opcoes = await buscarOpcoesEstoque();
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Estoque", href: "/estoque" }, { rotulo: "Entrada no estoque" }]}
        voltar={{ href: "/estoque", rotulo: "Voltar para o estoque" }}
        titulo="Entrada no estoque"
        subtitulo="Compra de ração, suplemento ou insumo. Soma no saldo do produto e lança uma única despesa no financeiro com o total da compra."
      />
      {opcoes === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : opcoes.produtos.length === 0 ? (
        <p className="aviso" role="status">
          Nenhum produto ativo. <Link href="/estoque/produtos/novo">Cadastre um produto</Link> antes.
        </p>
      ) : (
        <FormEntradaEstoque opcoes={opcoes} produtoInicial={lerIdDaUrl(params.produto)} />
      )}
    </div>
  );
}
