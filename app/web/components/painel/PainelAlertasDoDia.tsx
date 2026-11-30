import Icone from "../Icone";
import Painel from "./Painel";
import { etiquetaDoAlerta, oQueFazer } from "../../lib/painel.ts";
import type { Alerta } from "../../lib/tipos.ts";

// "Alertas e tarefas do dia": até 5 alertas em aberto (vencidos e sem data primeiro), cada um com
// o ícone e a etiqueta do assunto (tirada do tipo do alerta) e o prazo. "Ver todas" abre Alertas.
export default function PainelAlertasDoDia({ alertas }: { alertas: Alerta[] | null }) {
  const tipoDe = new Map((alertas ?? []).map((a) => [a.id, a.tipo]));
  const tarefas = alertas ? oQueFazer(alertas, 5) : [];
  return (
    <Painel titulo="Alertas e tarefas do dia" icone="alerta" link={{ href: "/alertas", rotulo: "Ver todas" }}>
      {alertas === null ? (
        <p className="lista-vazia">Sem dados — a API não respondeu.</p>
      ) : tarefas.length === 0 ? (
        <p className="lista-vazia">Nada pendente. Bom trabalho!</p>
      ) : (
        <ul className="alertas-dia">
          {tarefas.map((t) => {
            const e = etiquetaDoAlerta(tipoDe.get(t.id) ?? "");
            return (
              <li key={t.id} className="alerta-dia" data-urgente={t.urgente || undefined}>
                <span className={`alerta-dia-icone etiqueta-assunto-${e.chave}`}>
                  <Icone nome={e.icone} tamanho={18} />
                </span>
                <span className="alerta-dia-texto">
                  <span className="alerta-dia-titulo">{t.titulo}</span>
                  <span className="alerta-dia-quando">
                    {t.urgente ? <span aria-hidden="true">! </span> : null}
                    {t.quando}
                  </span>
                </span>
                <span className={`etiqueta etiqueta-assunto etiqueta-assunto-${e.chave}`}>{e.rotulo}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Painel>
  );
}
