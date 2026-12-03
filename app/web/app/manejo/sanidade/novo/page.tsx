import type { Metadata } from "next";
import { buscarOpcoesManejo } from "../../../../lib/api.ts";
import type { ParametrosUrl } from "../../../../lib/filtros.ts";
import { alvoDaUrl } from "../../../../lib/manejo.ts";
import FormManejo from "../../../../components/manejo/FormManejo";
import CabecalhoForm from "../../../../components/visual/CabecalhoForm";

export const metadata: Metadata = { title: "Registrar manejo — Fazenda Horizonte" };

// Novo manejo sanitário. ?animal=BOI-001 (da ficha) ou ?lote=2 (do lote) já escolhe o alvo.
export default async function NovoManejo({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const alvo = alvoDaUrl(await searchParams);
  const opcoes = await buscarOpcoesManejo();
  const voltar = alvo.animalCodigo ? `/animais/${encodeURIComponent(alvo.animalCodigo)}?aba=manejo` : alvo.loteId ? `/lotes/${alvo.loteId}` : "/manejo/sanidade";
  const rotuloVoltar = alvo.animalCodigo ? "Voltar para a ficha" : alvo.loteId ? "Voltar para o lote" : "Voltar para a sanidade";
  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Manejo", href: "/manejo" }, { rotulo: "Sanidade", href: "/manejo/sanidade" }, { rotulo: "Registrar manejo" }]}
        voltar={{ href: voltar, rotulo: rotuloVoltar }}
        titulo="Registrar manejo"
        subtitulo="Vacina, vermífugo, tratamento, exame ou consulta de um animal ou de um lote inteiro."
      />
      {opcoes === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <FormManejo opcoes={opcoes} alvo={alvo} voltar={voltar} />
      )}
    </div>
  );
}
