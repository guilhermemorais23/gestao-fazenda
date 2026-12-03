import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { buscarLocais, buscarLocal, exigirAdministrador } from "../../../../lib/api.ts";
import { idValido } from "../../../../lib/lotes.ts";
import { ocupacao, valorAuditoriaLocal } from "../../../../lib/locais.ts";
import HistoricoAlteracoes from "../../../../components/HistoricoAlteracoes";
import FormLocal from "../../../../components/locais/FormLocal";
import CabecalhoForm from "../../../../components/visual/CabecalhoForm";

type Props = { params: Promise<{ id: string }> };

// Título e página pedem o mesmo local: o fetch tem signal (sem memoização do Next), então cache().
const localDoId = cache(buscarLocal);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idValido((await params).id);
  if (id === null) return { title: NAO_ENCONTRADA };
  const r = await localDoId(id);
  if (r && "naoEncontrado" in r) return { title: NAO_ENCONTRADA };
  return { title: r ? `Editar ${r.dados.local.nome} — Locais — Fazenda Horizonte` : "Editar local — Fazenda Horizonte" };
}

export default async function EditarLocal({ params }: Props) {
  await exigirAdministrador(); // B3: cadastro só para o administrador.
  const id = idValido((await params).id);
  if (id === null) notFound();
  const [r, lista] = await Promise.all([localDoId(id), buscarLocais()]);
  if (r && "naoEncontrado" in r) notFound();
  const d = r?.dados;

  return (
    <div className="pagina pagina-form vn-form">
      <CabecalhoForm
        trilha={[{ rotulo: "Locais", href: "/locais" }, { rotulo: d ? d.local.nome : "Local" }, { rotulo: "Editar" }]}
        voltar={{ href: "/locais", rotulo: "Voltar para a lista" }}
        titulo={d ? `Editar local · ${d.local.nome}` : "Editar local"}
        subtitulo={
          d?.local.recebeAnimal ? (
            <>
              Ocupação agora: <span className="valor-dado">{ocupacao(d.local.animais, d.local.capacidade)}</span>
              {d.local.acimaDaCapacidade ? " — acima da capacidade (só aviso)." : "."}
            </>
          ) : undefined
        }
      />
      {d && lista ? (
        <>
          <FormLocal modo="editar" tipos={lista.tipos} status={lista.status} local={d.local} />
          <section className="vg-painel" aria-labelledby="t-historico">
            <h2 id="t-historico">Histórico de alterações</h2>
            <HistoricoAlteracoes
              registros={d.auditoria}
              formatar={valorAuditoriaLocal}
              vazio="Nenhuma alteração registrada. O local veio dos dados fictícios da demo."
            />
          </section>
        </>
      ) : (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      )}
    </div>
  );
}
