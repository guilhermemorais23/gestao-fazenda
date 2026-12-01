"use client";

import { useOptimistic, useState, useTransition } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icone from "../Icone";
import { LIMITE_BUSCA_LOTES, hrefLotes } from "../../lib/listaLotes.ts";
import type { FiltrosLotes as Filtros } from "../../lib/listaLotes.ts";
import type { StatusLote } from "../../lib/tipos.ts";

type Props = { atuais: Filtros; objetivos: { valor: string; rotulo: string }[] };

// Busca e filtros numa linha (mesmo desenho da lista de Animais): trocar um select muda a URL na
// hora, sem "Aplicar"; a busca vai com Enter (ou a lupa do teclado do celular). A página do
// servidor lê a URL nova. A espécie fica nas abas, acima.
export default function FiltrosLotes({ atuais, objetivos }: Props) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [mostrado, mostrar] = useOptimistic(atuais);
  // O campo acompanha a URL quando ela muda por fora (Voltar, "Limpar filtros").
  const [texto, setTexto] = useState(atuais.q);
  const [qVisto, setQVisto] = useState(atuais.q);
  if (atuais.q !== qVisto) {
    setQVisto(atuais.q);
    setTexto(atuais.q);
  }

  function ir(novo: Filtros) {
    iniciar(() => {
      mostrar(novo);
      router.push(hrefLotes(novo), { scroll: false });
    });
  }

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = texto.trim().slice(0, LIMITE_BUSCA_LOTES);
    if (q !== mostrado.q) ir({ ...mostrado, q });
  }

  const algum = Boolean(mostrado.esp || mostrado.status || mostrado.obj || mostrado.q);

  return (
    <div className="animais-v3-campos lot-campos" role="group" aria-label="Filtros da lista" data-pendente={pendente || undefined}>
      <form role="search" className="busca-v3" onSubmit={aoEnviar}>
        <label htmlFor="busca-lote" className="sr-only">
          Buscar lote por nome, local ou responsável
        </label>
        <span className="busca-v3-lupa" aria-hidden="true">
          <Icone nome="busca" tamanho={18} />
        </span>
        <input
          id="busca-lote"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={LIMITE_BUSCA_LOTES}
          placeholder="Buscar por nome, local ou responsável..."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
      </form>
      <div className="filtro">
        <label htmlFor="filtro-objetivo">Objetivo</label>
        <select id="filtro-objetivo" value={mostrado.obj ?? ""} onChange={(e) => ir({ ...mostrado, obj: e.target.value || null })}>
          <option value="">Todos</option>
          {objetivos.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </select>
      </div>
      <div className="filtro">
        <label htmlFor="filtro-status-lote">Status</label>
        <select id="filtro-status-lote" value={mostrado.status ?? ""} onChange={(e) => ir({ ...mostrado, status: (e.target.value || null) as StatusLote | null })}>
          <option value="">Todos</option>
          <option value="ativo">Ativos</option>
          <option value="encerrado">Encerrados</option>
        </select>
      </div>
      <div className="filtros-limpar">
        {algum ? (
          <Link href="/lotes" className="link-acao link-limpar" scroll={false}>
            <Icone nome="atualizar" tamanho={16} />
            Limpar filtros
          </Link>
        ) : null}
        <p className="sr-only" aria-live="polite">
          {pendente ? "Atualizando…" : ""}
        </p>
      </div>
    </div>
  );
}
