"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent as TeclaReact } from "react";
import { MAXIMO_BUSCA, agruparResultados, lerResultados, moverSelecao, termoDaBusca } from "../../lib/busca.ts";
import type { ResultadoBusca } from "../../lib/tipos.ts";
import Icone from "../Icone";

type Estado = { termo: string; resultados: ResultadoBusca[]; carregando: boolean; erro: boolean };
const VAZIO: Estado = { termo: "", resultados: [], carregando: false, erro: false };
const ESPERA_DIGITAR_MS = 250;

// Busca do cabeçalho: Ctrl+K (ou ⌘K) foca o campo; digitar busca em /api/busca e mostra a lista
// agrupada (Animais, Lotes, Produtos, Lançamentos). Setas escolhem, Enter abre, Esc fecha.
// No celular o campo vira um ícone que abre a busca por cima do cabeçalho.
export default function BuscaGlobal() {
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const idLista = `${id}-lista`;
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<Estado>(VAZIO);
  const [ativo, setAtivo] = useState(-1);
  // Lista aberta só na página em que se digitou (navegar fecha, sem efeito).
  const [abertaEm, setAbertaEm] = useState<string | null>(null);
  const [expandidaEm, setExpandidaEm] = useState<string | null>(null);
  const aberta = abertaEm === pathname;
  const expandida = expandidaEm === pathname;
  const campoRef = useRef<HTMLInputElement>(null);
  const caixaRef = useRef<HTMLDivElement>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pedido = useRef<AbortController | null>(null);

  // Ctrl+K em qualquer tela.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setExpandidaEm(window.location.pathname);
        // O campo pode estar escondido (celular): foca depois de aparecer.
        requestAnimationFrame(() => campoRef.current?.focus());
      }
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, []);

  // Tocar fora fecha a lista (e a busca expandida do celular).
  useEffect(() => {
    if (!aberta && !expandida) return;
    function aoTocarFora(e: PointerEvent) {
      if (caixaRef.current?.contains(e.target as Node)) return;
      setAbertaEm(null);
      setExpandidaEm(null);
    }
    document.addEventListener("pointerdown", aoTocarFora);
    return () => document.removeEventListener("pointerdown", aoTocarFora);
  }, [aberta, expandida]);

  // Ao sair da tela, cancela o que estiver pendente.
  useEffect(
    () => () => {
      if (temporizador.current) clearTimeout(temporizador.current);
      pedido.current?.abort();
    },
    [],
  );

  function buscar(valor: string) {
    setTexto(valor);
    setAtivo(-1);
    setAbertaEm(pathname);
    if (temporizador.current) clearTimeout(temporizador.current);
    pedido.current?.abort();
    const termo = termoDaBusca(valor);
    if (!termo) {
      setEstado(VAZIO);
      return;
    }
    setEstado((e) => ({ ...e, termo, carregando: true, erro: false }));
    temporizador.current = setTimeout(async () => {
      const controle = new AbortController();
      pedido.current = controle;
      try {
        const r = await fetch(`/api/busca?q=${encodeURIComponent(termo)}`, { signal: controle.signal, headers: { Accept: "application/json" } });
        const resultados = r.ok ? lerResultados(await r.json()) : [];
        setEstado({ termo, resultados, carregando: false, erro: !r.ok });
      } catch (erro) {
        if ((erro as Error).name !== "AbortError") setEstado({ termo, resultados: [], carregando: false, erro: true });
      }
    }, ESPERA_DIGITAR_MS);
  }

  function fechar() {
    setAbertaEm(null);
    setExpandidaEm(null);
    setAtivo(-1);
  }

  function abrir(r: ResultadoBusca) {
    fechar();
    setTexto("");
    setEstado(VAZIO);
    router.push(r.href);
  }

  const grupos = agruparResultados(estado.resultados);
  const ordem = grupos.flatMap((g) => g.itens);
  const temTermo = termoDaBusca(texto) !== null;
  const mostrarLista = aberta && temTermo;

  function aoTeclarNoCampo(e: TeclaReact<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAbertaEm(pathname);
      setAtivo((a) => moverSelecao(a, e.key === "ArrowDown" ? 1 : -1, ordem.length));
    } else if (e.key === "Enter") {
      const escolhido = ordem[ativo] ?? (ordem.length === 1 ? ordem[0] : undefined);
      if (escolhido) {
        e.preventDefault();
        abrir(escolhido);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (mostrarLista) setAbertaEm(null);
      else {
        fechar();
        campoRef.current?.blur();
      }
    }
  }

  const idOpcao = (i: number) => `${id}-op-${i}`;

  return (
    <div className="busca-global" ref={caixaRef} data-expandida={expandida || undefined}>
      <button
        type="button"
        className="botao-icone busca-abrir"
        aria-label="Buscar"
        onClick={() => {
          setExpandidaEm(pathname);
          requestAnimationFrame(() => campoRef.current?.focus());
        }}
      >
        <Icone nome="busca" tamanho={22} />
      </button>
      <div className="busca-campo">
        <Icone nome="busca" tamanho={18} className="busca-lupa" />
        <input
          ref={campoRef}
          type="search"
          role="combobox"
          aria-label="Buscar animal, lote, produto ou movimentação"
          aria-expanded={mostrarLista}
          aria-controls={idLista}
          aria-autocomplete="list"
          aria-activedescendant={mostrarLista && ativo >= 0 ? idOpcao(ativo) : undefined}
          placeholder="Buscar animal, lote, produto ou movimentação..."
          autoComplete="off"
          maxLength={MAXIMO_BUSCA}
          value={texto}
          onChange={(e) => buscar(e.target.value)}
          onFocus={() => setAbertaEm(pathname)}
          onKeyDown={aoTeclarNoCampo}
        />
        <kbd className="busca-atalho" aria-hidden="true">
          Ctrl + K
        </kbd>
        <button type="button" className="botao-icone busca-fechar" aria-label="Fechar a busca" onClick={fechar}>
          <Icone nome="fechar" tamanho={18} />
        </button>
      </div>
      <div id={idLista} className="busca-lista" role="listbox" aria-label="Resultados da busca" hidden={!mostrarLista}>
        {estado.carregando && !ordem.length ? (
          <p className="busca-aviso">Buscando…</p>
        ) : estado.erro ? (
          <p className="busca-aviso">A busca não respondeu. Tente de novo.</p>
        ) : !ordem.length ? (
          <p className="busca-aviso">Nada encontrado para “{texto.trim()}”.</p>
        ) : (
          grupos.map((g) => (
            <div key={g.tipo} role="group" aria-labelledby={`${id}-g-${g.tipo}`} className="busca-grupo">
              <p id={`${id}-g-${g.tipo}`} className="busca-grupo-titulo">
                {g.rotulo}
              </p>
              {g.itens.map((r) => (
                <Link
                  key={`${r.tipo}-${r.href}-${r.indice}`}
                  id={idOpcao(r.indice)}
                  href={r.href}
                  role="option"
                  aria-selected={r.indice === ativo}
                  className="busca-item"
                  tabIndex={-1}
                  onMouseEnter={() => setAtivo(r.indice)}
                  onClick={() => {
                    fechar();
                    setTexto("");
                    setEstado(VAZIO);
                  }}
                >
                  <span className="busca-item-titulo">{r.titulo}</span>
                  {r.subtitulo ? <span className="busca-item-sub">{r.subtitulo}</span> : null}
                </Link>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
