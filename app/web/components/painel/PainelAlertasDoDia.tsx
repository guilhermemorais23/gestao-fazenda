import Link from "next/link";
import Icone from "../Icone";
import Cartao from "../visao/Cartao";
import { etiquetaDoAlerta, oQueFazer, subtituloDoAlerta } from "../../lib/painel.ts";
import type { Alerta } from "../../lib/tipos.ts";

// "Alertas e tarefas do dia": até 4 alertas em aberto (vencidos e sem data primeiro), com o ícone
// do assunto num quadrado claro, título, prazo e a etiqueta. "Ver todas" abre Alertas.
export default function PainelAlertasDoDia({ alertas }: { alertas: Alerta[] | null }) {
  const porId = new Map((alertas ?? []).map((a) => [a.id, a]));
  const tarefas = alertas ? oQueFazer(alertas, 4) : [];
  return (
    <Cartao
      titulo="Alertas e tarefas do dia"
      id="titulo-alertas-dia"
      extra={
        <Link href="/alertas" className="link-acao">
          Ver todas →
        </Link>
      }
    >
      {alertas === null ? (
        <p className="lista-vazia">Sem dados — a API não respondeu.</p>
      ) : tarefas.length === 0 ? (
        <p className="lista-vazia">Nada pendente. Bom trabalho!</p>
      ) : (
        <ul className="alertas-dia">
          {tarefas.map((t) => {
            const a = porId.get(t.id)!;
            const e = etiquetaDoAlerta(a.tipo);
            return (
              <li key={t.id} className="alerta-dia" data-urgente={t.urgente || undefined}>
                <span className={`alerta-dia-icone assunto-${e.chave}`}>
                  <Icone nome={e.icone} tamanho={20} />
                </span>
                <span className="alerta-dia-texto">
                  <span className="alerta-dia-titulo">{t.titulo}</span>
                  <span className="alerta-dia-quando">
                    {t.urgente ? <span aria-hidden="true">! </span> : null}
                    {subtituloDoAlerta(a)}
                  </span>
                </span>
                <span className={`etiqueta-assunto assunto-${e.chave}`}>{e.rotulo}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Cartao>
  );
}
