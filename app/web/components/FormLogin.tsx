"use client";

import { useState } from "react";
import type { FormEvent } from "react";

// Envia login e senha para a API (pelo repasse /api do Next). O cookie HttpOnly volta na resposta;
// a página recarrega inteira no destino para o menu já vir do perfil certo.
export default function FormLogin({ volta }: { volta: string }) {
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    if (!login.trim() || !senha) {
      setErro("Informe o usuário e a senha.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ login, senha }) });
      if (r.ok) {
        window.location.assign(volta);
        return;
      }
      const j = (await r.json().catch(() => null)) as { erro?: string } | null;
      setErro(j?.erro ?? "Não foi possível entrar agora.");
    } catch {
      setErro("Não foi possível entrar agora. A API está ligada?");
    }
    setEnviando(false);
  }

  return (
    <form className="form-login" onSubmit={entrar} noValidate aria-busy={enviando || undefined}>
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
      <label className="campo">
        <span className="campo-rotulo">Usuário</span>
        <input type="text" name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={30} value={login} onChange={(e) => setLogin(e.target.value)} required />
      </label>
      <label className="campo">
        <span className="campo-rotulo">Senha</span>
        <input type="password" name="senha" autoComplete="current-password" maxLength={200} value={senha} onChange={(e) => setSenha(e.target.value)} required />
      </label>
      <button type="submit" className="botao botao-principal" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
