"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { CAMPOS_FORM_REPRODUCAO, camposDaApiManejo, corpoDaReproducao, valoresIniciaisReproducao } from "../../lib/manejo.ts";
import type { ValoresReproducao } from "../../lib/manejo.ts";
import type { OpcoesReproducao } from "../../lib/tipos.ts";
import { AcoesForm, Campo, ResumoErros, useEnvio } from "../form/Campos";

const ROTULOS: Record<string, string> = {
  femea: "Fêmea",
  tipo: "Tipo",
  data: "Data",
  macho: "Reprodutor",
  resultado: "Resultado",
  previsaoParto: "Previsão de parto",
  filhote: "Filhote",
  responsavel: "Responsável",
  observacao: "Observação",
};

// Evento reprodutivo (spec 11): só registro. A previsão de parto é a informada por quem registra.
export default function FormReproducao({ opcoes, femea, tipo = null }: { opcoes: OpcoesReproducao; femea: string; tipo?: string | null }) {
  const router = useRouter();
  const [v, setV] = useState<ValoresReproducao>(() => {
    const v0 = valoresIniciaisReproducao(opcoes.hoje, femea);
    // ?tipo=parto vindo de "Registrar parto": só vale um tipo que a API oferece.
    return tipo && opcoes.tipos.some((t) => t.valor === tipo) ? { ...v0, tipo } : v0;
  });
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;
  const especie = opcoes.femeas.find((f) => f.codigo === v.femea.toUpperCase())?.especie ?? null;
  const machos = especie ? opcoes.machos.filter((m) => m.especie === especie) : opcoes.machos;
  const resultados = opcoes.resultados.filter((r) => r.tipos.includes(v.tipo));
  const temMacho = v.tipo === "cobertura" || v.tipo === "inseminacao";

  function mudar(campo: keyof ValoresReproducao, valor: string) {
    setV((a) => ({ ...a, [campo]: valor, ...(campo === "tipo" ? { resultado: "" } : {}) }));
    envio.limpar(campo);
  }

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    envio.comecar();
    const r = await enviarJson("/api/manejo/reproducao", "POST", corpoDaReproducao(v));
    if (r.tipo === "ok") {
      router.push("/manejo/reproducao?salvo=reproducao");
      router.refresh();
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(camposDaApiManejo(r.campos), CAMPOS_FORM_REPRODUCAO), r.erro);
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  const codigo = (campo: "femea" | "macho" | "filhote", lista: string) => ({
    ...ligar(campo),
    type: "text",
    autoComplete: "off",
    maxLength: 10,
    list: lista,
    value: v[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value.toUpperCase()),
  });

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />
      <datalist id="lista-femeas">
        {opcoes.femeas.map((f) => (
          <option key={f.codigo} value={f.codigo}>
            {f.nome ?? f.codigo}
          </option>
        ))}
      </datalist>
      <datalist id="lista-machos">
        {machos.map((m) => (
          <option key={m.codigo} value={m.codigo}>
            {m.nome ?? m.codigo}
          </option>
        ))}
      </datalist>
      <fieldset className="grupo-form">
        <legend>Evento</legend>
        <div className="grade-form">
          <Campo campo="femea" rotulo="Fêmea (código)" obrigatorio erro={erroDe("femea")} dica="Ex.: OVI-012.">
            <input {...codigo("femea", "lista-femeas")} {...ligar("femea", true)} aria-required="true" />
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
            <input {...ligar("data")} type="date" max={opcoes.hoje} value={v.data} onChange={(e) => mudar("data", e.target.value)} aria-required="true" />
          </Campo>
          {temMacho ? (
            <Campo campo="macho" rotulo="Reprodutor (opcional)" erro={erroDe("macho")}>
              <input {...codigo("macho", "lista-machos")} />
            </Campo>
          ) : null}
          {resultados.length > 0 ? (
            <Campo campo="resultado" rotulo="Resultado" erro={erroDe("resultado")}>
              <select {...ligar("resultado")} value={v.resultado} onChange={(e) => mudar("resultado", e.target.value)}>
                <option value="">Não informado</option>
                {resultados.map((r) => (
                  <option key={r.valor} value={r.valor}>
                    {r.rotulo}
                  </option>
                ))}
              </select>
            </Campo>
          ) : null}
          {v.tipo !== "parto" ? (
            <Campo campo="previsaoParto" rotulo="Previsão de parto (opcional)" erro={erroDe("previsaoParto")} dica="Informada pelo profissional. Abre um alerta.">
              <input {...ligar("previsaoParto", true)} type="date" min={v.data || undefined} value={v.previsaoParto} onChange={(e) => mudar("previsaoParto", e.target.value)} />
            </Campo>
          ) : (
            <Campo campo="filhote" rotulo="Filhote (código, opcional)" erro={erroDe("filhote")} dica="Cadastre o filhote em Animais e ligue aqui.">
              <input {...codigo("filhote", "")} {...ligar("filhote", true)} />
            </Campo>
          )}
          <Campo campo="responsavel" rotulo="Responsável" erro={erroDe("responsavel")}>
            <input {...ligar("responsavel")} type="text" autoComplete="off" maxLength={opcoes.limites.responsavel ?? 60} value={v.responsavel} onChange={(e) => mudar("responsavel", e.target.value)} />
          </Campo>
        </div>
        <Campo campo="observacao" rotulo="Observação" erro={erroDe("observacao")}>
          <textarea {...ligar("observacao")} rows={3} maxLength={opcoes.limites.observacao ?? 500} value={v.observacao} onChange={(e) => mudar("observacao", e.target.value)} />
        </Campo>
        <p className="bloco-nota">{opcoes.nota}</p>
      </fieldset>
      <AcoesForm
        enviando={enviando}
        rotulo="Registrar evento"
        cancelar={
          <Link href="/manejo/reproducao" className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
