import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarOpcoesAnimais, buscarTodosAnimais, exigirAdministrador } from "../../../lib/api.ts";
import { candidatos } from "../../../lib/animais.ts";
import FormAnimal from "../../../components/animais/FormAnimal";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Novo animal — Fazenda Horizonte" };

// Servidor busca as opções e a lista de pais/mães possíveis; o formulário roda no navegador
// e envia JSON para /api/animais (o Next repassa para a API, que valida tudo).
export default async function NovoAnimal() {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  // Sem searchParams nem params, o Next tentaria montar esta página no build; ela depende da
  // API (próximo código, lista de pais), então só roda quando alguém abre.
  await connection();
  const [opcoes, todos] = await Promise.all([buscarOpcoesAnimais(), buscarTodosAnimais()]);
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Animais", href: "/animais" }, { rotulo: "Novo animal" }]}
        voltar={{ href: "/animais", rotulo: "Voltar para a lista" }}
        titulo="Novo animal"
        subtitulo={
          <>
            Cadastro direto de um animal que já está na fazenda (nascimento, transferência ou outro). Compra entra pela{" "}
            <Link href="/animais/entrada" className="link-acao so-admin">
              Nova entrada
            </Link>
            , que lança a despesa no financeiro.
          </>
        }
      />
      {opcoes && todos ? (
        <FormAnimal modo="criar" opcoes={opcoes} candidatos={candidatos(todos.itens)} animal={null} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
