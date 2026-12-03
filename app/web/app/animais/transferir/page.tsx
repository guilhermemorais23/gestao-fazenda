import type { Metadata } from "next";
import { buscarLocais, buscarLotes, buscarTodosAnimais } from "../../../lib/api.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { hojeLocal } from "../../../lib/formato.ts";
import { idValido } from "../../../lib/lotes.ts";
import { hrefLoteAba } from "../../../lib/listaLotes.ts";
import { lerCodigos, textoIgnorados } from "../../../lib/transferencia.ts";
import FormTransferencia from "../../../components/animais/FormTransferencia";
import type { AnimalParaTransferir, LocalDestino, LoteDestino } from "../../../components/animais/FormTransferencia";
import CabecalhoForm from "../../../components/visual/CabecalhoForm";
import type { ItemTrilha } from "../../../components/visual/Trilha";

export const metadata: Metadata = { title: "Transferir animais — Fazenda Horizonte" };

// /animais/transferir?animais=BOI-001,BOI-002[&lote=3]. Vem da ficha (um animal) ou do
// detalhe do lote (vários, D1). O servidor busca os animais, os lotes ativos e os locais que
// recebem animal; o formulário envia JSON para /api/movimentacoes, que grava tudo ou nada.
export default async function Transferir({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const busca = await searchParams;
  const { codigos, ignorados } = lerCodigos(busca.animais);
  const avisoIgnorados = textoIgnorados(ignorados);
  const loteOrigem = typeof busca.lote === "string" ? idValido(busca.lote) : null;
  const [todos, lotes, locais] = await Promise.all([buscarTodosAnimais(), buscarLotes(), buscarLocais()]);

  const voltar =
    loteOrigem !== null
      ? { href: hrefLoteAba(loteOrigem, "animais"), rotulo: "Voltar para o lote" }
      : codigos.length === 1
        ? { href: `/animais/${encodeURIComponent(codigos[0])}`, rotulo: "Voltar para a ficha" }
        : { href: "/animais", rotulo: "Voltar para a lista" };
  const trilha: ItemTrilha[] =
    loteOrigem !== null
      ? [{ rotulo: "Lotes", href: "/lotes" }, { rotulo: "Lote", href: voltar.href }, { rotulo: "Transferir animais" }]
      : codigos.length === 1
        ? [{ rotulo: "Animais", href: "/animais" }, { rotulo: codigos[0], href: voltar.href }, { rotulo: "Transferir" }]
        : [{ rotulo: "Animais", href: "/animais" }, { rotulo: "Transferir animais" }];

  const animais: AnimalParaTransferir[] = codigos.map((codigo) => {
    const a = todos?.itens.find((x) => x.codigo === codigo);
    return { codigo, dados: a ? { nome: a.nome, especie: a.especie, status: a.status, loteNome: a.loteNome, localNome: a.localNome } : null };
  });
  const lotesDestino: LoteDestino[] = (lotes?.itens ?? [])
    .filter((l) => l.status === "ativo")
    .map((l) => ({ id: l.id, nome: l.nome, especie: l.especie, localId: l.localId, localNome: l.localNome }));
  const locaisDestino: LocalDestino[] = (locais?.itens ?? [])
    .filter((l) => l.recebeAnimal && l.status === "ativo")
    .map((l) => ({ id: l.id, nome: l.nome, animais: l.animais, capacidade: l.capacidade }));

  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={trilha}
        voltar={voltar}
        titulo={`Transferir ${codigos.length === 1 ? codigos[0] : codigos.length > 1 ? `${codigos.length} animais` : "animais"}`}
        subtitulo="Muda o lote e/ou o local e guarda no histórico de cada animal. Se um animal não puder ir, nada é gravado."
      />

      {avisoIgnorados ? (
        <p className="aviso aviso-suave" role="status">
          {avisoIgnorados}
        </p>
      ) : null}

      {codigos.length === 0 ? (
        <p className="aviso" role="status">
          Nenhum animal escolhido. Abra a ficha de um animal ou o detalhe de um lote e toque em “Transferir”.
        </p>
      ) : todos && lotes && locais ? (
        <FormTransferencia animais={animais} lotes={lotesDestino} locais={locaisDestino} hoje={hojeLocal()} voltar={voltar} />
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
