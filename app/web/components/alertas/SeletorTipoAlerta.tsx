"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { OpcaoTipoAlerta } from "../../lib/listaAlertas.ts";

// Seletor de tipo dos Alertas (Parte 12): trocar muda a URL na hora (mantendo o status), sem botão
// "Aplicar". Os endereços vêm prontos do servidor (hrefAlertas), só da lista fechada de tipos.
export default function SeletorTipoAlerta({ opcoes, valor }: { opcoes: OpcaoTipoAlerta[]; valor: string }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [mostrado, mostrar] = useOptimistic(valor);

  function trocar(novo: string) {
    const destino = opcoes.find((o) => o.valor === novo);
    if (!destino) return;
    iniciar(() => {
      mostrar(novo);
      router.push(destino.href, { scroll: false });
    });
  }

  return (
    <div className="alr-tipo" data-pendente={pendente || undefined}>
      <label htmlFor="filtro-tipo-alerta">Tipo</label>
      <select id="filtro-tipo-alerta" value={mostrado} onChange={(e) => trocar(e.target.value)}>
        {opcoes.map((o) => (
          <option key={o.valor || "todos"} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
      <span className="sr-only" aria-live="polite">
        {pendente ? "Atualizando…" : ""}
      </span>
    </div>
  );
}
