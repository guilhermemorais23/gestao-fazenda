"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icone from "../../Icone";
import { BASE_SANIDADE, LIMITE_BUSCA_SANIDADE, PERIODOS_SANIDADE, SITUACOES_SANIDADE, hrefSanidade, temFiltroSanidade } from "../../../lib/listaSanidade.ts";
import type { FiltrosSanidade as Filtros } from "../../../lib/listaSanidade.ts";

const ESPERA_BUSCA_MS = 350;

// Uma linha: busca (produto, animal, lote ou responsável), período, situação e "Limpar filtros".
// Trocar um select ou digitar muda a URL (sem botão "Aplicar"), guardando o tipo da aba-pílula;
// a página do servidor lê a URL nova. Mesmo jeito dos filtros de Pesagens.
export default function FiltrosSanidade({ atuais, desligado }: { atuais: Filtros; desligado: boolean }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [mostrado, mostrar] = useOptimistic(atuais);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (espera.current) clearTimeout(espera.current);
    },
    [],
  );

  // O texto digitado é local; se a busca da URL mudar por fora (Limpar, voltar), ele acompanha.
  const [texto, setTexto] = useState(atuais.q);
  const [qVisto, setQVisto] = useState(atuais.q);
  if (atuais.q !== qVisto) {
    setQVisto(atuais.q);
    setTexto(atuais.q);
  }

  function ir(novo: Filtros, substituir = false) {
    iniciar(() => {
      mostrar(novo);
      const destino = hrefSanidade(novo);
      if (substituir) router.replace(destino, { scroll: false });
      else router.push(destino, { scroll: false });
    });
  }

  function enviarBusca(valor: string, substituir: boolean) {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    const novo = valor.trim().slice(0, LIMITE_BUSCA_SANIDADE);
    if (novo !== mostrado.q) ir({ ...mostrado, q: novo }, substituir);
  }

  function digitar(valor: string) {
    setTexto(valor);
    if (espera.current) clearTimeout(espera.current);
    espera.current = setTimeout(() => enviarBusca(valor, true), ESPERA_BUSCA_MS);
  }

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    enviarBusca(texto, false);
  }

  return (
    <div className="animais-v3-campos san-filtros" role="group" aria-label="Filtros da lista" data-pendente={pendente || undefined}>
      <form role="search" className="busca-v3" onSubmit={aoEnviar}>
        <label htmlFor="busca-sanidade" className="sr-only">
          Buscar manejo por produto, animal, lote ou responsável
        </label>
        <span className="busca-v3-lupa" aria-hidden="true">
          <Icone nome="busca" tamanho={18} />
        </span>
        <input
          id="busca-sanidade"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={LIMITE_BUSCA_SANIDADE}
          placeholder="Buscar por produto, animal, lote ou responsável..."
          value={texto}
          disabled={desligado}
          onChange={(e) => digitar(e.target.value)}
        />
      </form>
      <div className="filtro">
        <label htmlFor="filtro-periodo-sanidade">Período</label>
        <select
          id="filtro-periodo-sanidade"
          value={mostrado.periodo}
          disabled={desligado}
          onChange={(e) => ir({ ...mostrado, q: texto.trim(), periodo: PERIODOS_SANIDADE.find((p) => p.valor === e.target.value)?.valor ?? "todos" })}
        >
          {PERIODOS_SANIDADE.map((p) => (
            <option key={p.valor} value={p.valor}>
              {p.rotulo}
            </option>
          ))}
        </select>
      </div>
      <div className="filtro">
        <label htmlFor="filtro-situacao-sanidade">Situação</label>
        <select
          id="filtro-situacao-sanidade"
          value={mostrado.situacao}
          disabled={desligado}
          onChange={(e) => ir({ ...mostrado, q: texto.trim(), situacao: SITUACOES_SANIDADE.find((s) => s.valor === e.target.value)?.valor ?? "" })}
        >
          {SITUACOES_SANIDADE.map((s) => (
            <option key={s.valor} value={s.valor}>
              {s.rotulo}
            </option>
          ))}
        </select>
      </div>
      <div className="filtros-limpar san-limpar">
        {temFiltroSanidade(mostrado) && !desligado ? (
          <Link href={BASE_SANIDADE} className="link-acao link-limpar" scroll={false}>
            <Icone nome="atualizar" tamanho={16} />
            Limpar filtros
          </Link>
        ) : null}
        <p className="filtros-status" aria-live="polite">
          {pendente ? "Atualizando…" : ""}
        </p>
      </div>
    </div>
  );
}
