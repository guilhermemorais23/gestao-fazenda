"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { contagemAnimais, ordenarErros } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { data } from "../../lib/formato.ts";
import {
  CAMPOS_FORM_CONSUMO,
  LIMITES_TEXTO_ESTOQUE,
  corpoDoConsumo,
  custoPorUnidade,
  hrefProduto,
  previaConsumo,
  qtd,
  quantidadeBR,
  saldoInsuficiente,
  textoPreviaConsumo,
} from "../../lib/estoque.ts";
import type { ValoresConsumo } from "../../lib/estoque.ts";
import type { OpcoesEstoque } from "../../lib/tipos.ts";
import { AcoesForm, Campo, ResumoErros, useEnvio } from "../form/Campos";
import { useRascunho } from "../form/useRascunho";

type Props = { opcoes: OpcoesEstoque; produtoInicial: number | null; loteInicial: number | null };

const ROTULOS: Record<string, string> = {
  produtoId: "Produto",
  loteId: "Lote",
  quantidade: "Quantidade",
  data: "Data do fornecimento",
  responsavel: "Responsável",
  observacao: "Observação",
};

// Consumo/fornecimento por lote (Parte 6, spec 8.3, D4): baixa o estoque e o custo vai para o lote,
// sem despesa nova. Consumo maior que o saldo é recusado pela API, inclusive com data passada.
export default function FormConsumo({ opcoes, produtoInicial, loteInicial }: Props) {
  const router = useRouter();
  const [valores, setValores] = useState<ValoresConsumo>({
    produtoId: produtoInicial !== null && opcoes.produtos.some((p) => p.id === produtoInicial) ? String(produtoInicial) : "",
    loteId: loteInicial !== null && opcoes.lotes.some((l) => l.id === loteInicial) ? String(loteInicial) : "",
    quantidade: "",
    data: opcoes.hoje,
    responsavel: "",
    observacao: "",
  });
  useRascunho(valores, setValores);
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;

  const produto = opcoes.produtos.find((p) => String(p.id) === valores.produtoId) ?? null;
  const lote = opcoes.lotes.find((l) => String(l.id) === valores.loteId) ?? null;
  const unidade = produto?.unidade ?? "kg";
  const inteira = opcoes.unidades.find((u) => u.valor === unidade)?.inteira ?? false;

  // Prévia: saldo de hoje e custo estimado pelo custo médio. A API calcula o exato na data.
  const q = quantidadeBR(valores.quantidade, inteira);
  let previa: string | null = null;
  let semSaldo: string | null = null;
  if (q && "erro" in q) previa = q.erro;
  else if (q && produto) {
    semSaldo = saldoInsuficiente(produto.saldo, q.decimos, produto.unidade);
    const p = previaConsumo(q.decimos, produto.custoMedioCentavos, lote?.animais ?? 0);
    previa = p ? textoPreviaConsumo(p, lote?.animais ?? 0) : "Produto sem custo médio (sem saldo).";
  }

  function mudar(campo: keyof ValoresConsumo, valor: string) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    envio.limpar(campo);
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const { corpo, erros } = corpoDoConsumo(valores, inteira);
    if (Object.keys(erros).length) {
      envio.mostrar(ordenarErros(erros, CAMPOS_FORM_CONSUMO), null);
      return;
    }
    const r = await enviarJson("/api/estoque/consumos", "POST", corpo);
    if (r.tipo === "ok") {
      router.push(produto ? `${hrefProduto(produto.id)}?salvo=consumo` : "/manejo/alimentacao");
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(r.campos, CAMPOS_FORM_CONSUMO), r.erro);
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />

      <fieldset className="grupo-form">
        <legend>Fornecimento</legend>
        <div className="grade-form">
          <Campo
            novo="produto"
            campo="produtoId"
            rotulo="Produto"
            obrigatorio
            erro={erroDe("produtoId")}
            dica={produto ? `Saldo atual: ${qtd(produto.saldo, produto.unidade)} · custo médio ${custoPorUnidade(produto.custoMedioCentavos, produto.unidade)}.` : "Só produtos ativos."}
          >
            <select {...ligar("produtoId", true)} value={valores.produtoId} onChange={(e) => mudar("produtoId", e.target.value)} aria-required="true">
              <option value="">Escolha</option>
              {opcoes.produtos.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.nome} ({qtd(p.saldo, p.unidade)})
                </option>
              ))}
            </select>
          </Campo>
          <Campo
            novo="lote"
            campo="loteId"
            rotulo="Lote que recebeu"
            obrigatorio
            erro={erroDe("loteId")}
            dica={lote ? `${contagemAnimais(lote.animais)} hoje. O custo é dividido pelos animais do lote no dia.` : "Só lotes ativos."}
          >
            <select {...ligar("loteId", true)} value={valores.loteId} onChange={(e) => mudar("loteId", e.target.value)} aria-required="true">
              <option value="">Escolha</option>
              {opcoes.lotes.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.nome} ({contagemAnimais(l.animais).toLowerCase()})
                </option>
              ))}
            </select>
          </Campo>
          <Campo campo="quantidade" rotulo={`Quantidade (${unidade})`} obrigatorio erro={erroDe("quantidade")} dica={inteira ? "Número inteiro de unidades." : "Até 1 casa, ex.: 412,5."}>
            <input
              {...ligar("quantidade", true)}
              type="text"
              inputMode={inteira ? "numeric" : "decimal"}
              autoComplete="off"
              enterKeyHint="next"
              maxLength={16}
              value={valores.quantidade}
              onChange={(e) => mudar("quantidade", e.target.value)}
              aria-required="true"
            />
          </Campo>
          <Campo campo="data" rotulo="Data do fornecimento" obrigatorio erro={erroDe("data")} dica={lote ? `De ${data(lote.dataFormacao)} (formação do lote) até hoje.` : "Não pode ser no futuro."}>
            <input
              {...ligar("data", true)}
              type="date"
              min={lote?.dataFormacao}
              max={opcoes.hoje}
              value={valores.data}
              onChange={(e) => mudar("data", e.target.value)}
              aria-required="true"
            />
          </Campo>
          <Campo campo="responsavel" rotulo="Responsável" erro={erroDe("responsavel")}>
            <input {...ligar("responsavel")} type="text" autoComplete="off" maxLength={LIMITES_TEXTO_ESTOQUE.responsavel} value={valores.responsavel} onChange={(e) => mudar("responsavel", e.target.value)} />
          </Campo>
        </div>
        {semSaldo ? (
          <p className="aviso aviso-erro" role="status">
            {semSaldo} A API não aceita consumo maior que o saldo.
          </p>
        ) : null}
        <p className="previa-rateio" aria-live="polite">
          {previa ?? "Escolha o produto e digite a quantidade para ver o custo estimado."}
        </p>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Observação</legend>
        <Campo campo="observacao" rotulo="Observação" rotuloOculto erro={erroDe("observacao")}>
          <textarea {...ligar("observacao")} rows={3} maxLength={LIMITES_TEXTO_ESTOQUE.observacao} value={valores.observacao} onChange={(e) => mudar("observacao", e.target.value)} />
        </Campo>
      </fieldset>

      <AcoesForm
        enviando={enviando}
        rotulo="Registrar consumo"
        cancelar={
          <Link href="/manejo/alimentacao" className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
