"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";

export type CampoFiltroUrl = {
  /** Nome do parâmetro na URL (?nome=valor). */
  nome: string;
  rotulo: string;
  /** Valor atual ("" = todos). */
  valor: string;
  /** Valor que não vai para a URL (o padrão da página). */
  padrao?: string;
  opcoes: { valor: string; rotulo: string }[];
};

// Filtros genéricos (Partes 7 e 8): trocar um select muda a URL na hora, sem botão "Aplicar";
// a página do servidor lê a URL nova. Os valores vão sempre codificados pelo URLSearchParams.
export default function FiltrosUrl({ base, campos }: { base: string; campos: CampoFiltroUrl[] }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const inicial = Object.fromEntries(campos.map((c) => [c.nome, c.valor]));
  const [mostrado, mostrar] = useOptimistic(inicial);

  function trocar(nome: string, valor: string) {
    const novo = { ...mostrado, [nome]: valor };
    const q = new URLSearchParams();
    for (const c of campos) {
      const v = novo[c.nome] ?? "";
      if (v !== "" && v !== (c.padrao ?? "")) q.set(c.nome, v);
    }
    const t = q.toString();
    iniciar(() => {
      mostrar(novo);
      router.push(t ? `${base}?${t}` : base, { scroll: false });
    });
  }

  return (
    <div className="filtros" role="group" aria-label="Filtros" data-pendente={pendente || undefined}>
      {campos.map((c) => (
        <div className="filtro" key={c.nome}>
          <label htmlFor={`filtro-${c.nome}`}>{c.rotulo}</label>
          <select id={`filtro-${c.nome}`} value={mostrado[c.nome] ?? ""} onChange={(e) => trocar(c.nome, e.target.value)}>
            {c.opcoes.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </div>
      ))}
      <p className="filtros-status" aria-live="polite">
        {pendente ? "Atualizando…" : ""}
      </p>
    </div>
  );
}
