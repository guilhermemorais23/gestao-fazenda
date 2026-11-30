import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarLocais, exigirAdministrador } from "../../../lib/api.ts";
import FormLocal from "../../../components/locais/FormLocal";

export const metadata: Metadata = { title: "Novo local — Fazenda Horizonte" };

// Os tipos e status vêm da API (GET /api/locais); o formulário envia JSON para /api/locais.
export default async function NovoLocal() {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  await connection();
  const lista = await buscarLocais();
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href="/locais" className="link-acao">
          ← Voltar para a lista
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Novo local</h1>
        <p className="texto-suave">O local nasce ativo. Capacidade e área são opcionais.</p>
      </header>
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
