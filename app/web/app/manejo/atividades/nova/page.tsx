import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarOpcoesAtividades } from "../../../../lib/api.ts";
import FormAtividade from "../../../../components/manejo/FormAtividade";

export const metadata: Metadata = { title: "Nova atividade — Fazenda Horizonte" };

export default async function NovaAtividade() {
  await connection();
  const opcoes = await buscarOpcoesAtividades();
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href="/manejo/atividades" className="link-acao">
          ← Voltar para as atividades
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Nova atividade</h1>
        <p className="texto-suave">O que fazer, quando e quem faz. Lote, local e animal são opcionais.</p>
      </header>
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
