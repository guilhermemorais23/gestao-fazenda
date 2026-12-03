import type { Metadata } from "next";
import Link from "next/link";
import { buscarOpcoesEstoque } from "../../../lib/api.ts";
import { lerIdDaUrl } from "../../../lib/estoque.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import FormConsumo from "../../../components/estoque/FormConsumo";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Consumo do estoque — Fazenda Horizonte" };

// Consumo/fornecimento por lote (Parte 6, D4): ?produto=1&lote=2 já escolhem produto e lote.
// Baixa o estoque e atribui o custo ao lote, sem despesa nova.
export default async function ConsumoEstoque({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const opcoes = await buscarOpcoesEstoque();
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Manejo", href: "/manejo" }, { rotulo: "Alimentação", href: "/manejo/alimentacao" }, { rotulo: "Registrar consumo" }]}
        voltar={{ href: "/manejo/alimentacao", rotulo: "Voltar para alimentação" }}
        titulo="Registrar consumo"
        subtitulo="Fornecimento de ração ou suplemento a um lote. Baixa o saldo do produto e o custo vai para o lote (dividido pelos animais do dia). Não lança despesa: ela já entrou na compra."
      />
      {opcoes === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : opcoes.produtos.length === 0 || opcoes.lotes.length === 0 ? (
        <p className="aviso" role="status">
          {opcoes.produtos.length === 0 ? "Nenhum produto ativo no estoque." : "Nenhum lote ativo para receber o consumo."}{" "}
          <Link href={opcoes.produtos.length === 0 ? "/estoque/produtos/novo" : "/lotes/novo"}>{opcoes.produtos.length === 0 ? "Cadastrar produto" : "Cadastrar lote"}</Link>
        </p>
      ) : (
        <FormConsumo opcoes={opcoes} produtoInicial={lerIdDaUrl(params.produto)} loteInicial={lerIdDaUrl(params.lote)} />
      )}
    </div>
  );
}
