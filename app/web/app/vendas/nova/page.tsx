import type { Metadata } from "next";
import { buscarOpcoesVendas } from "../../../lib/api.ts";
import { lerCodigosVenda } from "../../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import FormVenda from "../../../components/financeiro/FormVenda";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Registrar venda — Fazenda Horizonte" };

// Nova venda (Parte 7): ?animais=BOI-001,BOI-002 já marca os animais (vindo da ficha).
export default async function NovaVenda({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const { animais } = await searchParams;
  const opcoes = await buscarOpcoesVendas();
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Vendas", href: "/vendas" }, { rotulo: "Registrar venda" }]}
        voltar={{ href: "/vendas", rotulo: "Voltar para as vendas" }}
        titulo="Registrar venda"
        subtitulo="Um ou vários animais. Tudo ou nada: se um animal não puder ser vendido, nada é gravado."
      />
      {opcoes === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : opcoes.animais.length === 0 ? (
        <p className="aviso" role="status">
          Nenhum animal ativo para vender.
        </p>
      ) : (
        <FormVenda opcoes={opcoes} iniciais={lerCodigosVenda(animais)} />
      )}
    </div>
  );
}
