"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { modoDaPagina } from "../../lib/envio.ts";
import { cabecalhosEscrita } from "../../lib/modo.ts";
import { EVENTO_TROCAR_NOME, MAX_NOME_USUARIO, devePerguntarNome, validarNome } from "../../lib/nomeUsuario.ts";
import type { ModoFazenda, Usuario } from "../../lib/tipos.ts";

// v1.1.0: no primeiro acesso à fazenda do cliente (fora da demonstração), admin e campo dizem como
// querem ser chamados. Depois não pergunta mais; dá para trocar pelo menu do usuário.
export default function PerguntaNome({ usuario, modo }: { usuario: Usuario; modo: ModoFazenda }) {
  const router = useRouter();
  const primeiraVez = devePerguntarNome(usuario, modo);
  const [aberto, setAberto] = useState(primeiraVez);
  const [nome, setNome] = useState(primeiraVez ? "" : usuario.nome);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const caixa = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const abrir = () => {
      setNome(usuario.nome);
      setErro(null);
      setAberto(true);
    };
    window.addEventListener(EVENTO_TROCAR_NOME, abrir);
    return () => window.removeEventListener(EVENTO_TROCAR_NOME, abrir);
  }, [usuario.nome]);

  useEffect(() => {
    if (aberto) caixa.current?.focus();
  }, [aberto]);

  if (!aberto) return null;

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const v = validarNome(nome);
    if ("erro" in v) {
      setErro(v.erro);
      return;
    }
    setEnviando(true);
    try {
      const resp = await fetch("/api/eu/nome", { method: "PUT", headers: cabecalhosEscrita(modoDaPagina()), body: JSON.stringify({ nome: v.nome }) });
      const json = (await resp.json().catch(() => null)) as { erro?: string } | null;
      if (resp.ok) {
        setAberto(false);
        router.refresh();
      } else setErro(typeof json?.erro === "string" ? json.erro : "Não foi possível salvar agora. Tente de novo.");
    } catch {
      setErro("Não foi possível salvar agora. A API está ligada?");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pergunta-nome-fundo">
      <div className="pergunta-nome" role="dialog" aria-modal="true" aria-labelledby="pergunta-nome-titulo">
        <h2 id="pergunta-nome-titulo">{primeiraVez ? "Bem-vindo!" : "Trocar meu nome"}</h2>
        <form onSubmit={salvar} noValidate>
          <label htmlFor="pergunta-nome-campo">Como gostaria de ser chamado?</label>
          <input
            ref={caixa}
            id="pergunta-nome-campo"
            type="text"
            value={nome}
            maxLength={MAX_NOME_USUARIO}
            autoComplete="nickname"
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? "pergunta-nome-erro" : undefined}
            onChange={(e) => {
              setNome(e.target.value);
              if (erro) setErro(null);
            }}
          />
          {erro ? (
            <p id="pergunta-nome-erro" className="campo-erro" role="alert">
              {erro}
            </p>
          ) : null}
          <div className="pergunta-nome-botoes">
            <button type="submit" className="botao botao-principal" disabled={enviando}>
              {enviando ? "Salvando…" : "Salvar"}
            </button>
            {primeiraVez ? null : (
              <button type="button" className="botao botao-secundario" onClick={() => setAberto(false)}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
