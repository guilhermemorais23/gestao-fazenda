"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { CAMPOS_FORM_MANEJO, camposDaApiManejo, corpoDoManejo, hrefManejo, valoresIniciaisManejo } from "../../lib/manejo.ts";
import type { ValoresManejo } from "../../lib/manejo.ts";
import type { OpcoesManejo } from "../../lib/tipos.ts";
import { AcoesForm, Campo, ResumoErros, useEnvio } from "../form/Campos";
import { useRascunho } from "../form/useRascunho";

const ROTULOS: Record<string, string> = {
  tipo: "Tipo",
  data: "Data",
  animalCodigo: "Animal",
  loteId: "Lote",
  produto: "Produto/procedimento",
  dose: "Dose",
  unidadeDose: "Unidade da dose",
  responsavel: "Responsável",
  veterinario: "Veterinário",
  custo: "Custo",
  proximaData: "Próxima data",
  observacao: "Observação",
};

type Props = { opcoes: OpcoesManejo; alvo: { animalCodigo: string; loteId: string }; voltar: string };

// Registro de manejo sanitário (spec 10.2) num animal ou num lote. Com próxima data, abre o alerta.
export default function FormManejo({ opcoes, alvo, voltar }: Props) {
  const router = useRouter();
  const [v, setV] = useState<ValoresManejo>(() => valoresIniciaisManejo(opcoes.hoje, alvo));
  useRascunho(v, setV);
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;

  function mudar<K extends keyof ValoresManejo>(campo: K, valor: ValoresManejo[K]) {
    setV((a) => ({ ...a, [campo]: valor }));
    envio.limpar(campo);
    if (campo === "alvo") {
      envio.limpar("animalCodigo");
      envio.limpar("loteId");
    }
  }
  const texto = (campo: "produto" | "responsavel" | "veterinario", max: number) => ({
    ...ligar(campo),
    type: "text",
    autoComplete: "off",
    maxLength: max,
    value: v[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const { corpo, erros } = corpoDoManejo(v);
    if (Object.keys(erros).length) {
      envio.mostrar(ordenarErros(erros, CAMPOS_FORM_MANEJO), null);
      return;
    }
    const r = await enviarJson("/api/manejo/sanidade", "POST", corpo);
    if (r.tipo === "ok") {
      router.push(`${hrefManejo(Number(r.json.id))}?salvo=manejo`);
      router.refresh();
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(camposDaApiManejo(r.campos), CAMPOS_FORM_MANEJO), r.erro);
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />
      <fieldset className="grupo-form">
        <legend>Manejo</legend>
        <div className="grade-form">
          <Campo campo="tipo" rotulo="Tipo" obrigatorio erro={erroDe("tipo")}>
            <select {...ligar("tipo")} value={v.tipo} onChange={(e) => mudar("tipo", e.target.value)} aria-required="true">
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
          <Campo campo="produto" rotulo="Produto/procedimento" erro={erroDe("produto")} dica="Obrigatório em vacina, vermífugo e medicamento.">
            <input {...texto("produto", opcoes.limites.produto ?? 100)} {...ligar("produto", true)} placeholder="Ex.: Vacina contra febre aftosa" />
          </Campo>
          <Campo campo="dose" rotulo="Dose" erro={erroDe("dose")}>
            <input {...ligar("dose")} type="text" inputMode="decimal" autoComplete="off" maxLength={10} value={v.dose} onChange={(e) => mudar("dose", e.target.value)} />
          </Campo>
          <Campo campo="unidadeDose" rotulo="Unidade da dose" erro={erroDe("unidadeDose")}>
            <select {...ligar("unidadeDose")} value={v.unidadeDose} onChange={(e) => mudar("unidadeDose", e.target.value)}>
              <option value="">Sem dose</option>
              {opcoes.unidades.map((u) => (
                <option key={u.valor} value={u.valor}>
                  {u.rotulo}
                </option>
              ))}
            </select>
          </Campo>
        </div>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Em quem</legend>
        <div className="opcoes-valor" role="radiogroup" aria-label="Manejo em">
          {(
            [
              ["animal", "Um animal"],
              ["lote", "Um lote inteiro"],
            ] as const
          ).map(([valor, rotulo]) => (
            <label key={valor} className="marcar">
              <input type="radio" name="alvo" value={valor} checked={v.alvo === valor} onChange={() => mudar("alvo", valor)} />
              <span>{rotulo}</span>
            </label>
          ))}
        </div>
        <div className="grade-form">
          {v.alvo === "animal" ? (
            <Campo campo="animalCodigo" rotulo="Código do animal" obrigatorio erro={erroDe("animalCodigo")} dica="Ex.: BOI-012.">
              <input
                {...ligar("animalCodigo", true)}
                type="text"
                autoComplete="off"
                maxLength={10}
                value={v.animalCodigo}
                onChange={(e) => mudar("animalCodigo", e.target.value.toUpperCase())}
                aria-required="true"
              />
            </Campo>
          ) : (
            <Campo novo="lote" campo="loteId" rotulo="Lote" obrigatorio erro={erroDe("loteId")} dica="O custo é dividido pelos animais que estavam no lote no dia.">
              <select {...ligar("loteId", true)} value={v.loteId} onChange={(e) => mudar("loteId", e.target.value)} aria-required="true">
                <option value="">Escolha</option>
                {opcoes.lotes.map((l) => (
                  <option key={l.id} value={String(l.id)}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </Campo>
          )}
        </div>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Responsável, custo e próximo manejo</legend>
        <div className="grade-form">
          <Campo campo="responsavel" rotulo="Responsável" erro={erroDe("responsavel")}>
            <input {...texto("responsavel", opcoes.limites.responsavel ?? 60)} />
          </Campo>
          <Campo campo="veterinario" rotulo="Veterinário (opcional)" erro={erroDe("veterinario")}>
            <input {...texto("veterinario", opcoes.limites.veterinario ?? 60)} />
          </Campo>
          <Campo campo="custo" rotulo="Custo (R$)" erro={erroDe("custo")} dica={opcoes.nota}>
            <input {...ligar("custo", true)} type="text" inputMode="decimal" autoComplete="off" maxLength={20} value={v.custo} onChange={(e) => mudar("custo", e.target.value)} />
          </Campo>
          <Campo campo="proximaData" rotulo="Próxima data (opcional)" erro={erroDe("proximaData")} dica="Abre um alerta do próximo manejo.">
            <input {...ligar("proximaData", true)} type="date" min={v.data || undefined} value={v.proximaData} onChange={(e) => mudar("proximaData", e.target.value)} />
          </Campo>
        </div>
        <Campo campo="observacao" rotulo="Observação" erro={erroDe("observacao")}>
          <textarea {...ligar("observacao")} rows={3} maxLength={opcoes.limites.observacao ?? 500} value={v.observacao} onChange={(e) => mudar("observacao", e.target.value)} />
        </Campo>
        <p className="bloco-nota">Fotos e anexos do manejo: fora desta demonstração. O sistema não prescreve protocolo nem dose.</p>
      </fieldset>

      <AcoesForm
        enviando={enviando}
        rotulo="Registrar manejo"
        cancelar={
          <Link href={voltar} className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
