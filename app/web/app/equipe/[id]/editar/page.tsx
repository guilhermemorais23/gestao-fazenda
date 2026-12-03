import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buscarEquipe, buscarFuncionario } from "../../../../lib/api.ts";
import { idValido } from "../../../../lib/lotes.ts";
import { hrefFuncionario } from "../../../../lib/manejo.ts";
import FormFuncionario from "../../../../components/equipe/FormFuncionario";
import CabecalhoForm from "../../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Editar funcionário — Fazenda Horizonte" };

export default async function EditarFuncionario({ params }: { params: Promise<{ id: string }> }) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const [r, e] = await Promise.all([buscarFuncionario(id), buscarEquipe()]);
  if (r && "naoEncontrado" in r) notFound();
  const nome = r ? r.dados.funcionario.nome : null;
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Equipe", href: "/equipe" }, { rotulo: nome ?? "Funcionário", href: hrefFuncionario(id) }, { rotulo: "Editar" }]}
        voltar={{ href: hrefFuncionario(id), rotulo: "Voltar para o funcionário" }}
        titulo={`Editar ${nome ?? "funcionário"}`}
      />
      {r === null || e === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <FormFuncionario perfis={e.perfis} limites={e.limites} hoje={e.hoje} funcionario={r.dados.funcionario} />
      )}
    </div>
  );
}
