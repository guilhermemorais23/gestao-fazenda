"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icone from "../../Icone";
import { SEM_RESPOSTA, enviarJson } from "../../../lib/envio.ts";
import type { AcaoEvento } from "../../../lib/agenda.ts";

// "⋯" de cada item da agenda: abre a tela de verdade (link) ou faz a ação na hora (concluir/
// reabrir atividade, PATCH na API) e recarrega a página. Só chega aqui o que o perfil pode fazer.
// Teclado igual ao menu da lista de animais: ↑/↓/Home/End andam, Esc fecha e devolve o foco.
export default function MenuEvento({ acoes, quem }: { acoes: AcaoEvento[]; quem: string }) {
  const id = useId();
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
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

  async function agir(url: string, corpo: Record<string, unknown>) {
    if (enviando) return;
    setAberto(false);
    setEnviando(true);
    setErro(null);
    const r = await enviarJson(url, "PATCH", corpo);
    setEnviando(false);
    if (r.tipo === "ok") {
      router.refresh();
      botaoRef.current?.focus();
    } else if (r.tipo === "campos") setErro(Object.values(r.campos)[0] ?? r.erro);
    else if (r.tipo === "nao-encontrado") setErro("Não encontrado: a página pode estar desatualizada.");
    else setErro(r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  return (
    <div className="menu-acoes agenda-menu" ref={caixaRef}>
      <button
        ref={botaoRef}
        type="button"
        className="botao-linha"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? id : undefined}
        aria-label={enviando ? `Salvando: ${quem}` : `Mais ações de ${quem}`}
        title="Mais ações"
        disabled={enviando}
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
              {a.tipo === "link" ? (
                <Link href={a.href} role="menuitem" tabIndex={-1} className="menu-acoes-item" onClick={() => setAberto(false)}>
                  {a.rotulo}
                </Link>
              ) : (
                <button type="button" role="menuitem" tabIndex={-1} className="menu-acoes-item agenda-menu-botao" onClick={() => agir(a.url, a.corpo)}>
                  {a.rotulo}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {erro ? (
        <span className="campo-erro agenda-menu-erro" role="alert">
          {erro}
        </span>
      ) : null}
    </div>
  );
}
