"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ROTULO_ESPECIE, ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import {
  CAMPOS_FORM_LOTE,
  LIMITES_LOTE,
  avisoMudancaLocal,
  corpoDaEdicaoLote,
  corpoDoLoteNovo,
  hrefLote,
  mudaLocal,
  valoresIniciaisLote,
} from "../../lib/lotes.ts";
import type { CampoLote, LoteParaForm, ValoresLote } from "../../lib/lotes.ts";
import type { OpcoesLotes } from "../../lib/tipos.ts";
import { AcoesForm, Campo, Leitura, ResumoErros, useEnvio } from "../form/Campos";
import { voltarDoCadastro } from "../../lib/novoItem.ts";
import { comCriado } from "../../lib/rascunho.ts";
import { useRascunho } from "../form/useRascunho";

type Props = {
  modo: "criar" | "editar";
  opcoes: OpcoesLotes;
  /** Na edição, o lote como está na API (com o nome do local, que pode ter saído da lista). */
  lote: (LoteParaForm & { localNome: string | null }) | null;
  /** Animais ativos no lote (edição): mudam de local junto (D2); com animais não encerra. */
  animaisAtivos: number;
  hoje: string;
};

const ROTULOS: Record<CampoLote, string> = {
  nome: "Nome",
  especie: "Espécie",
  objetivo: "Objetivo",
  dataFormacao: "Data de formação",
  localId: "Local",
  dataMudancaLocal: "Data da mudança de local",
  responsavel: "Responsável",
  status: "Status",
  observacoes: "Observações",
};

export default function FormLote({ modo, opcoes, lote, animaisAtivos, hoje }: Props) {
  const router = useRouter();
  const criar = modo === "criar";
  const [valores, setValores] = useState<ValoresLote>(() => valoresIniciaisLote(lote, hoje));
  useRascunho(valores, setValores);
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;

  // O local atual continua na lista mesmo se não estiver mais entre os que recebem animal.
  const locais =
    lote?.localId && !opcoes.locais.some((l) => l.id === lote.localId)
      ? [{ id: lote.localId, nome: lote.localNome ?? `Local ${lote.localId}`, tipo: "" }, ...opcoes.locais]
      : opcoes.locais;
  const trocouLocal = !criar && lote !== null && mudaLocal(valores, lote);
  const avisoLocal = trocouLocal ? avisoMudancaLocal(animaisAtivos) : null;

  function mudar(campo: CampoLote, valor: string) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    envio.limpar(campo);
  }

  const texto = (campo: CampoLote, dica?: boolean) => ({
    ...ligar(campo, dica),
    value: valores[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const r = criar
      ? await enviarJson("/api/lotes", "POST", corpoDoLoteNovo(valores))
      : await enviarJson(`/api/lotes/${encodeURIComponent(String(lote?.id ?? ""))}`, "PUT", corpoDaEdicaoLote(valores, lote!));
    if (r.tipo === "ok") {
      // v1.1.1: veio pelo "+" de outro formulário: volta para ele.
      const volta = criar ? voltarDoCadastro(window.location.search) : null;
      if (volta) {
        router.push(comCriado(volta, typeof r.json.id === "number" ? r.json.id : null));
        return;
      }
      const id = typeof r.json.id === "number" ? r.json.id : lote?.id;
      const movidos = typeof r.json.movimentacoes === "number" && r.json.movimentacoes > 0 ? `&movidos=${r.json.movimentacoes}` : "";
      // O botão continua desligado até o detalhe abrir; lá aparece o resultado e a capacidade (D3).
      if (id) router.push(`${hrefLote(id)}?salvo=${criar ? "criado" : "editado"}${movidos}`);
      else router.push("/lotes");
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(r.campos, CAMPOS_FORM_LOTE), r.erro);
    else if (r.tipo === "nao-encontrado") envio.mostrar([], "Este lote não foi encontrado. Volte para a lista e abra de novo.");
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />

      <p className="form-legenda">
        Campos com <span aria-hidden="true">*</span>
        <span className="sr-only">asterisco</span> são obrigatórios. A API confere todos os dados ao salvar.
      </p>

      <fieldset className="grupo-form">
        <legend>Lote</legend>
        <div className="grade-form">
          <Campo campo="nome" rotulo="Nome" obrigatorio erro={erroDe("nome")} dica="Não pode repetir o nome de outro lote.">
            <input {...texto("nome", true)} type="text" autoComplete="off" maxLength={LIMITES_LOTE.nome} aria-required="true" />
          </Campo>
          {criar ? (
            <Campo campo="especie" rotulo="Espécie" obrigatorio erro={erroDe("especie")} dica="Não muda depois de criado.">
              <select {...texto("especie", true)} aria-required="true">
                <option value="">Escolha</option>
                {opcoes.especies.map((e) => (
                  <option key={e.valor} value={e.valor}>
                    {ROTULO_ESPECIE[e.valor]}
                  </option>
                ))}
              </select>
            </Campo>
          ) : (
            <Leitura rotulo="Espécie" valor={ROTULO_ESPECIE[lote!.especie]} motivo="Definida no cadastro; não muda." />
          )}
          <Campo campo="objetivo" rotulo="Objetivo" obrigatorio erro={erroDe("objetivo")}>
            <select {...texto("objetivo")} aria-required="true">
              <option value="">Escolha</option>
              {opcoes.objetivos.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo campo="dataFormacao" rotulo="Data de formação" obrigatorio erro={erroDe("dataFormacao")}>
            <input {...texto("dataFormacao")} type="date" max={hoje} aria-required="true" />
          </Campo>
          <Campo campo="responsavel" rotulo="Responsável" erro={erroDe("responsavel")}>
            <input {...texto("responsavel")} type="text" autoComplete="off" maxLength={LIMITES_LOTE.responsavel} />
          </Campo>
        </div>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Local</legend>
        <div className="grade-form">
          <Campo
            novo="local"
            campo="localId"
            rotulo="Local"
            obrigatorio
            erro={erroDe("localId")}
            dica={criar ? "Pasto, piquete, curral, confinamento ou baia ativos." : "Mudar o local leva junto os animais do lote."}
          >
            <select {...texto("localId", true)} aria-required="true">
              <option value="">Escolha</option>
              {locais.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.nome}
                </option>
              ))}
            </select>
          </Campo>
          {trocouLocal && animaisAtivos > 0 ? (
            <Campo
              campo="dataMudancaLocal"
              rotulo="Data da mudança de local"
              erro={erroDe("dataMudancaLocal")}
              dica="Cada animal ganha uma movimentação nessa data. Vazia = hoje."
            >
              <input {...texto("dataMudancaLocal", true)} type="date" max={hoje} />
            </Campo>
          ) : null}
        </div>
        {avisoLocal ? (
          <p className="aviso aviso-suave" role="status">
            {avisoLocal} Cada um ganha uma linha no histórico.
          </p>
        ) : null}
      </fieldset>

      {criar ? null : (
        <fieldset className="grupo-form">
          <legend>Situação</legend>
          <div className="grade-form">
            <Campo
              campo="status"
              rotulo="Status"
              erro={erroDe("status")}
              dica={
                animaisAtivos > 0 && lote?.status !== "encerrado"
                  ? `Só encerra vazio: transfira ${animaisAtivos === 1 ? "o animal" : `os ${animaisAtivos} animais`} antes. O lote nunca é apagado.`
                  : "Lote encerrado não recebe animais. O lote nunca é apagado."
              }
            >
              <select {...texto("status", true)}>
                {opcoes.status.map((s) => (
                  <option key={s.valor} value={s.valor} disabled={s.valor === "encerrado" && animaisAtivos > 0 && lote?.status !== "encerrado"}>
                    {s.rotulo}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
        </fieldset>
      )}

      <fieldset className="grupo-form">
        <legend>Observações</legend>
        <Campo
          campo="observacoes"
          rotulo="Observações"
          erro={erroDe("observacoes")}
          dica={`${valores.observacoes.length} de ${LIMITES_LOTE.observacoes} caracteres.`}
          rotuloOculto
        >
          <textarea {...texto("observacoes", true)} rows={4} maxLength={LIMITES_LOTE.observacoes} />
        </Campo>
      </fieldset>

      <AcoesForm
        enviando={enviando}
        rotulo={criar ? "Cadastrar lote" : "Salvar alterações"}
        cancelar={
          <Link href={criar || !lote ? "/lotes" : hrefLote(lote.id)} className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
