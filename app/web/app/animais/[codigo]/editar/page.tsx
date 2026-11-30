import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { buscarFicha, buscarOpcoesAnimais, buscarTodosAnimais, exigirAdministrador } from "../../../../lib/api.ts";
import { candidatos, codigoValido } from "../../../../lib/animais.ts";
import FormAnimal from "../../../../components/animais/FormAnimal";

type Props = { params: Promise<{ codigo: string }> };

// Título e página pedem a mesma ficha: o fetch tem signal (sem memoização do Next), então cache().
const fichaDoCodigo = cache(buscarFicha);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  if (!codigoValido(codigo)) return { title: NAO_ENCONTRADA };
  const resultado = await fichaDoCodigo(codigo);
  if (resultado && "naoEncontrado" in resultado) return { title: NAO_ENCONTRADA };
  return { title: `Editar ${codigo} — Fazenda Horizonte` };
}

export default async function EditarAnimal({ params }: Props) {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  const { codigo } = await params;
  if (!codigoValido(codigo)) notFound();
  const [resultado, opcoes, todos] = await Promise.all([fichaDoCodigo(codigo), buscarOpcoesAnimais(), buscarTodosAnimais()]);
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
