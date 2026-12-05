"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { ROTULO_ESPECIE, ROTULO_STATUS, ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { ocupacao } from "../../lib/locais.ts";
import { hrefLote } from "../../lib/lotes.ts";
import {
  CAMPOS_FORM_TRANSFERENCIA,
  LIMITE_MOTIVO,
  corpoDaTransferencia,
  errosDosAnimais,
  textoDestino,
  textoTransferidos,
} from "../../lib/transferencia.ts";
import type { ValoresTransferencia } from "../../lib/transferencia.ts";
import type { Especie, StatusAnimal } from "../../lib/tipos.ts";
import { AcoesForm, Campo, ResumoErros, idCampo, useEnvio } from "../form/Campos";
import { useRascunho } from "../form/useRascunho";

export type AnimalParaTransferir = {
  codigo: string;
  /** null = a API não conhece este código. */
  dados: { nome: string | null; especie: Especie; status: StatusAnimal; loteNome: string | null; localNome: string | null } | null;
};
export type LoteDestino = { id: number; nome: string; especie: Especie; localId: number | null; localNome: string | null };
export type LocalDestino = { id: number; nome: string; animais: number; capacidade: number | null };

type Props = {
  animais: AnimalParaTransferir[];
  lotes: LoteDestino[];
  locais: LocalDestino[];
  hoje: string;
  /** Para onde voltar (o lote de onde veio, a ficha ou a lista) e o texto do link. */
  voltar: { href: string; rotulo: string };
};

const ROTULOS: Record<string, string> = {
  animais: "Animais",
  loteDestinoId: "Lote de destino",
  semLote: "Lote de destino",
  localDestinoId: "Local de destino",
  data: "Data",
  motivo: "Motivo",
};

type Resultado = { n: number; aviso: string | null; destino: string; loteId: number | null; codigos: string[] };

// D1: um ou vários animais, mesma data e motivo; tudo ou nada. Se a API recusar um animal,
// nada é gravado e a lista mostra qual e por quê (dá para tirar o animal da lista e tentar de novo).
export default function FormTransferencia({ animais, lotes, locais, hoje, voltar }: Props) {
  const [lista, setLista] = useState<AnimalParaTransferir[]>(animais);
  const [valores, setValores] = useState<ValoresTransferencia>({ lote: "", local: "", data: hoje, motivo: "" });
  useRascunho(valores, setValores, "valores", { loteDestinoId: "lote", localDestinoId: "local" });
  const [porAnimal, setPorAnimal] = useState<Record<string, string>>({});
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;

  // Só lotes da espécie dos animais (se forem de uma espécie só); a API confere de novo.
  const especies = [...new Set(lista.flatMap((a) => (a.dados ? [a.dados.especie] : [])))];
  const lotesDaEspecie = especies.length === 1 ? lotes.filter((l) => l.especie === especies[0]) : lotes;
  const loteEscolhido = lotes.find((l) => String(l.id) === valores.lote) ?? null;
  const localEscolhido = locais.find((l) => String(l.id) === valores.local) ?? null;
  const textoLocalPadrao = loteEscolhido
    ? `Local do lote${loteEscolhido.localNome ? ` (${loteEscolhido.localNome})` : ""}`
    : "Continuar no local atual";

  function mudar(campo: keyof ValoresTransferencia, valor: string) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    const api = campo === "lote" ? ["loteDestinoId", "semLote"] : campo === "local" ? ["localDestinoId"] : [campo];
    for (const c of api) envio.limpar(c);
  }

  function tirar(codigo: string) {
    setLista((l) => l.filter((a) => a.codigo !== codigo));
    setPorAnimal((m) => {
      const novo = { ...m };
      delete novo[codigo];
      return novo;
    });
    envio.limpar("animais");
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const codigos = lista.map((a) => a.codigo);
    const r = await enviarJson("/api/movimentacoes", "POST", corpoDaTransferencia(codigos, valores));
    if (r.tipo === "ok") {
      const n = typeof r.json.movimentacoes === "number" ? r.json.movimentacoes : codigos.length;
      setPorAnimal({});
      setResultado({
        n,
        aviso: typeof r.json.aviso === "string" ? r.json.aviso : null,
        destino: textoDestino({ loteNome: loteEscolhido?.nome ?? null, localNome: localEscolhido?.nome ?? null, semLote: valores.lote === "sem" }),
        loteId: loteEscolhido?.id ?? null,
        codigos,
      });
      envio.mostrar([], null);
      return;
    }
    if (r.tipo === "campos") {
      setPorAnimal(errosDosAnimais(r.json));
      // "Sem lote" e lote de destino são o mesmo controle na tela.
      const campos = { ...r.campos };
      if (campos.semLote && !campos.loteDestinoId) campos.loteDestinoId = campos.semLote;
      delete campos.semLote;
      envio.mostrar(ordenarErros(campos, CAMPOS_FORM_TRANSFERENCIA), r.erro);
      return;
    }
    setPorAnimal({});
    envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  if (resultado) {
    return (
      <div className="resultado-transferencia">
        <p className="aviso aviso-sucesso" role="status">
          {textoTransferidos(resultado.n)} Destino: {resultado.destino}.
        </p>
        {resultado.aviso ? (
          <p className="aviso aviso-suave" role="status">
            {resultado.aviso}. A capacidade só avisa; a transferência foi gravada.
          </p>
        ) : null}
        <div className="acoes-form">
          <Link href={voltar.href} className="botao botao-principal">
            {voltar.rotulo}
          </Link>
          {resultado.loteId !== null ? (
            <Link href={hrefLote(resultado.loteId)} className="botao botao-secundario">
              Ver lote de destino
            </Link>
          ) : null}
          {resultado.codigos.length === 1 ? (
            <Link href={`/animais/${encodeURIComponent(resultado.codigos[0])}?aba=movimentacoes`} className="botao botao-secundario">
              Ver movimentações de {resultado.codigos[0]}
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  const erroAnimais = erroDe("animais");

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />

      <fieldset className="grupo-form">
        <legend>Animais ({lista.length})</legend>
        <div id={idCampo("animais")} tabIndex={-1} className="campo" data-erro={erroAnimais ? true : undefined}>
          {lista.length === 0 ? <p className="lista-vazia">Nenhum animal na lista. Volte e escolha os animais.</p> : null}
          <ul className="lista-selecao">
            {lista.map((a) => {
              const erro = Object.hasOwn(porAnimal, a.codigo) ? porAnimal[a.codigo] : null;
              return (
                <li key={a.codigo} className="item-selecao" data-erro={erro ? true : undefined}>
                  <div className="item-selecao-texto">
                    <span className="codigo-animal">{a.codigo}</span>
                    {a.dados?.nome ? <span className="cartao-nome"> {a.dados.nome}</span> : null}
                    <span className="cartao-meta bloco-linha">
                      {a.dados
                        ? `${ROTULO_ESPECIE[a.dados.especie]} · ${a.dados.loteNome ? `Lote ${a.dados.loteNome}` : "Sem lote"} · ${a.dados.localNome ?? "sem local"}${
                            a.dados.status !== "ativo" ? ` · ${ROTULO_STATUS[a.dados.status]}` : ""
                          }`
                        : "Animal não encontrado"}
                    </span>
                    {erro ? <span className="campo-erro bloco-linha">{erro}</span> : null}
                  </div>
                  {lista.length > 1 ? (
                    <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => tirar(a.codigo)} aria-label={`Tirar ${a.codigo} da lista`}>
                      Tirar
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {erroAnimais ? <p className="campo-erro">{erroAnimais}</p> : null}
        </div>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Destino</legend>
        <div className="grade-form">
          <Campo novo="lote" campo="loteDestinoId" rotulo="Lote de destino" erro={erroDe("loteDestinoId")} dica="O animal vai para o local do lote, a não ser que você escolha outro.">
            <select {...ligar("loteDestinoId", true)} value={valores.lote} onChange={(e) => mudar("lote", e.target.value)}>
              <option value="">Continuar no lote atual</option>
              <option value="sem">Sem lote (sair do lote)</option>
              {lotesDaEspecie.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.nome}
                  {especies.length === 1 ? "" : ` (${ROTULO_ESPECIE[l.especie]})`}
                  {l.localNome ? ` — ${l.localNome}` : ""}
                </option>
              ))}
            </select>
          </Campo>
          <Campo novo="local" campo="localDestinoId" rotulo="Local de destino" erro={erroDe("localDestinoId")} dica="Ocupação atual ao lado do nome. Passar da capacidade só avisa.">
            <select {...ligar("localDestinoId", true)} value={valores.local} onChange={(e) => mudar("local", e.target.value)}>
              <option value="">{textoLocalPadrao}</option>
              {locais.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.nome} — {ocupacao(l.animais, l.capacidade)}
                  {l.capacidade !== null && l.animais >= l.capacidade ? " (lotado)" : ""}
                </option>
              ))}
            </select>
          </Campo>
          <Campo campo="data" rotulo="Data da transferência" obrigatorio erro={erroDe("data")} dica="Não pode ser no futuro nem antes da entrada ou da última transferência.">
            <input {...ligar("data", true)} type="date" max={hoje} value={valores.data} onChange={(e) => mudar("data", e.target.value)} aria-required="true" />
          </Campo>
          <Campo campo="motivo" rotulo="Motivo" erro={erroDe("motivo")}>
            <input
              {...ligar("motivo")}
              type="text"
              autoComplete="off"
              maxLength={LIMITE_MOTIVO}
              value={valores.motivo}
              onChange={(e) => mudar("motivo", e.target.value)}
              placeholder="Ex.: fim da recria"
            />
          </Campo>
        </div>
        <p className="campo-dica" aria-live="polite">
          Destino: {textoDestino({ loteNome: loteEscolhido?.nome ?? null, localNome: localEscolhido?.nome ?? null, semLote: valores.lote === "sem" })}
        </p>
      </fieldset>

      <AcoesForm
        enviando={enviando}
        rotulo={lista.length === 1 ? "Transferir animal" : `Transferir ${lista.length} animais`}
        cancelar={
          <Link href={voltar.href} className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
