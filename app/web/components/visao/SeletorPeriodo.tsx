"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { opcoesSemApi } from "../../lib/filtros.ts";
import type { Filtros as ValoresFiltro } from "../../lib/filtros.ts";
import type { OpcoesFiltro } from "../../lib/tipos.ts";
import Filtros from "../Filtros";
import Icone from "../Icone";

const ID = "painel-periodo";

// "📅 Últimos 30 dias ⌄": o filtro de período de sempre, com a cara da imagem. Abre um painel com
// os mesmos selects (período, espécie e lote), que mudam a URL na hora.
export default function SeletorPeriodo({ opcoes, atuais }: { opcoes: OpcoesFiltro | null; atuais: ValoresFiltro }) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const caixaRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAberto(false);
        botaoRef.current?.focus();
      }
    }
    function aoTocarFora(e: PointerEvent) {
      if (!caixaRef.current?.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("keydown", aoTeclar);
    document.addEventListener("pointerdown", aoTocarFora);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.removeEventListener("pointerdown", aoTocarFora);
    };
  }, [aberto]);

  const lista = opcoes ?? opcoesSemApi(atuais);
  const periodo = lista.periodos.find((p) => p.valor === atuais.periodo)?.rotulo ?? "Período";
  const extras = (atuais.especie !== null ? 1 : 0) + (atuais.lote !== null ? 1 : 0);

  return (
    <div className="seletor-periodo" ref={caixaRef}>
      <button ref={botaoRef} type="button" className="seletor-periodo-botao" aria-expanded={aberto} aria-controls={ID} onClick={() => setAberto((a) => !a)}>
        <Icone nome="calendario" tamanho={18} />
        <span>{periodo}</span>
        {extras ? <span className="seletor-periodo-extra">+{extras} {extras === 1 ? "filtro" : "filtros"}</span> : null}
        <Icone nome="seta-baixo" tamanho={16} />
        <span className="sr-only">: filtros da visão geral</span>
      </button>
      <div id={ID} className="seletor-periodo-painel" hidden={!aberto}>
        <Filtros opcoes={opcoes} atuais={atuais} base={pathname} />
      </div>
    </div>
  );
}
