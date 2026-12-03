import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarOpcoesAnimais, exigirAdministrador } from "../../../lib/api.ts";
import { hojeLocal } from "../../../lib/formato.ts";
import ImportarAnimais from "../../../components/animais/ImportarAnimais";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Importar animais — Fazenda Horizonte" };

// Importar por CSV (só administrador, como o cadastro). O arquivo é lido e conferido no
// navegador; ao confirmar, cada linha válida vai para o MESMO POST /api/animais do
// "Cadastrar animal", uma por vez, e a API confere tudo de novo. Sem endpoint novo.
export default async function Importar() {
  await exigirAdministrador();
  await connection();
  const opcoes = await buscarOpcoesAnimais();
  return (
    <div className="pagina pagina-form pagina-importar vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Animais", href: "/animais" }, { rotulo: "Importar animais" }]}
        voltar={{ href: "/animais", rotulo: "Voltar para a lista" }}
        titulo="Importar animais"
        subtitulo={
          <>
            Cadastre vários animais de uma vez com um arquivo CSV. Vale para nascimento, transferência ou outro; compra entra pela{" "}
            <Link href="/animais/entrada" className="link-acao">
              Nova entrada
            </Link>
            , que lança a despesa no financeiro.
          </>
        }
      />
      {opcoes ? (
        <ImportarAnimais opcoes={opcoes} hoje={hojeLocal()} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
