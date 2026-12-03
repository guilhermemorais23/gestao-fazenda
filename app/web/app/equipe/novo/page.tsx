import type { Metadata } from "next";
import { connection } from "next/server";
import { buscarEquipe } from "../../../lib/api.ts";
import FormFuncionario from "../../../components/equipe/FormFuncionario";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Cadastrar funcionário — Fazenda Horizonte" };

export default async function NovoFuncionario() {
  await connection();
  const e = await buscarEquipe();
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Equipe", href: "/equipe" }, { rotulo: "Cadastrar funcionário" }]}
        voltar={{ href: "/equipe", rotulo: "Voltar para a equipe" }}
        titulo="Cadastrar funcionário"
        subtitulo="Nome, função, contato e perfil de acesso."
      />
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
