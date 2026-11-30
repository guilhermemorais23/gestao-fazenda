import type { Metadata } from "next";
import Link from "next/link";
import { buscarOpcoesReproducao } from "../../../../lib/api.ts";
import type { ParametrosUrl } from "../../../../lib/filtros.ts";
import { alvoDaUrl } from "../../../../lib/manejo.ts";
import FormReproducao from "../../../../components/manejo/FormReproducao";

export const metadata: Metadata = { title: "Registrar evento reprodutivo — Fazenda Horizonte" };

// ?animal=OVI-012 (da ficha) já preenche a fêmea.
export default async function NovoEventoReprodutivo({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const { animalCodigo } = alvoDaUrl(await searchParams);
  const opcoes = await buscarOpcoesReproducao();
  return (
    <div className="pagina pagina-form">
      <p>
        <Link href="/manejo/reproducao" className="link-acao">
          ← Voltar para a reprodução
        </Link>
      </p>
      <header className="cabecalho">
        <h1>Registrar evento reprodutivo</h1>
        <p className="texto-suave">Cobertura, inseminação, diagnóstico ou parto de uma fêmea ativa.</p>
      </header>
      {opcoes === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <FormReproducao opcoes={opcoes} femea={animalCodigo} />
      )}
    </div>
  );
}
