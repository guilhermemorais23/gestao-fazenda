import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarOpcoesEntradas, exigirAdministrador } from "../../../lib/api.ts";
import { hojeLocal } from "../../../lib/formato.ts";
import FormEntrada from "../../../components/entradas/FormEntrada";

export const metadata: Metadata = { title: "Nova entrada — Fazenda Horizonte" };

// Nova entrada (Parte 5): compra, nascimento ou transferência de outra fazenda, de um animal ou
// de um grupo. O servidor busca as opções; o formulário envia JSON para /api/entradas, que grava
// tudo ou nada e, se for compra, lança uma única despesa.
export default async function NovaEntrada() {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  // Depende da API (lotes, locais, próximo código): só roda quando alguém abre, não no build.
  await connection();
  const opcoes = await buscarOpcoesEntradas();
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href="/animais" className="link-acao">
          ← Voltar para a lista
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Nova entrada</h1>
        <p className="texto-suave">
          Compra, nascimento ou transferência de outra fazenda, de um animal ou de vários de uma vez. A compra lança uma única despesa no financeiro, repartida
          por igual entre os animais. Se uma linha tiver problema, nada é gravado.
        </p>
      </header>
      {opcoes ? (
        <FormEntrada opcoes={opcoes} hoje={hojeLocal()} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
