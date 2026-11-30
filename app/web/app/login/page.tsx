import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { buscarSessao } from "../../lib/api.ts";
import { destinoDoLogin } from "../../lib/menu.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import FormLogin from "../../components/FormLogin";

export const metadata: Metadata = { title: "Entrar — Fazenda Horizonte" };

// Login da demo (Parte 8). Quem já está logado vai direto para onde ia.
export default async function Login({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const volta = destinoDoLogin((await searchParams).volta);
  if (await buscarSessao()) redirect(volta);
  return (
    <div className="pagina-login">
      <div className="cartao-login">
        <p className="marca">Fazenda Horizonte</p>
        <h1>Entrar</h1>
        <p className="texto-suave">Demonstração com dados fictícios.</p>
        <FormLogin volta={volta} />
        <section className="contas-demo" aria-labelledby="t-contas">
          <h2 id="t-contas">Contas da demonstração</h2>
          <ul>
            <li>
              <strong>Administrador</strong>: usuário <code>admin</code>, senha <code>fazenda-admin</code>. Vê tudo, inclusive o financeiro.
            </li>
            <li>
              <strong>Campo/Operador</strong>: usuário <code>campo</code>, senha <code>fazenda-campo</code>. Registra pesagem, alimentação, manejo,
              atividades e o próprio ponto; não vê financeiro, compras, vendas nem equipe.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
