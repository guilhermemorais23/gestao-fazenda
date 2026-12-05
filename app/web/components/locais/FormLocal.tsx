"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { CAMPOS_FORM_LOCAL, LIMITES_LOCAL, corpoDoLocal, valoresIniciaisLocal } from "../../lib/locais.ts";
import type { CampoLocal, LocalParaForm, ValoresLocal } from "../../lib/locais.ts";
import type { ListaLocais } from "../../lib/tipos.ts";
import { AcoesForm, Campo, ResumoErros, useEnvio } from "../form/Campos";
import { voltarDoCadastro } from "../../lib/novoItem.ts";
import { comCriado } from "../../lib/rascunho.ts";

type Props = {
  modo: "criar" | "editar";
  tipos: ListaLocais["tipos"];
  status: ListaLocais["status"];
  /** Na edição: o local, quantos animais ativos tem e os lotes ativos dele (não desativa em uso). */
  local: (LocalParaForm & { animais: number; lotes: { id: number; nome: string }[] }) | null;
};

const ROTULOS: Record<CampoLocal, string> = {
  nome: "Nome",
  tipo: "Tipo",
  capacidade: "Capacidade",
  areaHa: "Área",
  status: "Status",
  observacoes: "Observações",
};

export default function FormLocal({ modo, tipos, status, local }: Props) {
  const router = useRouter();
  const criar = modo === "criar";
  const [valores, setValores] = useState<ValoresLocal>(() => valoresIniciaisLocal(local));
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;
  const emUso = !!local && (local.animais > 0 || local.lotes.length > 0);

  function mudar(campo: CampoLocal, valor: string) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    envio.limpar(campo);
  }

  const texto = (campo: CampoLocal, dica?: boolean) => ({
    ...ligar(campo, dica),
    value: valores[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const r = criar
      ? await enviarJson("/api/locais", "POST", corpoDoLocal(valores, "criar"))
      : await enviarJson(`/api/locais/${encodeURIComponent(String(local?.id ?? ""))}`, "PUT", corpoDoLocal(valores, "editar"));
    if (r.tipo === "ok") {
      // v1.1.1: veio pelo "+" de outro formulário: volta para ele.
      const volta = criar ? voltarDoCadastro(window.location.search) : null;
      if (volta) {
        router.push(comCriado(volta, typeof r.json.id === "number" ? r.json.id : null));
        return;
      }
      router.push(`/locais?salvo=${criar ? "criado" : "editado"}`);
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(r.campos, CAMPOS_FORM_LOCAL), r.erro);
    else if (r.tipo === "nao-encontrado") envio.mostrar([], "Este local não foi encontrado. Volte para a lista e abra de novo.");
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  const motivoEmUso = local
    ? local.animais > 0
      ? `Tem ${local.animais === 1 ? "1 animal ativo" : `${local.animais} animais ativos`} aqui: transfira antes de desativar.`
      : local.lotes.length
        ? `É o local do lote ${local.lotes.map((l) => l.nome).join(", ")}: mude o local do lote antes de desativar.`
        : null
    : null;

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />

      <p className="form-legenda">
        Campos com <span aria-hidden="true">*</span>
        <span className="sr-only">asterisco</span> são obrigatórios. A API confere todos os dados ao salvar.
      </p>

      <fieldset className="grupo-form">
        <legend>Local</legend>
        <div className="grade-form">
          <Campo campo="nome" rotulo="Nome" obrigatorio erro={erroDe("nome")} dica="Não pode repetir o nome de outro local.">
            <input {...texto("nome", true)} type="text" autoComplete="off" maxLength={LIMITES_LOCAL.nome} aria-required="true" />
          </Campo>
          <Campo campo="tipo" rotulo="Tipo" obrigatorio erro={erroDe("tipo")} dica="Galpão/depósito guarda insumo e não recebe animal.">
            <select {...texto("tipo", true)} aria-required="true">
              <option value="">Escolha</option>
              {tipos.map((t) => (
                <option key={t.valor} value={t.valor} disabled={emUso && !t.recebeAnimal}>
                  {t.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo campo="capacidade" rotulo="Capacidade (animais)" erro={erroDe("capacidade")} dica="Opcional. Passar da capacidade só gera aviso.">
            <input {...texto("capacidade", true)} type="text" inputMode="numeric" autoComplete="off" enterKeyHint="next" />
          </Campo>
          <Campo campo="areaHa" rotulo="Área (ha)" erro={erroDe("areaHa")} dica="Opcional. Ex.: 12,5">
            <input {...texto("areaHa", true)} type="text" inputMode="decimal" autoComplete="off" enterKeyHint="next" />
          </Campo>
          {criar ? null : (
            <Campo campo="status" rotulo="Status" erro={erroDe("status")} dica={motivoEmUso ?? "Local inativo não recebe animais. O local nunca é apagado."}>
              <select {...texto("status", true)}>
                {status.map((s) => (
                  <option key={s.valor} value={s.valor} disabled={s.valor === "inativo" && emUso && local?.status !== "inativo"}>
                    {s.rotulo}
                  </option>
                ))}
              </select>
            </Campo>
          )}
        </div>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Observações</legend>
        <Campo
          campo="observacoes"
          rotulo="Observações"
          erro={erroDe("observacoes")}
          dica={`${valores.observacoes.length} de ${LIMITES_LOCAL.observacoes} caracteres.`}
          rotuloOculto
        >
          <textarea {...texto("observacoes", true)} rows={4} maxLength={LIMITES_LOCAL.observacoes} />
        </Campo>
      </fieldset>

      <AcoesForm
        enviando={enviando}
        rotulo={criar ? "Cadastrar local" : "Salvar alterações"}
        cancelar={
          <Link href="/locais" className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
