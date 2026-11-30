import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { buscarManejo } from "../../../../lib/api.ts";
import { idValido } from "../../../../lib/lotes.ts";
import type { ParametrosUrl } from "../../../../lib/filtros.ts";
import { data, moeda } from "../../../../lib/formato.ts";
import { avisoManejoSalvo } from "../../../../lib/manejo.ts";
import { dataHora } from "../../../../lib/animais.ts";
import AnularManejo from "../../../../components/manejo/AnularManejo";
import HistoricoAlteracoes from "../../../../components/HistoricoAlteracoes";

export const metadata: Metadata = { title: "Manejo — Fazenda Horizonte" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default async function DetalheDoManejo({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const salvo = avisoManejoSalvo((await searchParams).salvo);
  const r = await buscarManejo(id);
  if (r && "naoEncontrado" in r) notFound();
  if (r === null) {
    return (
      <div className="pagina">
        <h1>Manejo</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }
  const { manejo: m, auditoria } = r.dados;
  return (
    <div className="pagina pagina-ficha">
      <p>
        <Link href="/manejo/sanidade" className="link-acao">
          ← Voltar para a sanidade
        </Link>
      </p>
      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      <header className="cabecalho">
        <h1>
          {m.tipoRotulo}
          {m.produto ? `: ${m.produto}` : ""}
        </h1>
        <p className="texto-suave">
          {data(m.data)} · {m.alvo}
          {m.anulado ? <span className="etiqueta etiqueta-lanc-cancelado"> Anulado</span> : null}
        </p>
      </header>
      {m.anulado ? (
        <p className="aviso" role="status">
          Anulado em {dataHora(m.anuladoEm ?? "")} por {m.anuladoPor}: {m.anuladoMotivo}. Fica no histórico, fora do custo.
        </p>
      ) : null}
      <section className="bloco" aria-labelledby="t-dados">
        <h2 id="t-dados">Dados do manejo</h2>
        <dl className="lista-dados">
          <Dado rotulo="Animal/lote">
            {m.animalCodigo ? <Link href={`/animais/${encodeURIComponent(m.animalCodigo)}?aba=manejo`}>{m.animalCodigo}</Link> : m.loteId ? <Link href={`/lotes/${m.loteId}`}>{m.alvo}</Link> : m.alvo}
          </Dado>
          <Dado rotulo="Dose">{m.dose !== null ? `${m.dose.toLocaleString("pt-BR")} ${m.unidadeDose ?? ""}` : "—"}</Dado>
          <Dado rotulo="Responsável">{m.responsavel ?? "—"}</Dado>
          <Dado rotulo="Veterinário">{m.veterinario ?? "—"}</Dado>
          <Dado rotulo="Custo atribuído">
            <span className="valor-dado">{moeda(m.custoCentavos)}</span>
            {m.animaisNoLote ? <span className="texto-suave"> · dividido por {m.animaisNoLote} animais</span> : null}
          </Dado>
          <Dado rotulo="Próximo manejo">
            {m.proximaData ? data(m.proximaData) : "—"}
            {m.alerta ? (
              <>
                {" "}
                · <Link href="/alertas?status=todos">alerta {m.alerta.status === "resolvido" ? "resolvido" : m.alerta.status === "visto" ? "visto" : "novo"}</Link>
              </>
            ) : null}
          </Dado>
          <Dado rotulo="Observação">{m.observacao ?? "—"}</Dado>
          <Dado rotulo="Registrado por">
            {m.usuario}
            {m.registradoEm ? ` em ${dataHora(m.registradoEm)}` : ""}
          </Dado>
        </dl>
        <p className="bloco-nota">O custo do manejo entra no custo consolidado do animal/lote; a compra do produto é lançada no Estoque ou no Financeiro (sem contar duas vezes).</p>
        {m.anulado ? null : <AnularManejo id={m.id} />}
      </section>
      <section className="bloco" aria-labelledby="t-hist">
        <h2 id="t-hist">Histórico de alterações</h2>
        <HistoricoAlteracoes registros={auditoria} formatar={(_c, x) => (x === null || x === undefined ? "—" : String(x))} vazio="Sem alterações registradas." />
      </section>
    </div>
  );
}
