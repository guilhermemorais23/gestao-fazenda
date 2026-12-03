import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buscarLote, buscarOpcoesPesagens } from "../../../../lib/api.ts";
import { ROTULO_ESPECIE, contagemAnimais } from "../../../../lib/animais.ts";
import { hrefLote, idValido } from "../../../../lib/lotes.ts";
import FormPesagem from "../../../../components/pesagens/FormPesagem";
import CabecalhoForm from "../../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Pesar lote — Fazenda Horizonte" };

type Props = { params: Promise<{ id: string }> };

// /lotes/[id]/pesar: uma data em comum e um campo de peso por animal ativo do lote (vazio = não
// pesado). Tudo ou nada: se um peso for recusado, nada é gravado e a linha do animal mostra o erro.
export default async function PesarLote({ params }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const [r, opcoes] = await Promise.all([buscarLote(id), buscarOpcoesPesagens()]);
  if (r && "naoEncontrado" in r) notFound();
  const voltar = { href: hrefLote(id), rotulo: "Voltar para o lote" };

  if (r === null || opcoes === null) {
    return (
      <div className="pagina pagina-form vn-form">
        <CabecalhoForm trilha={[{ rotulo: "Lotes", href: "/lotes" }, { rotulo: "Lote", href: voltar.href }, { rotulo: "Pesar lote" }]} voltar={voltar} titulo="Pesar lote" />
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }

  const { lote, animais } = r.dados;
  const limite = opcoes.limites.itens;
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Lotes", href: "/lotes" }, { rotulo: lote.nome, href: voltar.href }, { rotulo: "Pesar lote" }]}
        voltar={voltar}
        titulo={`Pesar lote ${lote.nome}`}
        subtitulo={`${ROTULO_ESPECIE[lote.especie]} · ${contagemAnimais(animais.length)} ativos. Uma data para todos e um peso por animal; deixe vazio quem não foi pesado. Se um peso for recusado, nada é gravado.`}
      />

      {lote.status !== "ativo" ? (
        <p className="aviso aviso-suave" role="status">
          Lote encerrado: não tem animais para pesar.
        </p>
      ) : animais.length === 0 ? (
        <p className="aviso aviso-suave" role="status">
          Este lote não tem animais ativos.
        </p>
      ) : (
        <>
          {animais.length > limite ? (
            <p className="aviso aviso-suave" role="status">
              Até {limite} pesagens por envio. Preencha no máximo {limite} pesos e registre em partes.
            </p>
          ) : null}
          <FormPesagem
            modo="lote"
            animais={animais.map((a) => ({
              codigo: a.codigo,
              nome: a.nome,
              categoria: a.categoria,
              pesoAtualKg: a.pesoAtualKg,
              dataUltimaPesagem: a.dataUltimaPesagem,
            }))}
            tipos={opcoes.tipos}
            tipoPadrao={opcoes.tipoPadrao}
            hoje={opcoes.hoje}
            pesoMaxKg={opcoes.limites.pesoMaxKgPorEspecie[lote.especie] ?? null}
            voltar={voltar}
          />
        </>
      )}
    </div>
  );
}
