"use client";

import type { ModoFazenda } from "../../lib/tipos.ts";
import { useTrocarModo } from "./BotaoModo";

const ROTULO = "Modo demonstração";

/**
 * Chave "Modo demonstração" da barra lateral (Parte 11, D2). Fica sempre no mesmo lugar; com a
 * barra recolhida sobra só o trilho (o nome continua para o leitor de tela e no title).
 */
export default function ChaveModo({ modo, recolhido }: { modo: ModoFazenda; recolhido: boolean }) {
  const { trocar, pendente, erro } = useTrocarModo();
  const ligado = modo === "demo";
  return (
    <div className="chave-modo">
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-busy={pendente || undefined}
        className="chave-modo-botao"
        title={recolhido ? `${ROTULO}: ${ligado ? "ligado" : "desligado"}` : undefined}
        disabled={pendente}
        onClick={() => void trocar(ligado ? "cliente" : "demo")}
      >
        <span className="chave-modo-trilho" aria-hidden="true">
          <span className="chave-modo-bolinha" />
        </span>
        <span className="menu-texto">{ROTULO}</span>
      </button>
      {erro ? (
        <p className="chave-modo-erro menu-texto" role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
