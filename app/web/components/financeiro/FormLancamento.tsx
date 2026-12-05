"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { CAMPOS_FORM_LANCAMENTO, camposDaApiFinanceiro, corpoDoLancamento, hrefLancamento, valoresIniciaisLancamento } from "../../lib/financeiro.ts";
import type { ValoresLancamento, Vinculo } from "../../lib/financeiro.ts";
import { data, moeda } from "../../lib/formato.ts";
import type { Lancamento, OpcoesFinanceiro } from "../../lib/tipos.ts";
import SelectCategoria from "../form/SelectCategoria";
import { juntarCategorias } from "../../lib/categorias.ts";

import { AcoesForm, Campo, Leitura, ResumoErros, useEnvio } from "../form/Campos";
import { useRascunho } from "../form/useRascunho";

type Props = { opcoes: OpcoesFinanceiro; lancamento: Lancamento | null; tipoInicial?: string | null };

const ROTULOS: Record<string, string> = {
  tipo: "Tipo",
  categoria: "Categoria",
  descricao: "Descrição",
  valor: "Valor",
  dataCompetencia: "Data de competência",
  status: "Status",
  dataPagamento: "Data do pagamento",
  formaPagamento: "Forma de pagamento",
  contraparte: "Fornecedor/cliente",
  loteId: "Lote",
  animalCodigo: "Animal",
  observacao: "Observação",
};

// Lançamento manual de receita ou despesa (spec 13.3) e edição. O automático (compra/venda) só muda
// status, pagamento e observação: o resto aparece só para leitura, com o link da origem.
export default function FormLancamento({ opcoes, lancamento, tipoInicial = null }: Props) {
  const router = useRouter();
  const editar = lancamento !== null;
  const automatico = lancamento?.automatico ?? false;
  const [v, setV] = useState<ValoresLancamento>(() => valoresIniciaisLancamento(lancamento, opcoes.hoje, tipoInicial));
  useRascunho(v, setV);
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;
  // Categorias criadas agora nesta tela ("+ Nova categoria"), por tipo.
  const [novasCat, setNovasCat] = useState<{ receita: { valor: string; rotulo: string; manual: boolean }[]; despesa: { valor: string; rotulo: string; manual: boolean }[] }>({ receita: [], despesa: [] });

  const categorias = (v.tipo === "receita" ? juntarCategorias(opcoes.categorias.receita, novasCat.receita) : juntarCategorias(opcoes.categorias.despesa, novasCat.despesa)).filter((c) => c.manual || c.valor === lancamento?.categoria);
  const statusPossiveis = opcoes.status.filter((s) => s.valor !== "cancelado" || (editar && !automatico));

  function mudar<K extends keyof ValoresLancamento>(campo: K, valor: ValoresLancamento[K]) {
    setV((atual) => {
      const novo = { ...atual, [campo]: valor };
      if (campo === "tipo") novo.categoria = "";
      return novo;
    });
    envio.limpar(campo);
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const { corpo, erros } = corpoDoLancamento(v, automatico);
    if (Object.keys(erros).length) {
      envio.mostrar(ordenarErros(erros, CAMPOS_FORM_LANCAMENTO), null);
      return;
    }
    const r = editar
      ? await enviarJson(`/api/financeiro/lancamentos/${lancamento.id}`, "PUT", corpo)
      : await enviarJson("/api/financeiro/lancamentos", "POST", corpo);
    if (r.tipo === "ok") {
      const id = editar ? lancamento.id : Number(r.json.id);
      const aviso = editar ? (v.status === "cancelado" && lancamento.status !== "cancelado" ? "cancelado" : "editado") : "criado";
      router.push(`${hrefLancamento(id)}?salvo=${aviso}`);
      router.refresh();
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(camposDaApiFinanceiro(r.campos), CAMPOS_FORM_LANCAMENTO), r.erro);
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  const texto = (campo: "descricao" | "contraparte", max: number) => ({
    ...ligar(campo),
    type: "text",
    autoComplete: "off",
    maxLength: max,
    value: v[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />

      <fieldset className="grupo-form">
        <legend>Lançamento</legend>
        {automatico && lancamento ? (
          <div className="grade-form">
            <Leitura rotulo="Tipo e categoria" valor={`${lancamento.tipo === "receita" ? "Receita" : "Despesa"} · ${lancamento.categoria}`} motivo={`Criado por: ${lancamento.origem.rotulo}.`} />
            <Leitura rotulo="Valor" valor={moeda(lancamento.valorCentavos)} dado motivo="O valor vem da operação de origem e não muda aqui." />
            <Leitura rotulo="Data de competência" valor={data(lancamento.dataCompetencia)} motivo={lancamento.descricao} />
            {lancamento.origem.href ? (
              <Leitura rotulo="Origem" valor={lancamento.origem.rotulo} motivo={<Link href={lancamento.origem.href}>Abrir a origem</Link>} />
            ) : null}
          </div>
        ) : (
          <>
            <div className="opcoes-valor" role="radiogroup" aria-label="Tipo do lançamento">
              {(
                [
                  ["despesa", "Despesa"],
                  ["receita", "Receita"],
                ] as const
              ).map(([valor, rotulo]) => (
                <label key={valor} className="marcar">
                  <input type="radio" name="tipo" value={valor} checked={v.tipo === valor} onChange={() => mudar("tipo", valor)} />
                  <span>{rotulo}</span>
                </label>
              ))}
            </div>
            <div className="grade-form">
              <Campo campo="categoria" rotulo="Categoria" obrigatorio erro={erroDe("categoria")} dica="Compra e venda de animais entram pelas telas próprias, para não contar duas vezes.">
                <SelectCategoria
                  selectProps={{ ...ligar("categoria", true), value: v.categoria, onChange: (e) => mudar("categoria", e.target.value), "aria-required": true }}
                  opcoes={categorias}
                  contexto={v.tipo === "receita" ? "receita" : "despesa"}
                  bloqueio={v.tipo === "receita" || v.tipo === "despesa" ? null : "Escolha receita ou despesa antes de criar a categoria."}
                  onCriada={(c) => {
                    const tipo = v.tipo === "receita" ? "receita" : "despesa";
                    setNovasCat((n) => ({ ...n, [tipo]: juntarCategorias(n[tipo], [{ ...c, manual: true }]) }));
                    mudar("categoria", c.valor);
                  }}
                />
              </Campo>
              <Campo campo="descricao" rotulo="Descrição" obrigatorio erro={erroDe("descricao")}>
                <input {...texto("descricao", opcoes.limites.descricao)} placeholder="Ex.: Diesel para o trator" aria-required="true" />
              </Campo>
              <Campo campo="valor" rotulo="Valor (R$)" obrigatorio erro={erroDe("valor")} dica="Ex.: 1.250,00">
                <input
                  {...ligar("valor", true)}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={20}
                  value={v.valor}
                  onChange={(e) => mudar("valor", e.target.value)}
                  aria-required="true"
                />
              </Campo>
              <Campo campo="dataCompetencia" rotulo="Data de competência" obrigatorio erro={erroDe("dataCompetencia")} dica="O dia a que o valor pertence (entra no período por esta data).">
                <input {...ligar("dataCompetencia", true)} type="date" value={v.dataCompetencia} onChange={(e) => mudar("dataCompetencia", e.target.value)} aria-required="true" />
              </Campo>
              <Campo campo="contraparte" rotulo={v.tipo === "receita" ? "Cliente" : "Fornecedor"} erro={erroDe("contraparte")}>
                <input {...texto("contraparte", opcoes.limites.contraparte)} />
              </Campo>
            </div>
          </>
        )}
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Pagamento</legend>
        <div className="grade-form">
          <Campo campo="status" rotulo="Status" obrigatorio erro={erroDe("status")} dica={automatico ? "Lançamento da compra ou da venda não é cancelado." : "Cancelado sai das contas, mas fica no histórico."}>
            <select {...ligar("status", true)} value={v.status} onChange={(e) => mudar("status", e.target.value)} disabled={lancamento?.status === "cancelado"}>
              {statusPossiveis.map((s) => (
                <option key={s.valor} value={s.valor}>
                  {s.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          {v.status === "pago" ? (
            <Campo campo="dataPagamento" rotulo="Data do pagamento" erro={erroDe("dataPagamento")} dica="Vazio = a data de competência.">
              <input {...ligar("dataPagamento", true)} type="date" max={opcoes.hoje} value={v.dataPagamento} onChange={(e) => mudar("dataPagamento", e.target.value)} />
            </Campo>
          ) : null}
          <Campo campo="formaPagamento" rotulo="Forma de pagamento" erro={erroDe("formaPagamento")}>
            <select {...ligar("formaPagamento")} value={v.formaPagamento} onChange={(e) => mudar("formaPagamento", e.target.value)}>
              <option value="">Não informada</option>
              {opcoes.formas.map((f) => (
                <option key={f.valor} value={f.valor}>
                  {f.rotulo}
                </option>
              ))}
            </select>
          </Campo>
        </div>
      </fieldset>

      {automatico ? null : (
        <fieldset className="grupo-form">
          <legend>Custo de animal ou lote (opcional)</legend>
          <div className="opcoes-valor" role="radiogroup" aria-label="Ligar o lançamento a">
            {(
              [
                ["nenhum", "Nenhum"],
                ["lote", "Um lote"],
                ["animal", "Um animal"],
              ] as [Vinculo, string][]
            ).map(([valor, rotulo]) => (
              <label key={valor} className="marcar">
                <input type="radio" name="vinculo" value={valor} checked={v.vinculo === valor} onChange={() => mudar("vinculo", valor)} />
                <span>{rotulo}</span>
              </label>
            ))}
          </div>
          {v.vinculo === "lote" ? (
            <Campo novo="lote" campo="loteId" rotulo="Lote" erro={erroDe("loteId")} dica="A despesa entra no custo do lote e é dividida pelos animais que estavam nele no dia.">
              <select {...ligar("loteId", true)} value={v.loteId} onChange={(e) => mudar("loteId", e.target.value)}>
                <option value="">Escolha</option>
                {opcoes.lotes.map((l) => (
                  <option key={l.id} value={String(l.id)}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </Campo>
          ) : null}
          {v.vinculo === "animal" ? (
            <Campo campo="animalCodigo" rotulo="Código do animal" erro={erroDe("animalCodigo")} dica="Ex.: BOI-012. A despesa entra inteira no custo do animal.">
              <input
                {...ligar("animalCodigo", true)}
                type="text"
                autoComplete="off"
                maxLength={10}
                value={v.animalCodigo}
                onChange={(e) => mudar("animalCodigo", e.target.value.toUpperCase())}
              />
            </Campo>
          ) : null}
        </fieldset>
      )}

      <fieldset className="grupo-form">
        <legend>Observação</legend>
        <Campo campo="observacao" rotulo="Observação" rotuloOculto erro={erroDe("observacao")}>
          <textarea {...ligar("observacao")} rows={3} maxLength={opcoes.limites.observacao} value={v.observacao} onChange={(e) => mudar("observacao", e.target.value)} />
        </Campo>
      </fieldset>

      <AcoesForm
        enviando={enviando}
        rotulo={editar ? "Salvar alterações" : "Registrar lançamento"}
        cancelar={
          <Link href={editar ? hrefLancamento(lancamento.id) : "/financeiro"} className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
