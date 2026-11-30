"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { CAMPOS_FORM_ATIVIDADE, camposDaApiManejo, corpoDaAtividade, valoresIniciaisAtividade } from "../../lib/manejo.ts";
import type { ValoresAtividade } from "../../lib/manejo.ts";
import type { OpcoesAtividades } from "../../lib/tipos.ts";
import { AcoesForm, Campo, ResumoErros, useEnvio } from "../form/Campos";

const ROTULOS: Record<string, string> = {
  titulo: "Título",
  tipo: "Tipo",
  data: "Data",
  hora: "Hora",
  responsavelId: "Responsável",
  loteId: "Lote",
  localId: "Local",
  animalCodigo: "Animal",
  descricao: "Descrição",
};

// Nova atividade da equipe (spec 16): título, tipo, data/hora, responsável e onde.
export default function FormAtividade({ opcoes }: { opcoes: OpcoesAtividades }) {
  const router = useRouter();
  const [v, setV] = useState<ValoresAtividade>(() => valoresIniciaisAtividade(opcoes.hoje));
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;

  function mudar(campo: keyof ValoresAtividade, valor: string) {
    setV((a) => ({ ...a, [campo]: valor }));
    envio.limpar(campo);
  }

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    envio.comecar();
    const r = await enviarJson("/api/atividades", "POST", corpoDaAtividade(v));
    if (r.tipo === "ok") {
      router.push("/manejo/atividades?salvo=atividade");
      router.refresh();
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(camposDaApiManejo(r.campos), CAMPOS_FORM_ATIVIDADE), r.erro);
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  const escolha = (campo: "responsavelId" | "loteId" | "localId", lista: { id: number; nome: string }[], vazio: string) => (
    <select {...ligar(campo)} value={v[campo]} onChange={(e) => mudar(campo, e.target.value)}>
      <option value="">{vazio}</option>
      {lista.map((x) => (
        <option key={x.id} value={String(x.id)}>
          {x.nome}
        </option>
      ))}
    </select>
  );

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />
      <fieldset className="grupo-form">
        <legend>Atividade</legend>
        <div className="grade-form">
          <Campo campo="titulo" rotulo="Título" obrigatorio erro={erroDe("titulo")}>
            <input {...ligar("titulo")} type="text" autoComplete="off" maxLength={opcoes.limites.titulo ?? 100} value={v.titulo} onChange={(e) => mudar("titulo", e.target.value)} placeholder="Ex.: Conferir cocho do confinamento" aria-required="true" />
          </Campo>
          <Campo campo="tipo" rotulo="Tipo" obrigatorio erro={erroDe("tipo")}>
            <select {...ligar("tipo")} value={v.tipo} onChange={(e) => mudar("tipo", e.target.value)}>
              {opcoes.tipos.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo campo="data" rotulo="Data" obrigatorio erro={erroDe("data")}>
            <input {...ligar("data")} type="date" value={v.data} onChange={(e) => mudar("data", e.target.value)} aria-required="true" />
          </Campo>
          <Campo campo="hora" rotulo="Hora (opcional)" erro={erroDe("hora")}>
            <input {...ligar("hora")} type="time" value={v.hora} onChange={(e) => mudar("hora", e.target.value)} />
          </Campo>
          <Campo campo="responsavelId" rotulo="Responsável" obrigatorio erro={erroDe("responsavelId")}>
            {escolha("responsavelId", opcoes.funcionarios.map((f) => ({ id: f.id, nome: `${f.nome} · ${f.funcao}` })), "Escolha")}
          </Campo>
          <Campo campo="loteId" rotulo="Lote (opcional)" erro={erroDe("loteId")}>
            {escolha("loteId", opcoes.lotes, "Nenhum")}
          </Campo>
          <Campo campo="localId" rotulo="Local (opcional)" erro={erroDe("localId")}>
            {escolha("localId", opcoes.locais, "Nenhum")}
          </Campo>
          <Campo campo="animalCodigo" rotulo="Animal (opcional)" erro={erroDe("animalCodigo")} dica="Ex.: BOI-012.">
            <input {...ligar("animalCodigo", true)} type="text" autoComplete="off" maxLength={10} value={v.animalCodigo} onChange={(e) => mudar("animalCodigo", e.target.value.toUpperCase())} />
          </Campo>
        </div>
        <Campo campo="descricao" rotulo="Descrição" erro={erroDe("descricao")}>
          <textarea {...ligar("descricao")} rows={3} maxLength={opcoes.limites.descricao ?? 500} value={v.descricao} onChange={(e) => mudar("descricao", e.target.value)} />
        </Campo>
        <p className="bloco-nota">Foto ou anexo da atividade: fora desta demonstração.</p>
      </fieldset>
      <AcoesForm
        enviando={enviando}
        rotulo="Criar atividade"
        cancelar={
          <Link href="/manejo/atividades" className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
