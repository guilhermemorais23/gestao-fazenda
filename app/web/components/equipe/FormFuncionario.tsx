"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { CAMPOS_FORM_FUNCIONARIO, corpoDoFuncionario, hrefFuncionario, valoresIniciaisFuncionario } from "../../lib/manejo.ts";
import type { ValoresFuncionario } from "../../lib/manejo.ts";
import type { Funcionario, Opcao } from "../../lib/tipos.ts";
import { AcoesForm, Campo, ResumoErros, useEnvio } from "../form/Campos";

const ROTULOS: Record<string, string> = { nome: "Nome", funcao: "Função", telefone: "Telefone", email: "E-mail", perfil: "Perfil de acesso", admissao: "Admissão", status: "Status", observacoes: "Observações" };

type Props = { perfis: Opcao[]; limites: Record<string, number>; hoje: string; funcionario: Funcionario | null };

// Cadastro e edição de funcionário (spec 16). Nunca é apagado: quem sai fica inativo.
export default function FormFuncionario({ perfis, limites, hoje, funcionario }: Props) {
  const router = useRouter();
  const editar = funcionario !== null;
  const [v, setV] = useState<ValoresFuncionario>(() => valoresIniciaisFuncionario(funcionario));
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;

  function mudar(campo: keyof ValoresFuncionario, valor: string) {
    setV((a) => ({ ...a, [campo]: valor }));
    envio.limpar(campo);
  }
  const texto = (campo: "nome" | "funcao" | "telefone" | "email", tipo = "text") => ({
    ...ligar(campo),
    type: tipo,
    autoComplete: "off",
    maxLength: limites[campo] ?? 60,
    value: v[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    envio.comecar();
    const corpo = corpoDoFuncionario(v, editar ? "editar" : "criar");
    const r = editar ? await enviarJson(`/api/equipe/${funcionario.id}`, "PUT", corpo) : await enviarJson("/api/equipe", "POST", corpo);
    if (r.tipo === "ok") {
      const id = editar ? funcionario.id : Number(r.json.id);
      router.push(`${hrefFuncionario(id)}?salvo=${editar ? "editado" : "funcionario"}`);
      router.refresh();
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(r.campos, CAMPOS_FORM_FUNCIONARIO), r.erro);
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />
      <fieldset className="grupo-form">
        <legend>Funcionário</legend>
        <div className="grade-form">
          <Campo campo="nome" rotulo="Nome" obrigatorio erro={erroDe("nome")}>
            <input {...texto("nome")} aria-required="true" />
          </Campo>
          <Campo campo="funcao" rotulo="Função" obrigatorio erro={erroDe("funcao")}>
            <input {...texto("funcao")} placeholder="Ex.: Vaqueiro" aria-required="true" />
          </Campo>
          <Campo campo="telefone" rotulo="Telefone" erro={erroDe("telefone")}>
            <input {...texto("telefone", "tel")} />
          </Campo>
          <Campo campo="email" rotulo="E-mail" erro={erroDe("email")}>
            <input {...texto("email", "email")} />
          </Campo>
          <Campo campo="perfil" rotulo="Perfil de acesso" erro={erroDe("perfil")} dica="Na demo, só os usuários admin e campo entram no sistema.">
            <select {...ligar("perfil", true)} value={v.perfil} onChange={(e) => mudar("perfil", e.target.value)}>
              {perfis.map((p) => (
                <option key={p.valor} value={p.valor}>
                  {p.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo campo="admissao" rotulo="Admissão" erro={erroDe("admissao")}>
            <input {...ligar("admissao")} type="date" max={hoje} value={v.admissao} onChange={(e) => mudar("admissao", e.target.value)} />
          </Campo>
          {editar ? (
            <Campo campo="status" rotulo="Status" erro={erroDe("status")}>
              <select {...ligar("status")} value={v.status} onChange={(e) => mudar("status", e.target.value)}>
                <option value="ativo">Ativo</option>
                <option value="inativo">Inativo</option>
              </select>
            </Campo>
          ) : null}
        </div>
        <Campo campo="observacoes" rotulo="Observações" erro={erroDe("observacoes")}>
          <textarea {...ligar("observacoes")} rows={3} maxLength={limites.observacoes ?? 500} value={v.observacoes} onChange={(e) => mudar("observacoes", e.target.value)} />
        </Campo>
      </fieldset>
      <AcoesForm
        enviando={enviando}
        rotulo={editar ? "Salvar alterações" : "Cadastrar funcionário"}
        cancelar={
          <Link href={editar ? hrefFuncionario(funcionario.id) : "/equipe"} className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
