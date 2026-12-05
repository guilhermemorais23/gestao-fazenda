"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { CAMPOS_FORM_PRODUTO, LIMITES_TEXTO_ESTOQUE, corpoDoProduto, hrefProduto, qtd, valoresIniciaisProduto } from "../../lib/estoque.ts";
import type { CampoProduto, ProdutoParaForm, ValoresProduto } from "../../lib/estoque.ts";
import type { OpcoesEstoque } from "../../lib/tipos.ts";
import SelectCategoria from "../form/SelectCategoria";
import { juntarCategorias } from "../../lib/categorias.ts";

import { AcoesForm, Campo, Leitura, ResumoErros, useEnvio } from "../form/Campos";
import { voltarDoCadastro } from "../../lib/novoItem.ts";
import { comCriado } from "../../lib/rascunho.ts";

type Props = {
  modo: "criar" | "editar";
  opcoes: OpcoesEstoque;
  /** Na edição: o produto como está na API, com o saldo (só inativa com saldo zero). */
  produto: (ProdutoParaForm & { id: number; saldo: number; temMovimentacao: boolean }) | null;
};

const ROTULOS: Record<CampoProduto, string> = {
  nome: "Nome",
  categoria: "Categoria",
  unidade: "Unidade",
  estoqueMinimo: "Estoque mínimo",
  status: "Status",
  observacoes: "Observações",
};

// Cadastro e edição de produto (Parte 6). Nada é apagado: com saldo zero o produto é inativado.
// A unidade (D2: kg, litro ou unidade, sem conversão) não muda depois da primeira movimentação.
export default function FormProduto({ modo, opcoes, produto }: Props) {
  const router = useRouter();
  const criar = modo === "criar";
  const [valores, setValores] = useState<ValoresProduto>(() => valoresIniciaisProduto(produto));
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;
  const [novasCat, setNovasCat] = useState<{ valor: string; rotulo: string }[]>([]);

  const unidadeFixa = !criar && produto !== null && produto.temMovimentacao;
  const inteira = opcoes.unidades.find((u) => u.valor === valores.unidade)?.inteira ?? false;
  const comSaldo = !criar && produto !== null && produto.saldo !== 0 && produto.status !== "inativo";

  function mudar(campo: CampoProduto, valor: string) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    envio.limpar(campo);
  }

  const ligado = (campo: CampoProduto, dica?: boolean) => ({
    ...ligar(campo, dica),
    value: valores[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const { corpo, erros } = corpoDoProduto(valores, modo);
    if (Object.keys(erros).length) {
      envio.mostrar(ordenarErros(erros, CAMPOS_FORM_PRODUTO), null);
      return;
    }
    const r = criar
      ? await enviarJson("/api/estoque/produtos", "POST", corpo)
      : await enviarJson(`/api/estoque/produtos/${encodeURIComponent(String(produto?.id ?? ""))}`, "PUT", corpo);
    if (r.tipo === "ok") {
      // v1.1.1: veio pelo "+" de outro formulário: volta para ele.
      const volta = criar ? voltarDoCadastro(window.location.search) : null;
      if (volta) {
        router.push(comCriado(volta, typeof r.json.id === "number" ? r.json.id : null));
        return;
      }
      const id = typeof r.json.id === "number" ? r.json.id : produto?.id;
      router.push(id ? `${hrefProduto(id)}?salvo=${criar ? "criado" : "editado"}` : "/estoque");
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(r.campos, CAMPOS_FORM_PRODUTO), r.erro);
    else if (r.tipo === "nao-encontrado") envio.mostrar([], "Este produto não foi encontrado. Volte para o estoque e abra de novo.");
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
        <legend>Produto</legend>
        <div className="grade-form">
          <Campo campo="nome" rotulo="Nome" obrigatorio erro={erroDe("nome")} dica="Não pode repetir o nome de outro produto.">
            <input {...ligado("nome", true)} type="text" autoComplete="off" maxLength={LIMITES_TEXTO_ESTOQUE.nome} aria-required="true" placeholder="Ex.: Ração engorda" />
          </Campo>
          <Campo campo="categoria" rotulo="Categoria" obrigatorio erro={erroDe("categoria")}>
            <SelectCategoria
              selectProps={{ ...ligado("categoria"), "aria-required": true }}
              opcoes={juntarCategorias(opcoes.categorias, novasCat)}
              contexto="produto"
              onCriada={(c) => {
                setNovasCat((n) => juntarCategorias(n, [c]));
                mudar("categoria", c.valor);
              }}
            />
          </Campo>
          {unidadeFixa ? (
            <Leitura rotulo="Unidade" valor={valores.unidade} motivo="O produto já tem movimentação: a unidade não muda." />
          ) : (
            <Campo campo="unidade" rotulo="Unidade" obrigatorio erro={erroDe("unidade")} dica="Sem conversão: quem compra em saco lança o peso em kg.">
              <select {...ligado("unidade", true)} aria-required="true">
                {opcoes.unidades.map((u) => (
                  <option key={u.valor} value={u.valor}>
                    {u.rotulo}
                  </option>
                ))}
              </select>
            </Campo>
          )}
          <Campo
            campo="estoqueMinimo"
            rotulo={`Estoque mínimo (${valores.unidade})`}
            erro={erroDe("estoqueMinimo")}
            dica={`Abaixo disso aparece o alerta de estoque. Vazio = sem mínimo.${inteira ? " Número inteiro." : " Até 1 casa, ex.: 412,5."}`}
          >
            <input {...ligado("estoqueMinimo", true)} type="text" inputMode={inteira ? "numeric" : "decimal"} autoComplete="off" maxLength={16} />
          </Campo>
        </div>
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
                comSaldo
                  ? `Só inativa com saldo zero (saldo agora: ${qtd(produto!.saldo, produto!.unidade)}). O produto nunca é apagado.`
                  : "Produto inativo não recebe entrada nem consumo. O produto nunca é apagado."
              }
            >
              <select {...ligado("status", true)}>
                {opcoes.status.map((s) => (
                  <option key={s.valor} value={s.valor} disabled={s.valor === "inativo" && comSaldo}>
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
          dica={`${valores.observacoes.length} de ${LIMITES_TEXTO_ESTOQUE.observacoes} caracteres.`}
          rotuloOculto
        >
          <textarea {...ligado("observacoes", true)} rows={3} maxLength={LIMITES_TEXTO_ESTOQUE.observacoes} />
        </Campo>
      </fieldset>

      <AcoesForm
        enviando={enviando}
        rotulo={criar ? "Cadastrar produto" : "Salvar alterações"}
        cancelar={
          <Link href={criar || !produto ? "/estoque" : hrefProduto(produto.id)} className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
