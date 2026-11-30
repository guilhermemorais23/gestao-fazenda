import type { Metadata } from "next";
import Link from "next/link";
import { buscarSessao } from "../../lib/api.ts";

export const metadata: Metadata = { title: "Sem acesso — Fazenda Horizonte" };

// Perfil sem permissão (403 da API): explica e oferece o caminho de volta.
export default async function SemAcesso() {
  const s = await buscarSessao();
  return (
    <div className="pagina">
      <h1>Sem acesso a esta tela</h1>
      <p>
        {s ? `O perfil ${s.usuario.perfil === "campo" ? "Campo/Operador" : "Administrador"} não tem acesso a esta função.` : "Entre com um usuário que tenha acesso."} Na demonstração, financeiro, compras, vendas e equipe
        ficam só com o Administrador.
      </p>
      <p>
        <Link href="/" className="link-acao">
          ← Voltar para a visão geral
        </Link>
      </p>
    </div>
  );
}
