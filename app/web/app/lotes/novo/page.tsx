import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarOpcoesLotes, exigirAdministrador } from "../../../lib/api.ts";
import { hojeLocal } from "../../../lib/formato.ts";
import FormLote from "../../../components/lotes/FormLote";

export const metadata: Metadata = { title: "Novo lote — Fazenda Horizonte" };

// O servidor busca as opções (locais que recebem animal); o formulário roda no navegador e
// envia JSON para /api/lotes (o Next repassa para a API, que valida tudo).
export default async function NovoLote() {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  // Depende da API e da data de hoje: só roda quando alguém abre.
  await connection();
  const opcoes = await buscarOpcoesLotes();
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href="/lotes" className="link-acao">
          ← Voltar para a lista
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Novo lote</h1>
        <p className="texto-suave">O lote nasce ativo e vazio. Os animais entram pela transferência (na ficha do animal ou no detalhe de outro lote).</p>
      </header>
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
