import Link from "next/link";
import { data } from "../../lib/formato.ts";
import type { Tarefa } from "../../lib/tipos.ts";
import BotaoAcao from "../BotaoAcao";

// Atividades da equipe: pendentes primeiro (a atrasada marcada em texto), com o botão de concluir.
export default function ListaDeAtividades({ atividades, vazio, comResponsavel = true }: { atividades: Tarefa[]; vazio: string; comResponsavel?: boolean }) {
  if (atividades.length === 0) return <p className="lista-vazia">{vazio}</p>;
  return (
    <ol className="lista">
      {atividades.map((t) => {
        const onde = [t.loteNome ? `lote ${t.loteNome}` : null, t.localNome, t.animalCodigo].filter(Boolean).join(" · ");
        return (
          <li key={t.id} className="item-atividade item-tarefa" data-concluida={t.status === "concluida" || undefined}>
            <time dateTime={t.data} className="item-data">
              {data(t.data)}
              {t.hora ? <span className="item-hora"> {t.hora}</span> : null}
            </time>
            <div className="item-tarefa-texto">
              <p>
                <strong>{t.titulo}</strong>{" "}
                {t.status === "concluida" ? (
                  <span className="etiqueta etiqueta-lanc-pago">Concluída</span>
                ) : t.atrasada ? (
                  <span className="etiqueta etiqueta-alerta">Atrasada</span>
                ) : (
                  <span className="etiqueta etiqueta-neutra">Pendente</span>
                )}
              </p>
              <p className="item-meta">
                {t.tipoRotulo}
                {comResponsavel && t.responsavelNome ? (
                  <>
                    {" "}
                    · {t.responsavelId ? <Link href={`/equipe/${t.responsavelId}`}>{t.responsavelNome}</Link> : t.responsavelNome}
                  </>
                ) : null}
                {onde ? ` · ${onde}` : ""}
              </p>
              {t.descricao ? <p className="item-meta">{t.descricao}</p> : null}
            </div>
            <div className="item-tarefa-acao">
              {t.status === "pendente" ? (
                <BotaoAcao url={`/api/atividades/${t.id}`} corpo={{ status: "concluida" }} rotulo="Concluir" rotuloAria={`Concluir: ${t.titulo}`} principal />
              ) : (
                <BotaoAcao url={`/api/atividades/${t.id}`} corpo={{ status: "pendente" }} rotulo="Reabrir" rotuloAria={`Reabrir: ${t.titulo}`} />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
