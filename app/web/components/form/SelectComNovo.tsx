"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, KeyboardEvent, SelectHTMLAttributes } from "react";
import { MAX_NOME_ITEM, NOVO_ITEM, lerCriado } from "../../lib/novoItem.ts";
import type { Opcao } from "../../lib/novoItem.ts";
import { modoDaPagina } from "../../lib/envio.ts";
import { cabecalhosEscrita } from "../../lib/modo.ts";

type Props = {
  selectProps: SelectHTMLAttributes<HTMLSelectElement> & { value: string; onChange: (e: ChangeEvent<HTMLSelectElement>) => void };
  opcoes: readonly Opcao[];
  vazio: string;
  /** Ex.: "+ Novo local". */
  rotuloNovo: string;
  /** Ex.: "Nome do novo local". */
  rotuloNome: string;
  /** Segundo campo obrigatório (tipo do local, objetivo do lote). */
  extra: { rotulo: string; opcoes: readonly Opcao[]; inicial: string };
  /** POST de criação: /api/locais ou /api/lotes. */
  url: string;
  /** Monta o corpo ou devolve o motivo de não dar ainda (ex.: falta o local). */
  montar: (nome: string, extra: string) => { corpo: Record<string, string | number> } | { erro: string };
  onCriado: (o: Opcao) => void;
};

// Select com "+ Novo ..." no começo: abre uma caixa com o nome e um segundo campo, cria na API e
// já deixa o item novo escolhido (mesmo jeito do "+ Nova categoria").
export default function SelectComNovo({ selectProps, opcoes, vazio, rotuloNovo, rotuloNome, extra, url, montar, onCriado }: Props) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [valorExtra, setValorExtra] = useState(extra.inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const caixa = useRef<HTMLInputElement>(null);
  const base = `${selectProps.id ?? url.replace(/\W/g, "")}-novo`;

  function fechar() {
    setAberto(false);
    setNome("");
    setErro(null);
  }

  async function adicionar() {
    if (enviando) return;
    const r = montar(nome, valorExtra);
    if ("erro" in r) {
      setErro(r.erro);
      return;
    }
    setEnviando(true);
    try {
      const resp = await fetch(url, { method: "POST", headers: cabecalhosEscrita(modoDaPagina()), body: JSON.stringify(r.corpo) });
      const lido = lerCriado(resp.status, await resp.json().catch(() => null));
      if ("id" in lido) {
        onCriado({ valor: String(lido.id), rotulo: String(r.corpo.nome) });
        fechar();
      } else setErro(lido.erro);
    } catch {
      setErro("Não foi possível criar agora. A API está ligada?");
    } finally {
      setEnviando(false);
    }
  }

  function teclas(e: KeyboardEvent<HTMLInputElement>) {
    // Enter cria (não envia o formulário inteiro); Esc fecha a caixa.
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
          if (e.target.value === NOVO_ITEM) {
            setAberto(true);
            setErro(null);
            requestAnimationFrame(() => caixa.current?.focus());
          } else selectProps.onChange(e);
        }}
      >
        <option value="">{vazio}</option>
        <option value={NOVO_ITEM}>{rotuloNovo}</option>
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
      {aberto ? (
        <div className="nova-categoria" role="group" aria-label={rotuloNovo.replace(/^\+\s*/, "")}>
          <label htmlFor={`${base}-nome`}>{rotuloNome}</label>
          <input
            ref={caixa}
            id={`${base}-nome`}
            type="text"
            value={nome}
            maxLength={MAX_NOME_ITEM}
            autoComplete="off"
            onChange={(e) => {
              setNome(e.target.value);
              if (erro) setErro(null);
            }}
            onKeyDown={teclas}
          />
          <label htmlFor={`${base}-extra`}>{extra.rotulo}</label>
          <select id={`${base}-extra`} value={valorExtra} onChange={(e) => setValorExtra(e.target.value)}>
            {extra.opcoes.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
          <div className="nova-categoria-botoes">
            <button type="button" className="botao botao-principal botao-pequeno" onClick={() => void adicionar()} disabled={enviando}>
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
