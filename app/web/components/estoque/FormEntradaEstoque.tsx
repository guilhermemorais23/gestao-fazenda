"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { centavosBR } from "../../lib/entradas.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import {
  CAMPOS_FORM_ENTRADA_ESTOQUE,
  LIMITES_TEXTO_ESTOQUE,
  camposDaApiEstoque,
  corpoDaEntradaEstoque,
  custoPorUnidade,
  hrefProduto,
  previaEntrada,
  qtd,
  quantidadeBR,
  textoPreviaEntrada,
} from "../../lib/estoque.ts";
import type { ModoCusto, ValoresEntradaEstoque } from "../../lib/estoque.ts";
import type { OpcoesEstoque } from "../../lib/tipos.ts";
import { AcoesForm, Campo, ResumoErros, useEnvio } from "../form/Campos";
import { useRascunho } from "../form/useRascunho";

type Props = { opcoes: OpcoesEstoque; produtoInicial: number | null };

const ROTULOS: Record<string, string> = {
  produtoId: "Produto",
  quantidade: "Quantidade",
  custo: "Custo da compra",
  data: "Data da compra",
  fornecedor: "Fornecedor",
  documento: "Documento",
  responsavel: "Responsável",
  observacao: "Observação",
};

// Entrada por compra (Parte 6, spec 8.2): grava a entrada no estoque e UMA despesa no financeiro,
// tudo ou nada. O custo vem por unidade ou total; a prévia mostra a outra conta antes de salvar.
export default function FormEntradaEstoque({ opcoes, produtoInicial }: Props) {
  const router = useRouter();
  const [valores, setValores] = useState<ValoresEntradaEstoque>({
    produtoId: produtoInicial !== null && opcoes.produtos.some((p) => p.id === produtoInicial) ? String(produtoInicial) : "",
    quantidade: "",
    modoCusto: "unitario",
    custo: "",
    data: opcoes.hoje,
    fornecedor: "",
    documento: "",
    responsavel: "",
    observacao: "",
  });
  useRascunho(valores, setValores);
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;

  const produto = opcoes.produtos.find((p) => String(p.id) === valores.produtoId) ?? null;
  const unidade = produto?.unidade ?? "kg";
  const inteira = opcoes.unidades.find((u) => u.valor === unidade)?.inteira ?? false;

  // Prévia do total (ou do custo por unidade): calculada a cada digitação, sem estado próprio.
  const q = quantidadeBR(valores.quantidade, inteira);
  const c = centavosBR(valores.custo);
  let previa: string | null = null;
  if (q && "erro" in q) previa = q.erro;
  else if (c && "erro" in c) previa = c.erro;
  else if (q && c) {
    const p = previaEntrada(valores.modoCusto, c.centavos, q.decimos);
    previa = "erro" in p ? p.erro : textoPreviaEntrada(valores.modoCusto, p, q.valor, unidade);
  }

  function mudar<K extends keyof ValoresEntradaEstoque>(campo: K, valor: ValoresEntradaEstoque[K]) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    envio.limpar(campo === "modoCusto" ? "custo" : campo);
  }

  const texto = (campo: "fornecedor" | "documento" | "responsavel") => ({
    ...ligar(campo),
    type: "text",
    autoComplete: "off",
    maxLength: LIMITES_TEXTO_ESTOQUE[campo],
    value: valores[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const { corpo, erros } = corpoDaEntradaEstoque(valores, inteira);
    if (Object.keys(erros).length) {
      envio.mostrar(ordenarErros(erros, CAMPOS_FORM_ENTRADA_ESTOQUE), null);
      return;
    }
    const r = await enviarJson("/api/estoque/entradas", "POST", corpo);
    if (r.tipo === "ok" && produto) {
      router.push(`${hrefProduto(produto.id)}?salvo=entrada`);
      return;
    }
    if (r.tipo === "ok") {
      router.push("/estoque");
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(camposDaApiEstoque(r.campos), CAMPOS_FORM_ENTRADA_ESTOQUE), r.erro);
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />

      <fieldset className="grupo-form">
        <legend>Compra</legend>
        <div className="grade-form">
          <Campo
            novo="produto"
            campo="produtoId"
            rotulo="Produto"
            obrigatorio
            erro={erroDe("produtoId")}
            dica={produto ? `Saldo agora: ${qtd(produto.saldo, produto.unidade)} · custo médio ${custoPorUnidade(produto.custoMedioCentavos, produto.unidade)}.` : "Só produtos ativos."}
          >
            <select {...ligar("produtoId", true)} value={valores.produtoId} onChange={(e) => mudar("produtoId", e.target.value)} aria-required="true">
              <option value="">Escolha</option>
              {opcoes.produtos.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.nome} ({p.unidade})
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
          <Campo campo="data" rotulo="Data da compra" obrigatorio erro={erroDe("data")} dica="Não pode ser no futuro.">
            <input {...ligar("data", true)} type="date" max={opcoes.hoje} value={valores.data} onChange={(e) => mudar("data", e.target.value)} aria-required="true" />
          </Campo>
          <Campo campo="fornecedor" rotulo="Fornecedor" erro={erroDe("fornecedor")}>
            <input {...texto("fornecedor")} placeholder="Ex.: Agropecuária Central" />
          </Campo>
          <Campo campo="documento" rotulo="Número do documento" erro={erroDe("documento")} dica="Nota fiscal (só o número).">
            <input {...texto("documento")} {...ligar("documento", true)} />
          </Campo>
          <Campo campo="responsavel" rotulo="Responsável" erro={erroDe("responsavel")}>
            <input {...texto("responsavel")} />
          </Campo>
        </div>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Custo da compra</legend>
        <div className="opcoes-valor" role="radiogroup" aria-label="Como informar o custo">
          {(
            [
              ["unitario", `Custo por ${unidade}`],
              ["total", "Custo total"],
            ] as [ModoCusto, string][]
          ).map(([modo, rotulo]) => (
            <label key={modo} className="marcar">
              <input type="radio" name="modoCusto" value={modo} checked={valores.modoCusto === modo} onChange={() => mudar("modoCusto", modo)} />
              <span>{rotulo}</span>
            </label>
          ))}
        </div>
        <Campo
          campo="custo"
          rotulo={valores.modoCusto === "unitario" ? `Custo por ${unidade} (R$)` : "Custo total (R$)"}
          obrigatorio
          erro={erroDe("custo")}
          dica="Lança uma única despesa no financeiro com o total da compra."
        >
          <input
            {...ligar("custo", true)}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            maxLength={20}
            placeholder={valores.modoCusto === "unitario" ? "Ex.: 1,85" : "Ex.: 7.400,00"}
            value={valores.custo}
            onChange={(e) => mudar("custo", e.target.value)}
            aria-required="true"
          />
        </Campo>
        <p className="previa-rateio" aria-live="polite">
          {previa ?? "Digite a quantidade e o custo para ver o total da compra."}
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
        rotulo="Registrar entrada"
        cancelar={
          <Link href={produto ? hrefProduto(produto.id) : "/estoque"} className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
