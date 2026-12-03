import type { Metadata } from "next";
import { connection } from "next/server";
import { buscarOpcoesLotes, exigirAdministrador } from "../../../lib/api.ts";
import { hojeLocal } from "../../../lib/formato.ts";
import FormLote from "../../../components/lotes/FormLote";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Novo lote — Fazenda Horizonte" };

// O servidor busca as opções (locais que recebem animal); o formulário roda no navegador e
// envia JSON para /api/lotes (o Next repassa para a API, que valida tudo).
export default async function NovoLote() {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  // Depende da API e da data de hoje: só roda quando alguém abre.
  await connection();
  const opcoes = await buscarOpcoesLotes();
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Lotes", href: "/lotes" }, { rotulo: "Novo lote" }]}
        voltar={{ href: "/lotes", rotulo: "Voltar para a lista" }}
        titulo="Novo lote"
        subtitulo="O lote nasce ativo e vazio. Os animais entram pela transferência (na ficha do animal ou no detalhe de outro lote)."
      />
      {opcoes ? (
        <FormLote modo="criar" opcoes={opcoes} lote={null} animaisAtivos={0} hoje={hojeLocal()} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
