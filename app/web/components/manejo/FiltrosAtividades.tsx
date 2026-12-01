"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icone from "../Icone";
import { BASE_ATIVIDADES, LIMITE_BUSCA_ATIVIDADES, OPCOES_PERIODO, OPCOES_STATUS, hrefAtividades, temFiltro } from "../../lib/listaAtividades.ts";
import type { FiltrosAtividades as Filtros, OpcoesFiltroAtividades } from "../../lib/listaAtividades.ts";

type Props = { atuais: Filtros; opcoes: OpcoesFiltroAtividades; desligado: boolean };

const ESPERA_BUSCA_MS = 350;

// Uma linha (como em Pesagens): busca, status, responsável, lote/local, período e "Limpar
// filtros". Trocar um select ou digitar muda a URL na hora, sem botão "Aplicar"; a página do
// servidor lê a URL nova e filtra a lista.
export default function FiltrosAtividades({ atuais, opcoes, desligado }: Props) {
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
      const destino = hrefAtividades(novo);
      if (substituir) router.replace(destino, { scroll: false });
      else router.push(destino, { scroll: false });
    });
  }

  function trocar(campo: "status" | "resp" | "onde" | "periodo", valor: string) {
    ir({ ...mostrado, [campo]: valor, q: texto.trim().slice(0, LIMITE_BUSCA_ATIVIDADES) } as Filtros);
  }

  function enviarBusca(valor: string, substituir: boolean) {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    const novo = valor.trim().slice(0, LIMITE_BUSCA_ATIVIDADES);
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

  // Filtro da URL que não está nas opções (atividade já sem aquele lote): mantém no select.
  const respFora = mostrado.resp && !opcoes.responsaveis.some((o) => o.valor === mostrado.resp);
  const ondeFora = mostrado.onde && ![...opcoes.lotes, ...opcoes.locais].some((o) => o.valor === mostrado.onde);

  return (
    <div className="animais-v3-campos atv-filtros" role="group" aria-label="Filtros das atividades" data-pendente={pendente || undefined}>
      <form role="search" className="busca-v3" onSubmit={aoEnviar}>
        <label htmlFor="busca-atividade" className="sr-only">
          Buscar atividade por título, descrição, responsável, lote, local ou animal
        </label>
        <span className="busca-v3-lupa" aria-hidden="true">
          <Icone nome="busca" tamanho={18} />
        </span>
        <input
          id="busca-atividade"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={LIMITE_BUSCA_ATIVIDADES}
          placeholder="Buscar atividade, responsável, lote..."
          value={texto}
          disabled={desligado}
          onChange={(e) => digitar(e.target.value)}
        />
      </form>
      <div className="filtro">
        <label htmlFor="filtro-status">Status</label>
        <select id="filtro-status" value={mostrado.status} disabled={desligado} onChange={(e) => trocar("status", e.target.value)}>
          {OPCOES_STATUS.map((o) => (
            <option key={o.valor || "todas"} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </select>
      </div>
      <div className="filtro">
        <label htmlFor="filtro-resp">Responsável</label>
        <select id="filtro-resp" value={mostrado.resp} disabled={desligado} onChange={(e) => trocar("resp", e.target.value)}>
          <option value="">Todos</option>
          {opcoes.responsaveis.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
          {respFora ? <option value={mostrado.resp}>Funcionário {mostrado.resp}</option> : null}
        </select>
      </div>
      <div className="filtro">
        <label htmlFor="filtro-onde">Lote ou local</label>
        <select id="filtro-onde" value={mostrado.onde} disabled={desligado} onChange={(e) => trocar("onde", e.target.value)}>
          <option value="">Todos</option>
          {opcoes.lotes.length ? (
            <optgroup label="Lotes">
              {opcoes.lotes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </optgroup>
          ) : null}
          {opcoes.locais.length ? (
            <optgroup label="Locais">
              {opcoes.locais.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </optgroup>
          ) : null}
          {ondeFora ? <option value={mostrado.onde}>Sem atividades</option> : null}
        </select>
      </div>
      <div className="filtro">
        <label htmlFor="filtro-periodo">Período</label>
        <select id="filtro-periodo" value={mostrado.periodo} disabled={desligado} onChange={(e) => trocar("periodo", e.target.value)}>
          {OPCOES_PERIODO.map((o) => (
            <option key={o.valor || "todo"} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </select>
      </div>
      <div className="filtros-limpar atv-limpar">
        {temFiltro(mostrado) && !desligado ? (
          <Link href={BASE_ATIVIDADES} className="link-acao link-limpar" scroll={false}>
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
