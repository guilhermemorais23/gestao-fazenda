import Link from "next/link";
import type { Luz, Tarefa } from "../../lib/painel.ts";

const ICONE = { ok: "✓", atencao: "!" } as const;
const ESTADO = { ok: "Tudo certo", atencao: "Atenção" } as const;

// Proposta 1 (Semáforo do dia): três luzes com uma frase cada e a lista do que fazer agora.
// A cor nunca vem sozinha: cada luz tem ícone e o texto do estado.
export default function SemaforoDoDia({ luzes, tarefas }: { luzes: Luz[]; tarefas: Tarefa[] }) {
  return (
    <section className="semaforo" aria-labelledby="t-semaforo">
      <h2 id="t-semaforo" className="sr-only">
        Semáforo do dia
      </h2>
      <ul className="semaforo-luzes">
        {luzes.map((l) => (
          <li key={l.chave} className="luz" data-estado={l.estado}>
            <Link href={l.href} className="luz-link">
              <span className="luz-rotulo">
                <span className={`luz-icone luz-icone-${l.estado}`} aria-hidden="true">
                  {ICONE[l.estado]}
                </span>
                {l.rotulo}
                <span className="sr-only">: {ESTADO[l.estado]}.</span>
              </span>
              <span className="luz-valor">{l.valor}</span>
              <span className="luz-frase">{l.frase}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="semaforo-fazer">
        <h3>O que fazer agora</h3>
        {tarefas.length === 0 ? (
          <p className="lista-vazia">Nada pendente. Bom trabalho!</p>
        ) : (
          <ul className="fazer-lista">
            {tarefas.map((t) => (
              <li key={t.id} className="fazer-item" data-urgente={t.urgente || undefined}>
                <span className={`luz-icone luz-icone-${t.urgente ? "atencao" : "ok"}`} aria-hidden="true">
                  {t.urgente ? "!" : "•"}
                </span>
                <span className="fazer-titulo">{t.titulo}</span>
                <span className="fazer-quando">{t.quando}</span>
              </li>
            ))}
          </ul>
        )}
        <p>
          <Link href="/alertas" className="link-acao">
            Ver todos os alertas
          </Link>
        </p>
      </div>
    </section>
  );
}
