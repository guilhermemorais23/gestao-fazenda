import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarFicha, buscarOpcoesAnimais, buscarTodosAnimais } from "../../../../lib/api.ts";
import { candidatos, codigoValido } from "../../../../lib/animais.ts";
import FormAnimal from "../../../../components/animais/FormAnimal";

type Props = { params: Promise<{ codigo: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  return { title: codigoValido(codigo) ? `Editar ${codigo} — Fazenda Horizonte` : "Página não encontrada" };
}

export default async function EditarAnimal({ params }: Props) {
  const { codigo } = await params;
  if (!codigoValido(codigo)) notFound();
  const [resultado, opcoes, todos] = await Promise.all([buscarFicha(codigo), buscarOpcoesAnimais(), buscarTodosAnimais()]);
  if (resultado && "naoEncontrado" in resultado) notFound();
  const voltar = `/animais/${encodeURIComponent(codigo)}`;
  const animal = resultado?.dados.animal;

  return (
    <div className="pagina pagina-form">
      <p>
        <Link href={voltar} className="link-acao">
          ← Voltar para a ficha
        </Link>
      </p>
      <header className="cabecalho">
        <h1>
          Editar {codigo}
          {animal?.nome ? <span className="ficha-nome"> · {animal.nome}</span> : null}
        </h1>
        <p className="texto-suave">Espécie, origem, data de entrada, lote e local aparecem só para leitura, com o motivo.</p>
      </header>
      {animal && opcoes && todos ? (
        <FormAnimal modo="editar" opcoes={opcoes} candidatos={candidatos(todos.itens)} animal={animal} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
