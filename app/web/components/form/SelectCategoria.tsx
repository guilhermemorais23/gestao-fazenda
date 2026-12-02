"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent, SelectHTMLAttributes } from "react";
import { NOVA_CATEGORIA, corpoCategoria, maxCategoria } from "../../lib/categorias.ts";
import type { ContextoCategoria, OpcaoCategoria } from "../../lib/categorias.ts";
import { modoDaPagina } from "../../lib/envio.ts";
import { cabecalhosEscrita } from "../../lib/modo.ts";

type Props = {
  /** Atributos do select (id, name, aria-*) com value e onChange controlados pelo formulário. */
  selectProps: SelectHTMLAttributes<HTMLSelectElement> & { value: string; onChange: (e: ChangeEvent<HTMLSelectElement>) => void };
  opcoes: readonly OpcaoCategoria[];
  contexto: ContextoCategoria;
  /** Só para animal: a categoria nova vale para esta espécie. */
  especie?: string | null;
  /** Quando ainda não dá para criar (ex.: lançamento sem tipo), o motivo aparece no lugar da caixa. */
  bloqueio?: string | null;
  vazio?: string;
  /** Categoria criada (ou a que já existia com o mesmo nome): o formulário a escolhe. */
  onCriada: (c: OpcaoCategoria) => void;
};

// Campo Categoria com "+ Nova categoria" no começo da lista: abre uma caixa para escrever o
// nome, cria na API (POST /api/categorias) e já deixa a nova escolhida.
export default function SelectCategoria({ selectProps, opcoes, contexto, especie = null, bloqueio = null, vazio = "Escolha", onCriada }: Props) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const caixa = useRef<HTMLInputElement>(null);
  const idCaixa = `${selectProps.id ?? contexto}-nova`;

  function abrir() {
    setAberto(true);
    setErro(bloqueio);
    requestAnimationFrame(() => caixa.current?.focus());
  }

  function fechar() {
    setAberto(false);
    setTexto("");
    setErro(null);
  }

  async function adicionar() {
    if (enviando || bloqueio) return;
    const r = corpoCategoria(contexto, especie, texto);
    if ("erro" in r) {
      setErro(r.erro);
      return;
    }
    setEnviando(true);
    try {
      const resp = await fetch("/api/categorias", {
        method: "POST",
        // Parte 11 (D7): 409 da troca de modo não traz categoria: cai na mensagem da API abaixo.
        headers: cabecalhosEscrita(modoDaPagina()),
        body: JSON.stringify(r.corpo),
      });
      const json: unknown = await resp.json().catch(() => null);
      const corpo = json && typeof json === "object" ? (json as { categoria?: OpcaoCategoria; erro?: string }) : {};
      const c = corpo.categoria;
      // 201 = criada; 409 = já existia com esse nome: escolhe a existente.
      if ((resp.status === 201 || resp.status === 409) && c && typeof c.valor === "string") {
        onCriada({ valor: c.valor, rotulo: typeof c.rotulo === "string" ? c.rotulo : c.valor });
        fechar();
      } else {
        setErro(typeof corpo.erro === "string" ? corpo.erro : "Não foi possível criar a categoria agora. Tente de novo.");
      }
    } catch {
      setErro("Não foi possível criar a categoria agora. A API está ligada?");
    } finally {
      setEnviando(false);
    }
  }

  function teclas(e: KeyboardEvent<HTMLInputElement>) {
    // Enter cria a categoria (não envia o formulário inteiro); Esc fecha a caixa.
    if (e.key === "Enter") {
      e.preventDefault();
      void adicionar();
    } else if (e.key === "Escape") {
      e.preventDefault();
      fechar();
    }
  }

  return (
    <>
      <select
        {...selectProps}
        onChange={(e) => {
          if (e.target.value === NOVA_CATEGORIA) abrir();
          else selectProps.onChange(e);
        }}
      >
        <option value="">{vazio}</option>
        <option value={NOVA_CATEGORIA}>+ Nova categoria</option>
        {opcoes.map((c) => (
          <option key={c.valor} value={c.valor}>
            {c.rotulo}
          </option>
        ))}
      </select>
      {aberto ? (
        <div className="nova-categoria" role="group" aria-label="Nova categoria">
          <label htmlFor={idCaixa} className="sr-only">
            Nome da nova categoria
          </label>
          <input
            ref={caixa}
            id={idCaixa}
            type="text"
            value={texto}
            maxLength={maxCategoria(contexto)}
            placeholder="Nome da nova categoria"
            autoComplete="off"
            disabled={bloqueio !== null}
            onChange={(e) => {
              setTexto(e.target.value);
              if (erro && !bloqueio) setErro(null);
            }}
            onKeyDown={teclas}
          />
          <div className="nova-categoria-botoes">
            <button type="button" className="botao botao-principal botao-pequeno" onClick={() => void adicionar()} disabled={enviando || bloqueio !== null}>
              {enviando ? "Criando…" : "Adicionar"}
            </button>
            <button type="button" className="botao botao-secundario botao-pequeno" onClick={fechar}>
              Cancelar
            </button>
          </div>
          {erro ? (
            <p className="campo-erro" role="alert">
              {erro}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
