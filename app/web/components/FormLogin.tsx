
"use client";

import { useState } from "react";
import type { FormEvent } from "react";

// Envia login e senha para a API (pelo repasse /api do Next).
// O cookie HttpOnly volta na resposta; a página recarrega inteira no destino.
export default function FormLogin({ volta }: { volta: string }) {
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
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
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login, senha }),
      });

      if (r.ok) {
        window.location.assign(volta);
        return;
      }

      const j = (await r.json().catch(() => null)) as {
        erro?: string;
      } | null;

      setErro(j?.erro ?? "Não foi possível entrar agora.");
    } catch {
      setErro("Não foi possível entrar agora. A API está ligada?");
    }

    setEnviando(false);
  }

  return (
    <form
      className="form-login"
      onSubmit={entrar}
      noValidate
      aria-busy={enviando || undefined}
    >
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}

      <label className="campo">
        <span className="campo-rotulo">Usuário</span>

        <input
          type="text"
          name="usuario"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={30}
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          required
        />
      </label>

      <label className="campo">
        <span className="campo-rotulo">Senha</span>

        <div className="campo-senha">
          <input
            type={mostrarSenha ? "text" : "password"}
            name="senha"
            autoComplete="current-password"
            maxLength={200}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />

          <button
            type="button"
            className="botao-olho"
            onClick={() => setMostrarSenha((atual) => !atual)}
            aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
            title={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {mostrarSenha ? (
                <>
                  <path d="M3 3l18 18" />
                  <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                  <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.2 0 8.7 4.5 9.5 6-.3.6-1.3 2-2.8 3.4" />
                  <path d="M6.2 6.2C4.3 7.5 3 9.4 2.5 11c.8 1.5 4.3 6 9.5 6 1 0 1.9-.2 2.7-.5" />
                </>
              ) : (
                <>
                  <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
                  <circle cx="12" cy="12" r="2.5" />
                </>
              )}
            </svg>
          </button>
        </div>
      </label>

      <button
        type="submit"
        className="botao botao-principal"
        disabled={enviando}
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
