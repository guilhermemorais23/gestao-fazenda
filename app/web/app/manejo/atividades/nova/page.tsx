import type { Metadata } from "next";
import { connection } from "next/server";
import { buscarOpcoesAtividades } from "../../../../lib/api.ts";
import FormAtividade from "../../../../components/manejo/FormAtividade";
import CabecalhoForm from "../../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Nova atividade — Fazenda Horizonte" };

export default async function NovaAtividade() {
  await connection();
  const opcoes = await buscarOpcoesAtividades();
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Manejo", href: "/manejo" }, { rotulo: "Atividades", href: "/manejo/atividades" }, { rotulo: "Nova atividade" }]}
        voltar={{ href: "/manejo/atividades", rotulo: "Voltar para as atividades" }}
        titulo="Nova atividade"
        subtitulo="O que fazer, quando e quem faz. Lote, local e animal são opcionais."
      />
      {opcoes === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <FormAtividade opcoes={opcoes} />
      )}
    </div>
  );
}
