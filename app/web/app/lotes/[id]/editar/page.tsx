import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { buscarLote, buscarOpcoesLotes, exigirAdministrador } from "../../../../lib/api.ts";
import { hojeLocal } from "../../../../lib/formato.ts";
import { hrefLote, idValido } from "../../../../lib/lotes.ts";
import FormLote from "../../../../components/lotes/FormLote";
import CabecalhoForm from "../../../../components/visual/CabecalhoForm";

type Props = { params: Promise<{ id: string }> };

// Título e página pedem o mesmo lote: o fetch tem signal (sem memoização do Next), então cache().
const loteDoId = cache(buscarLote);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idValido((await params).id);
  if (id === null) return { title: NAO_ENCONTRADA };
  const r = await loteDoId(id);
  if (r && "naoEncontrado" in r) return { title: NAO_ENCONTRADA };
  return { title: r ? `Editar ${r.dados.lote.nome} — Lotes — Fazenda Horizonte` : "Editar lote — Fazenda Horizonte" };
}

export default async function EditarLote({ params }: Props) {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  const id = idValido((await params).id);
  if (id === null) notFound();
  const [r, opcoes] = await Promise.all([loteDoId(id), buscarOpcoesLotes()]);
  if (r && "naoEncontrado" in r) notFound();
  const d = r?.dados;

  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Lotes", href: "/lotes" }, { rotulo: d ? d.lote.nome : "Lote", href: hrefLote(id) }, { rotulo: "Editar" }]}
        voltar={{ href: hrefLote(id), rotulo: "Voltar para o lote" }}
        titulo={d ? `Editar lote · ${d.lote.nome}` : "Editar lote"}
        subtitulo="A espécie não muda. O lote só é encerrado quando estiver vazio."
      />
      {d && opcoes ? (
        <FormLote modo="editar" opcoes={opcoes} lote={d.lote} animaisAtivos={d.resumo.animais} hoje={hojeLocal()} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
