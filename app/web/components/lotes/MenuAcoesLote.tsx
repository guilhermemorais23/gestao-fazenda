"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import Icone from "../Icone";
import type { AcaoLote } from "../../lib/listaLotes.ts";

type Props = { acoes: AcaoLote[]; quem: string };

// "⋯" de cada lote (mesmo comportamento do menu de Estoque e Animais, que têm a chave tipada):
// só as ações que o perfil pode fazer, cada uma levando à tela real (ficha, pesar, transferir...).
// Teclado: Enter/Espaço/↓ abrem, ↑/↓/Home/End andam, Esc fecha e devolve o foco, Tab fecha.
export default function MenuAcoesLote({ acoes, quem }: Props) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const caixaRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!aberto) return;
    menuRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    function aoTocarFora(e: PointerEvent) {
      if (!caixaRef.current?.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("pointerdown", aoTocarFora);
    return () => document.removeEventListener("pointerdown", aoTocarFora);
  }, [aberto]);

  function aoTeclarMenu(e: KeyboardEvent<HTMLUListElement>) {
    const itens = [...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const i = itens.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      setAberto(false);
      botaoRef.current?.focus();
    } else if (e.key === "Tab") setAberto(false);
    else if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const n = itens.length;
      const alvo = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : e.key === "ArrowDown" ? (i + 1) % n : (i - 1 + n) % n;
      itens[alvo]?.focus();
    }
  }

  return (
    <div className="menu-acoes" ref={caixaRef}>
      <button
        ref={botaoRef}
        type="button"
        className="botao-linha"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? id : undefined}
        aria-label={`Mais ações de ${quem}`}
        title="Mais ações"
        onClick={() => setAberto((a) => !a)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !aberto) {
            e.preventDefault();
            setAberto(true);
          }
        }}
      >
        <Icone nome="reticencias" tamanho={18} />
      </button>
      {aberto ? (
        <ul id={id} ref={menuRef} role="menu" aria-label={`Ações de ${quem}`} className="menu-acoes-lista" onKeyDown={aoTeclarMenu}>
          {acoes.map((a) => (
            <li key={a.chave} role="none">
              <Link href={a.href} role="menuitem" tabIndex={-1} className="menu-acoes-item" onClick={() => setAberto(false)}>
                {a.rotulo}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
