import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarEquipe, buscarFuncionario } from "../../../../lib/api.ts";
import { idValido } from "../../../../lib/lotes.ts";
import FormFuncionario from "../../../../components/equipe/FormFuncionario";

export const metadata: Metadata = { title: "Editar funcionário — Fazenda Horizonte" };

export default async function EditarFuncionario({ params }: { params: Promise<{ id: string }> }) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const [r, e] = await Promise.all([buscarFuncionario(id), buscarEquipe()]);
  if (r && "naoEncontrado" in r) notFound();
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href={`/equipe/${id}`} className="link-acao">
          ← Voltar para o funcionário
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Editar {r ? r.dados.funcionario.nome : "funcionário"}</h1>
      </header>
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
