"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { POR_PAGINA_ESTOQUE, hrefEstoque } from "../../lib/listaEstoque.ts";
import type { FiltrosEstoque } from "../../lib/listaEstoque.ts";

// "10 por página": trocar muda a URL na hora (volta para a página 1), sem botão "Aplicar".
export default function PorPaginaEstoque({ filtros }: { filtros: FiltrosEstoque }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <label className="est-por-pagina" data-pendente={pendente || undefined}>
      <span className="sr-only">Itens por página</span>
      <select
        value={String(filtros.por)}
        onChange={(e) => {
          const por = Number(e.target.value);
          iniciar(() => router.push(hrefEstoque({ ...filtros, por }), { scroll: false }));
        }}
      >
        {POR_PAGINA_ESTOQUE.map((n) => (
          <option key={n} value={n}>
            {n} por página
          </option>
        ))}
      </select>
    </label>
  );
}
