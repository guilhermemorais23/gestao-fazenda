"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { lotesDaEspecie, montarQueryEm, opcoesSemApi, trocarFiltro } from "../lib/filtros.ts";
import type { CampoFiltro, Filtros as ValoresFiltro } from "../lib/filtros.ts";
import type { OpcoesFiltro } from "../lib/tipos.ts";

type Props = {
  /** Opções vindas de /api/filtros; null = API fora do ar (selects desligados). */
  opcoes: OpcoesFiltro | null;
  /** Filtros que a página leu da URL. */
  atuais: ValoresFiltro;
  /** Página que recebe os filtros (padrão: o Dashboard, "/"). */
  base?: string;
  /** Sem o filtro de espécie (Alimentação: o lote já diz a espécie). */
  semEspecie?: boolean;
};

// Trocar um select muda a URL na hora (sem botão "Aplicar"); a página do servidor
// lê a URL nova e busca os números. Enquanto isso o select já mostra a escolha nova.
export default function Filtros({ opcoes, atuais, base = "/", semEspecie = false }: Props) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [mostrado, mostrar] = useOptimistic(atuais);

  function trocar(campo: CampoFiltro, valor: string) {
    const novo = trocarFiltro(mostrado, campo, valor);
    iniciar(() => {
      mostrar(novo);
      router.push(montarQueryEm(base, novo), { scroll: false });
    });
  }

  const desligado = opcoes === null;
  // API fora do ar: selects desligados, mas mostrando o filtro que está na URL.
  const lista = opcoes ?? opcoesSemApi(mostrado);
  const lotes: { id: number; nome: string }[] = opcoes ? lotesDaEspecie(opcoes.lotes, mostrado.especie) : lista.lotes;
  // Lote incompatível vindo da URL (ex.: Ovinos + Confinamento): continua visível no select.
  const loteFora = opcoes?.lotes.find((l) => l.id === mostrado.lote && !lotes.includes(l));
  if (loteFora) lotes.push(loteFora);

  return (
    <div className="filtros" role="group" aria-label="Filtros" data-pendente={pendente || undefined}>
      <div className="filtro">
        <label htmlFor="filtro-periodo">Período</label>
        <select
          id="filtro-periodo"
          value={String(mostrado.periodo)}
          disabled={desligado}
          onChange={(e) => trocar("periodo", e.target.value)}
        >
          {lista.periodos.map((p) => (
            <option key={p.valor} value={String(p.valor)}>
              {p.rotulo}
            </option>
          ))}
        </select>
      </div>
      {semEspecie ? null : (
        <div className="filtro">
          <label htmlFor="filtro-especie">Espécie</label>
          <select
            id="filtro-especie"
            value={mostrado.especie ?? ""}
            disabled={desligado}
            onChange={(e) => trocar("especie", e.target.value)}
          >
            <option value="">Todas</option>
            {lista.especies.map((e) => (
              <option key={e.valor} value={e.valor}>
                {e.rotulo}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="filtro">
        <label htmlFor="filtro-lote">Lote</label>
        <select
          id="filtro-lote"
          value={mostrado.lote === null ? "" : String(mostrado.lote)}
          disabled={desligado}
          onChange={(e) => trocar("lote", e.target.value)}
        >
          <option value="">Todos</option>
          {lotes.map((l) => (
            <option key={l.id} value={String(l.id)}>
              {l.nome}
            </option>
          ))}
        </select>
      </div>
      <p className="filtros-status" aria-live="polite">
        {pendente ? "Atualizando…" : ""}
      </p>
    </div>
  );
}
