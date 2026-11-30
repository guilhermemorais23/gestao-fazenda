"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SEM_RESPOSTA, enviarJson } from "../lib/envio.ts";

type Props = { url: string; metodo?: "POST" | "PATCH"; corpo: Record<string, unknown>; rotulo: string; rotuloAria?: string; principal?: boolean };

// Uma ação de um toque (Parte 8): marcar alerta, concluir atividade. Depois recarrega a página do
// servidor. Erro aparece ao lado, em texto.
export default function BotaoAcao({ url, metodo = "PATCH", corpo, rotulo, rotuloAria, principal = false }: Props) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  async function agir() {
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    const r = await enviarJson(url, metodo, corpo);
    setEnviando(false);
    if (r.tipo === "ok") {
      router.refresh();
      return;
    }
    if (r.tipo === "campos") setErro(Object.values(r.campos)[0] ?? r.erro);
    else if (r.tipo === "nao-encontrado") setErro("Não encontrado: a página pode estar desatualizada.");
    else setErro(r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }
  return (
    <span className="botao-acao">
      <button type="button" className={`botao botao-pequeno ${principal ? "botao-principal" : "botao-secundario"}`} onClick={agir} disabled={enviando} aria-label={rotuloAria}>
        {enviando ? "Salvando…" : rotulo}
      </button>
      {erro ? (
        <span className="campo-erro" role="alert">
          {erro}
        </span>
      ) : null}
    </span>
  );
}
