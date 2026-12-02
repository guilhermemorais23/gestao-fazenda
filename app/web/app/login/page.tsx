import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { buscarSessao } from "../../lib/api.ts";
import { AVISO_LOGIN_SERVIDOR, contasDaTela, emProducao } from "../../lib/ambiente.ts";
import { destinoDoLogin } from "../../lib/menu.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import FormLogin from "../../components/FormLogin";

export const metadata: Metadata = { title: "Entrar — Fazenda Horizonte" };

// Login da demo (Parte 8). Quem já está logado vai direto para onde ia.
// No servidor (FAZENDA_PRODUCAO=sim, Parte 10) as senhas de demo não aparecem: lá valem as do ambiente.
export default async function Login({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const producao = emProducao();
  const volta = destinoDoLogin((await searchParams).volta);
  if (await buscarSessao()) redirect(volta);
  const [admin, campo] = contasDaTela(producao);
  return (
    <div className="pagina-login">
      <div className="cartao-login">
        <p className="marca">Fazenda Horizonte</p>
        <h1>Entrar</h1>
        <p className="texto-suave">Demonstração com dados fictícios.</p>
        <FormLogin volta={volta} />
        {producao ? (
          <p className="texto-suave">{AVISO_LOGIN_SERVIDOR}</p>
        ) : (
          <section className="contas-demo" aria-labelledby="t-contas">
            <h2 id="t-contas">Contas da demonstração</h2>
            <ul>
              <li>
                <strong>{admin.perfil}</strong>: usuário <code>{admin.login}</code>, senha <code>{admin.senha}</code>. Vê tudo, inclusive o financeiro.
              </li>
              <li>
                <strong>{campo.perfil}</strong>: usuário <code>{campo.login}</code>, senha <code>{campo.senha}</code>. Registra pesagem, alimentação, manejo,
                atividades e o próprio ponto; não vê financeiro, compras, vendas nem equipe.
              </li>
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
