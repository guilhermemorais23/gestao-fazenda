import type { Metadata } from "next";
import { connection } from "next/server";
import { buscarLocais, exigirAdministrador } from "../../../lib/api.ts";
import FormLocal from "../../../components/locais/FormLocal";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Novo local — Fazenda Horizonte" };

// Os tipos e status vêm da API (GET /api/locais); o formulário envia JSON para /api/locais.
export default async function NovoLocal() {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  await connection();
  const lista = await buscarLocais();
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Locais", href: "/locais" }, { rotulo: "Novo local" }]}
        voltar={{ href: "/locais", rotulo: "Voltar para a lista" }}
        titulo="Novo local"
        subtitulo="O local nasce ativo. Capacidade e área são opcionais."
      />
      {lista ? (
        <FormLocal modo="criar" tipos={lista.tipos} status={lista.status} local={null} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
