"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";

// Anular um manejo lançado errado, com motivo (nunca apaga). Sai do custo e resolve o alerta dele.
export default function AnularManejo({ id }: { id: number }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (!aberto) {
    return (
      <button type="button" className="botao botao-secundario" onClick={() => setAberto(true)}>
        Anular manejo
      </button>
    );
  }

  async function anular(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    const r = await enviarJson(`/api/manejo/sanidade/${encodeURIComponent(String(id))}/anular`, "POST", { motivo: motivo.trim() || null });
    setEnviando(false);
    if (r.tipo === "ok") {
      router.push(`/manejo/sanidade/${id}?salvo=anulado`);
      router.refresh();
      return;
    }
    if (r.tipo === "campos") setErro(r.campos.motivo ?? r.erro);
    else setErro(r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  return (
    <form className="form-anular" noValidate onSubmit={anular} aria-busy={enviando || undefined}>
      <div className="campo" data-erro={erro ? true : undefined}>
        <label htmlFor="motivo-anular-manejo">Motivo da anulação</label>
        <input
          id="motivo-anular-manejo"
          type="text"
          autoComplete="off"
          autoFocus
          maxLength={200}
          value={motivo}
          onChange={(e) => {
            setMotivo(e.target.value);
            setErro(null);
          }}
          placeholder="Ex.: lançado no lote errado"
          aria-required="true"
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? "motivo-anular-manejo-erro" : undefined}
        />
        {erro ? (
          <p id="motivo-anular-manejo-erro" className="campo-erro" role="alert">
            {erro}
          </p>
        ) : null}
      </div>
      <div className="acoes-form">
        <button type="submit" className="botao botao-principal" disabled={enviando}>
          {enviando ? "Anulando…" : "Confirmar anulação"}
        </button>
        <button type="button" className="botao botao-secundario" onClick={() => setAberto(false)} disabled={enviando}>
          Desistir
        </button>
      </div>
    </form>
  );
}
