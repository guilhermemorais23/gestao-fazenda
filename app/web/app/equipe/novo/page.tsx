import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarEquipe } from "../../../lib/api.ts";
import FormFuncionario from "../../../components/equipe/FormFuncionario";

export const metadata: Metadata = { title: "Cadastrar funcionário — Fazenda Horizonte" };

export default async function NovoFuncionario() {
  await connection();
  const e = await buscarEquipe();
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href="/equipe" className="link-acao">
          ← Voltar para a equipe
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Cadastrar funcionário</h1>
        <p className="texto-suave">Nome, função, contato e perfil de acesso.</p>
      </header>
      {e === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <FormFuncionario perfis={e.perfis} limites={e.limites} hoje={e.hoje} funcionario={null} />
      )}
    </div>
  );
}
