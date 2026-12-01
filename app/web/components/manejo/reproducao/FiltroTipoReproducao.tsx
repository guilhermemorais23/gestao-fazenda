"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icone from "../../Icone";
import { ROTULO_TIPO, TIPOS_REPRODUCAO, hrefReproducao, temFiltroReproducao, tipoValido } from "../../../lib/reproducao.ts";
import type { FiltrosReproducao } from "../../../lib/reproducao.ts";

// Tipo de evento (select) e "Limpar filtros". Trocar o select muda a URL na hora (sem "Aplicar"),
// guardando a espécie da aba; a página do servidor lê a URL nova.
export default function FiltroTipoReproducao({ atuais }: { atuais: FiltrosReproducao }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [mostrado, mostrar] = useOptimistic(atuais);

  function trocar(valor: string) {
    const novo = { ...mostrado, tipo: tipoValido(valor) };
    iniciar(() => {
      mostrar(novo);
      router.push(hrefReproducao(novo), { scroll: false });
    });
  }

  return (
    <div className="animais-v3-campos rep-filtros" role="group" aria-label="Filtros da lista" data-pendente={pendente || undefined}>
      <div className="filtro">
        <label htmlFor="filtro-tipo-reproducao">Tipo de evento</label>
        <select id="filtro-tipo-reproducao" value={mostrado.tipo ?? ""} onChange={(e) => trocar(e.target.value)}>
          <option value="">Todos os tipos</option>
          {TIPOS_REPRODUCAO.map((t) => (
            <option key={t} value={t}>
              {ROTULO_TIPO[t]}
            </option>
          ))}
        </select>
      </div>
      <div className="rep-limpar">
        {temFiltroReproducao(mostrado) ? (
          <Link href={hrefReproducao({ especie: null, tipo: null })} className="link-acao link-limpar" scroll={false}>
            <Icone nome="atualizar" tamanho={16} />
            Limpar filtros
          </Link>
        ) : null}
        <p className="filtros-status rep-status" aria-live="polite">
          {pendente ? "Atualizando…" : ""}
        </p>
      </div>
    </div>
  );
}
