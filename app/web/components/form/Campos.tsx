"use client";

// Peças comuns dos formulários (animal, lote, local e transferência): campo com rótulo,
// dica e erro ligados para o leitor de tela; campo só de leitura; resumo dos erros; e o
// estado de envio com foco no primeiro erro.
import { useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { flushSync } from "react-dom";
import type { ErroDeCampo } from "../../lib/animais.ts";
import BotaoNovo from "./BotaoNovo";
import type { TipoNovo } from "../../lib/novoItem.ts";

export const idCampo = (campo: string) => `campo-${campo}`;
export const idErro = (campo: string) => `erro-${campo}`;
export const idDica = (campo: string) => `dica-${campo}`;

type PropsCampo = {
  campo: string;
  rotulo: string;
  obrigatorio?: boolean;
  erro: string | null;
  dica?: string;
  rotuloOculto?: boolean;
  children: ReactNode;
  /** v1.1.1: "+" ao lado do campo, que leva à tela de cadastro (local, lote ou produto). */
  novo?: TipoNovo;
};

export function Campo({ campo, rotulo, obrigatorio, erro, dica, rotuloOculto, children, novo }: PropsCampo) {
  return (
    <div className="campo" data-erro={erro ? true : undefined}>
      <label htmlFor={idCampo(campo)} className={rotuloOculto ? "sr-only" : undefined}>
        {rotulo}
        {obrigatorio ? <span className="obrigatorio"> *</span> : null}
      </label>
      {novo ? (
        <div className="campo-com-novo">
          {children}
          <BotaoNovo tipo={novo} campo={campo} />
        </div>
      ) : (
        children
      )}
      {dica ? (
        <p id={idDica(campo)} className="campo-dica">
          {dica}
        </p>
      ) : null}
      <MensagemErro campo={campo} erro={erro} />
    </div>
  );
}

export function MensagemErro({ campo, erro }: { campo: string; erro: string | null }) {
  if (!erro) return null;
  return (
    <p id={idErro(campo)} className="campo-erro">
      {erro}
    </p>
  );
}

/** Campo que não muda nesta tela: o valor e o motivo (ou um link para onde muda), sem controle. */
export function Leitura({ rotulo, valor, motivo, dado }: { rotulo: string; valor: string; motivo: ReactNode; dado?: boolean }) {
  return (
    <div className="campo campo-leitura">
      <span className="campo-rotulo">{rotulo}</span>
      <p className={dado ? "campo-valor valor-dado" : "campo-valor"}>{valor}</p>
      <p className="campo-dica">{motivo}</p>
    </div>
  );
}

/** Resumo no topo: a mensagem geral e um link para cada campo com erro. */
export function ResumoErros({
  refResumo,
  erros,
  erroGeral,
  rotulos,
}: {
  refResumo: RefObject<HTMLDivElement | null>;
  erros: ErroDeCampo[];
  erroGeral: string | null;
  rotulos: Readonly<Record<string, string>>;
}) {
  const temErro = erros.length > 0 || erroGeral !== null;
  return (
    <div ref={refResumo} tabIndex={-1} className="resumo-erros" role={temErro ? "alert" : undefined} hidden={!temErro}>
      {temErro ? (
        <>
          <p className="resumo-erros-titulo">{erroGeral ?? "Confira os campos marcados."}</p>
          {erros.length ? (
            <ul>
              {erros.map((e) => (
                <li key={e.campo}>
                  <a href={`#${idCampo(e.campo)}`}>
                    {Object.hasOwn(rotulos, e.campo) ? rotulos[e.campo] : e.campo}: {e.mensagem}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** Estado de envio e erros de um formulário. `mostrar` põe o foco no primeiro campo com erro. */
export function useEnvio() {
  const [erros, setErros] = useState<ErroDeCampo[]>([]);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const refResumo = useRef<HTMLDivElement>(null);

  const erroDe = (campo: string) => erros.find((e) => e.campo === campo)?.mensagem ?? null;

  /** O erro do campo some quando a pessoa mexe nele (a API confere tudo de novo ao salvar). */
  function limpar(campo: string) {
    setErros((lista) => (lista.some((e) => e.campo === campo) ? lista.filter((e) => e.campo !== campo) : lista));
  }

  function comecar() {
    setEnviando(true);
    setErroGeral(null);
  }

  function mostrar(lista: ErroDeCampo[], geral: string | null) {
    flushSync(() => {
      setErros(lista);
      setErroGeral(geral);
      setEnviando(false);
    });
    // Foco no primeiro campo com erro; se o campo não está na tela, no resumo.
    const primeiro = lista.length ? document.getElementById(idCampo(lista[0].campo)) : null;
    if (primeiro) primeiro.focus();
    else refResumo.current?.focus();
  }

  /** Props comuns de um controle: id, erro e dica ligados para o leitor de tela. */
  const ligar = (campo: string, dica?: boolean) => {
    const erro = erroDe(campo);
    const descricao = [erro ? idErro(campo) : null, dica ? idDica(campo) : null].filter(Boolean).join(" ");
    return { id: idCampo(campo), "aria-invalid": erro ? true : undefined, "aria-describedby": descricao || undefined };
  };

  return { erros, erroGeral, enviando, refResumo, erroDe, limpar, comecar, mostrar, ligar };
}

/** Botões do fim do formulário: salvar, cancelar e o aviso de envio para o leitor de tela. */
export function AcoesForm({ enviando, rotulo, cancelar }: { enviando: boolean; rotulo: string; cancelar: ReactNode }) {
  return (
    <div className="acoes-form">
      <button type="submit" className="botao botao-principal" disabled={enviando}>
        {enviando ? "Salvando…" : rotulo}
      </button>
      {cancelar}
      <p className="filtros-status" aria-live="polite">
        {enviando ? "Enviando para a API…" : ""}
      </p>
    </div>
  );
}
