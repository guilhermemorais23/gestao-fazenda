"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { data, kg } from "../../lib/formato.ts";
import { LIMITES_PESAGEM } from "../../lib/pesagens.ts";

type Props = { id: number; dataPesagem: string; pesoKg: number };

// D3: anular uma pesagem lançada errada, com motivo. Nada é apagado: a pesagem fica na ficha
// como "anulada" e sai do gráfico, do GMD e do Dashboard. Depois de anular, a ficha recarrega.
export default function AnularPesagem({ id, dataPesagem, pesoKg }: Props) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const refMotivo = useRef<HTMLInputElement>(null);
  const campo = `motivo-anular-${id}`;
  const descricao = `${data(dataPesagem)}, ${kg(pesoKg)}`;

  // Abre por um toque em "Anular": o foco vai direto para o motivo.
  function abrir() {
    flushSync(() => setAberto(true));
    refMotivo.current?.focus();
  }

  if (!aberto) {
    return (
      <button type="button" className="botao botao-secundario botao-pequeno" onClick={abrir} aria-label={`Anular a pesagem de ${descricao}`}>
        Anular
      </button>
    );
  }

  async function anular(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    const r = await enviarJson(`/api/pesagens/${encodeURIComponent(String(id))}/anular`, "POST", { motivo: motivo.trim() === "" ? null : motivo.trim() });
    setEnviando(false);
    if (r.tipo === "ok") {
      setAberto(false);
      router.refresh();
      return;
    }
    if (r.tipo === "campos") setErro(r.campos.motivo ?? r.erro);
    else if (r.tipo === "nao-encontrado") setErro("Pesagem não encontrada.");
    else setErro(r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  return (
    <form className="form-anular" noValidate onSubmit={anular} aria-busy={enviando || undefined}>
      <div className="campo" data-erro={erro ? true : undefined}>
        <label htmlFor={campo}>Motivo da anulação ({descricao})</label>
        <input
          id={campo}
          type="text"
          autoComplete="off"
          maxLength={LIMITES_PESAGEM.motivo}
          value={motivo}
          onChange={(e) => {
            setMotivo(e.target.value);
            setErro(null);
          }}
          placeholder="Ex.: peso digitado errado"
          aria-required="true"
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${campo}-erro` : undefined}
          ref={refMotivo}
        />
        {erro ? (
          <p id={`${campo}-erro`} className="campo-erro" role="alert">
            {erro}
          </p>
        ) : null}
      </div>
      <div className="acoes-form">
        <button type="submit" className="botao botao-principal botao-pequeno" disabled={enviando}>
          {enviando ? "Anulando…" : "Confirmar anulação"}
        </button>
        <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => setAberto(false)} disabled={enviando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
