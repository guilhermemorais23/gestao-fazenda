"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { CAMPOS_FORM_FORNECEDOR, corpoDoFornecedor, hrefFornecedor, valoresIniciaisFornecedor } from "../../lib/financeiro.ts";
import type { ValoresFornecedor } from "../../lib/financeiro.ts";
import type { Fornecedor, Opcao } from "../../lib/tipos.ts";
import SelectCategoria from "../form/SelectCategoria";
import { juntarCategorias } from "../../lib/categorias.ts";

import { AcoesForm, Campo, ResumoErros, useEnvio } from "../form/Campos";

type Props = { categorias: Opcao[]; limites: Record<string, number>; fornecedor: Fornecedor | null };

const ROTULOS: Record<string, string> = {
  nome: "Nome/empresa",
  categoria: "Categoria",
  documento: "CPF/CNPJ",
  contato: "Contato",
  telefone: "Telefone",
  email: "E-mail",
  status: "Status",
  observacoes: "Observações",
};

// Cadastro e edição de fornecedor (spec 14). Nunca é apagado: sem uso, fica inativo.
export default function FormFornecedor({ categorias, limites, fornecedor }: Props) {
  const router = useRouter();
  const editar = fornecedor !== null;
  const [v, setV] = useState<ValoresFornecedor>(() => valoresIniciaisFornecedor(fornecedor));
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;
  const [novasCat, setNovasCat] = useState<Opcao[]>([]);

  function mudar(campo: keyof ValoresFornecedor, valor: string) {
    setV((a) => ({ ...a, [campo]: valor }));
    envio.limpar(campo);
  }
  const texto = (campo: "nome" | "documento" | "contato" | "telefone" | "email", tipo = "text") => ({
    ...ligar(campo),
    type: tipo,
    autoComplete: "off",
    maxLength: limites[campo] ?? 100,
    value: v[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const corpo = corpoDoFornecedor(v, editar ? "editar" : "criar");
    const r = editar ? await enviarJson(`/api/fornecedores/${fornecedor.id}`, "PUT", corpo) : await enviarJson("/api/fornecedores", "POST", corpo);
    if (r.tipo === "ok") {
      const id = editar ? fornecedor.id : Number(r.json.id);
      router.push(`${hrefFornecedor(id)}?salvo=${editar ? "editado" : "fornecedor"}`);
      router.refresh();
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(r.campos, CAMPOS_FORM_FORNECEDOR), r.erro);
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />
      <fieldset className="grupo-form">
        <legend>Fornecedor</legend>
        <div className="grade-form">
          <Campo campo="nome" rotulo="Nome/empresa" obrigatorio erro={erroDe("nome")} dica="Use o mesmo nome digitado nas compras: é por ele que as compras se ligam.">
            <input {...texto("nome")} {...ligar("nome", true)} aria-required="true" />
          </Campo>
          <Campo campo="categoria" rotulo="Categoria" obrigatorio erro={erroDe("categoria")}>
            <SelectCategoria
              selectProps={{ ...ligar("categoria"), value: v.categoria, onChange: (e) => mudar("categoria", e.target.value), "aria-required": true }}
              opcoes={juntarCategorias(categorias, novasCat)}
              contexto="fornecedor"
              onCriada={(c) => {
                setNovasCat((n) => juntarCategorias(n, [c]));
                mudar("categoria", c.valor);
              }}
            />
          </Campo>
          <Campo campo="documento" rotulo="CPF/CNPJ" erro={erroDe("documento")} dica="Opcional na demo.">
            <input {...texto("documento")} {...ligar("documento", true)} inputMode="numeric" />
          </Campo>
          <Campo campo="contato" rotulo="Contato" erro={erroDe("contato")}>
            <input {...texto("contato")} />
          </Campo>
          <Campo campo="telefone" rotulo="Telefone" erro={erroDe("telefone")}>
            <input {...texto("telefone", "tel")} />
          </Campo>
          <Campo campo="email" rotulo="E-mail" erro={erroDe("email")}>
            <input {...texto("email", "email")} />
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
        rotulo={editar ? "Salvar alterações" : "Cadastrar fornecedor"}
        cancelar={
          <Link href={editar ? hrefFornecedor(fornecedor.id) : "/compras"} className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
