import type { Metadata } from "next";
import Link from "next/link";
import { buscarOpcoesVendas } from "../../../lib/api.ts";
import { lerCodigosVenda } from "../../../lib/financeiro.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import FormVenda from "../../../components/financeiro/FormVenda";

export const metadata: Metadata = { title: "Registrar venda — Fazenda Horizonte" };

// Nova venda (Parte 7): ?animais=BOI-001,BOI-002 já marca os animais (vindo da ficha).
export default async function NovaVenda({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const { animais } = await searchParams;
  const opcoes = await buscarOpcoesVendas();
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href="/vendas" className="link-acao">
          ← Voltar para as vendas
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Registrar venda</h1>
        <p className="texto-suave">Um ou vários animais. Tudo ou nada: se um animal não puder ser vendido, nada é gravado.</p>
      </header>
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
