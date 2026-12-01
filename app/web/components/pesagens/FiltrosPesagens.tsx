"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icone from "../Icone";
import { lotesDaEspecie, opcoesSemApi, trocarFiltro } from "../../lib/filtros.ts";
import type { CampoFiltro, Filtros } from "../../lib/filtros.ts";
import { LIMITE_BUSCA_PESAGENS, hrefListaPesagens } from "../../lib/listaPesagens.ts";
import type { OpcoesPesagens } from "../../lib/tipos.ts";

type Props = {
  /** Opções de /api/pesagens/opcoes; null = API fora do ar (tudo desligado). */
  opcoes: OpcoesPesagens | null;
  /** Filtros que a página leu da URL (a espécie fica nas abas). */
  atuais: Filtros;
  /** Busca que está na URL (?q=). */
  q: string;
};

const ESPERA_BUSCA_MS = 350;

// Uma linha: busca (código, brinco ou nome), período, lote e "Limpar filtros". Trocar um select
// ou digitar muda a URL (sem botão "Aplicar"), guardando a busca e os outros filtros; a página
// do servidor lê a URL nova e busca na API.
export default function FiltrosPesagens({ opcoes, atuais, q }: Props) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [mostrado, mostrar] = useOptimistic({ ...atuais, q });
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (espera.current) clearTimeout(espera.current);
    },
    [],
  );

  // O texto digitado é local; se a busca da URL mudar por fora (Limpar, voltar), ele acompanha.
  const [texto, setTexto] = useState(q);
  const [qVisto, setQVisto] = useState(q);
  if (q !== qVisto) {
    setQVisto(q);
    setTexto(q);
  }

  function ir(novo: Filtros & { q: string }, substituir = false) {
    iniciar(() => {
      mostrar(novo);
      const destino = hrefListaPesagens(novo, novo.q);
      if (substituir) router.replace(destino, { scroll: false });
      else router.push(destino, { scroll: false });
    });
  }

  function trocar(campo: CampoFiltro, valor: string) {
    ir({ ...trocarFiltro(mostrado, campo, valor), q: texto.trim() });
  }

  function enviarBusca(valor: string, substituir: boolean) {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    const novo = valor.trim().slice(0, LIMITE_BUSCA_PESAGENS);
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

  const desligado = opcoes === null;
  const periodos = (opcoes ?? opcoesSemApi(mostrado)).periodos;
  const lotes: { id: number; nome: string }[] = opcoes ? lotesDaEspecie(opcoes.lotes, mostrado.especie) : opcoesSemApi(mostrado).lotes;
  const loteFora = opcoes?.lotes.find((l) => l.id === mostrado.lote && !lotes.includes(l));
  if (loteFora) lotes.push(loteFora);
  const temFiltro = mostrado.q !== "" || mostrado.lote !== null || mostrado.periodo !== 30 || mostrado.especie !== null;

  return (
    <div className="animais-v3-campos pes-filtros" role="group" aria-label="Filtros da lista" data-pendente={pendente || undefined}>
      <form role="search" className="busca-v3 pes-busca" onSubmit={aoEnviar}>
        <label htmlFor="busca-pesagem" className="sr-only">
          Buscar pesagem por código, brinco ou nome do animal
        </label>
        <span className="busca-v3-lupa" aria-hidden="true">
          <Icone nome="busca" tamanho={18} />
        </span>
        <input
          id="busca-pesagem"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={LIMITE_BUSCA_PESAGENS}
          placeholder="Buscar por código, brinco ou nome..."
          value={texto}
          disabled={desligado}
          onChange={(e) => digitar(e.target.value)}
        />
      </form>
      <div className="filtro">
        <label htmlFor="filtro-periodo">Período</label>
        <select id="filtro-periodo" value={String(mostrado.periodo)} disabled={desligado} onChange={(e) => trocar("periodo", e.target.value)}>
          {periodos.map((p) => (
            <option key={p.valor} value={String(p.valor)}>
              {p.rotulo}
            </option>
          ))}
        </select>
      </div>
      <div className="filtro">
        <label htmlFor="filtro-lote">Lote</label>
        <select id="filtro-lote" value={mostrado.lote === null ? "" : String(mostrado.lote)} disabled={desligado} onChange={(e) => trocar("lote", e.target.value)}>
          <option value="">Todos os lotes</option>
          {lotes.map((l) => (
            <option key={l.id} value={String(l.id)}>
              {l.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="filtros-limpar pes-limpar">
        {temFiltro && !desligado ? (
          <Link href="/pesagens" className="link-acao link-limpar" scroll={false}>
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
