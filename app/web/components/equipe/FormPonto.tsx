"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";

type Props = { url: string; funcionarioId: number | null; hoje: string; titulo: string };

// Ponto simplificado (spec 16): entrada e saída do dia em HH:MM. Mandar só a saída completa o dia.
// url = /api/equipe/ponto (admin, qualquer funcionário) ou /api/ponto/meu (o próprio).
export default function FormPonto({ url, funcionarioId, hoje, titulo }: Props) {
  const router = useRouter();
  const [dia, setDia] = useState(hoje);
  const [entrada, setEntrada] = useState("");
  const [saida, setSaida] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setMsg(null);
    const corpo: Record<string, unknown> = { data: dia, entrada: entrada || null, saida: saida || null };
    if (funcionarioId !== null) corpo.funcionarioId = funcionarioId;
    const r = await enviarJson(url, "POST", corpo);
    setEnviando(false);
    if (r.tipo === "ok") {
      setMsg({ tipo: "ok", texto: "Ponto registrado." });
      setEntrada("");
      setSaida("");
      router.refresh();
      return;
    }
    if (r.tipo === "campos") setMsg({ tipo: "erro", texto: Object.values(r.campos).join(" ") });
    else setMsg({ tipo: "erro", texto: r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA });
  }

  return (
    <form className="form-ponto" noValidate onSubmit={salvar} aria-busy={enviando || undefined} aria-label={titulo}>
      <div className="grade-ponto">
        <label className="campo">
          <span className="campo-rotulo">Dia</span>
          <input type="date" max={hoje} value={dia} onChange={(e) => setDia(e.target.value)} />
        </label>
        <label className="campo">
          <span className="campo-rotulo">Entrada</span>
          <input type="time" value={entrada} onChange={(e) => setEntrada(e.target.value)} />
        </label>
        <label className="campo">
          <span className="campo-rotulo">Saída</span>
          <input type="time" value={saida} onChange={(e) => setSaida(e.target.value)} />
        </label>
        <button type="submit" className="botao botao-principal" disabled={enviando}>
          {enviando ? "Salvando…" : "Registrar ponto"}
        </button>
      </div>
      {msg ? (
        <p className={msg.tipo === "ok" ? "aviso aviso-sucesso" : "aviso aviso-erro"} role={msg.tipo === "ok" ? "status" : "alert"}>
          {msg.texto}
        </p>
      ) : null}
      <p className="bloco-nota">Ponto demonstrativo: sem biometria, geolocalização, intervalo ou banco de horas.</p>
    </form>
  );
}
