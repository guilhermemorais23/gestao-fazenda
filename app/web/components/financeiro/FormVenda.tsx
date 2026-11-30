"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros, ROTULO_ESPECIE } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { CAMPOS_FORM_VENDA, camposDaApiFinanceiro, corpoDaVenda, hrefVenda, previaVenda, textoPreviaVenda } from "../../lib/financeiro.ts";
import type { ModoPreco, ValoresVenda } from "../../lib/financeiro.ts";
import { data, kg, moeda } from "../../lib/formato.ts";
import type { OpcoesVendas } from "../../lib/tipos.ts";
import { AcoesForm, Campo, ResumoErros, useEnvio } from "../form/Campos";

type Props = { opcoes: OpcoesVendas; iniciais: string[] };

const ROTULOS: Record<string, string> = {
  animais: "Animais",
  pesos: "Pesos",
  data: "Data da venda",
  comprador: "Comprador",
  modoPreco: "Preço",
  preco: "Preço",
  despesas: "Despesas da venda",
  despesasDescricao: "Descrição das despesas",
  recebimento: "Recebimento",
  formaPagamento: "Forma de pagamento",
  documento: "Documento",
  responsavel: "Responsável",
  observacoes: "Observações",
};

const pesoCampo = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

// Venda de animal (spec 12.2 e 15): escolhe os animais, o comprador e o preço (total, por cabeça ou
// por kg). Gera 1 receita (e 1 despesa se houver frete/comissão), tudo ou nada. A ficha continua.
export default function FormVenda({ opcoes, iniciais }: Props) {
  const router = useRouter();
  const porCodigo = useMemo(() => new Map(opcoes.animais.map((a) => [a.codigo, a])), [opcoes.animais]);
  const validos = iniciais.filter((c) => porCodigo.has(c));
  const [v, setV] = useState<ValoresVenda>({
    animais: validos,
    pesos: Object.fromEntries(validos.map((c) => [c, pesoCampo(porCodigo.get(c)?.pesoAtualKg ?? null)])),
    data: opcoes.hoje,
    comprador: "",
    modoPreco: "kg",
    preco: "",
    despesas: "",
    despesasDescricao: "",
    recebimento: "recebido",
    formaPagamento: "",
    documento: "",
    responsavel: "",
    observacoes: "",
  });
  const [busca, setBusca] = useState("");
  const [lote, setLote] = useState("");
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;

  const termo = busca.trim().toUpperCase();
  const visiveis = opcoes.animais.filter(
    (a) => (lote === "" || (lote === "sem" ? a.loteId === null : String(a.loteId) === lote)) && (termo === "" || a.codigo.includes(termo) || (a.nome ?? "").toUpperCase().includes(termo)),
  );

  function mudar<K extends keyof ValoresVenda>(campo: K, valor: ValoresVenda[K]) {
    setV((atual) => ({ ...atual, [campo]: valor }));
    envio.limpar(campo === "modoPreco" ? "preco" : campo);
  }

  function alternar(codigo: string) {
    setV((atual) => {
      if (atual.animais.includes(codigo)) {
        const pesos = { ...atual.pesos };
        delete pesos[codigo];
        return { ...atual, animais: atual.animais.filter((c) => c !== codigo), pesos };
      }
      return { ...atual, animais: [...atual.animais, codigo], pesos: { ...atual.pesos, [codigo]: pesoCampo(porCodigo.get(codigo)?.pesoAtualKg ?? null) } };
    });
    envio.limpar("animais");
  }

  const previa = previaVenda(v);
  const textoPrevia =
    previa === null
      ? v.modoPreco === "kg"
        ? "Escolha os animais, confira os pesos e digite o preço por kg."
        : "Escolha os animais e digite o preço."
      : "erro" in previa
        ? previa.erro
        : textoPreviaVenda(previa, v.animais.length);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const { corpo, erros } = corpoDaVenda(v);
    if (Object.keys(erros).length) {
      envio.mostrar(ordenarErros(erros, CAMPOS_FORM_VENDA), null);
      return;
    }
    const r = await enviarJson("/api/vendas", "POST", corpo);
    if (r.tipo === "ok") {
      router.push(`${hrefVenda(Number(r.json.id))}?salvo=venda`);
      router.refresh();
      return;
    }
    if (r.tipo === "campos") envio.mostrar(ordenarErros(camposDaApiFinanceiro(r.campos), CAMPOS_FORM_VENDA), r.erro);
    else envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  const texto = (campo: "comprador" | "documento" | "responsavel" | "despesasDescricao", max: number) => ({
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
        <legend>Animais vendidos</legend>
        <div className="grade-form">
          <div className="campo">
            <label htmlFor="venda-busca">Buscar</label>
            <input id="venda-busca" type="search" autoComplete="off" maxLength={30} placeholder="Código ou nome" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="venda-lote">Lote</label>
            <select id="venda-lote" value={lote} onChange={(e) => setLote(e.target.value)}>
              <option value="">Todos</option>
              {opcoes.lotes.map((l) => (
                <option key={l.id} value={String(l.id)}>
                  {l.nome}
                </option>
              ))}
              <option value="sem">Sem lote</option>
            </select>
          </div>
        </div>
        <p className="campo-dica" id="dica-animais">
          {v.animais.length === 0 ? "Nenhum animal marcado." : `${v.animais.length === 1 ? "1 animal marcado" : `${v.animais.length} animais marcados`}: ${v.animais.join(", ")}.`}
        </p>
        {erroDe("animais") ? (
          <p className="campo-erro" id="erro-animais">
            {erroDe("animais")}
          </p>
        ) : null}
        <ul className="lista-selecao lista-venda" id="campo-animais" tabIndex={-1} aria-describedby="dica-animais">
          {visiveis.length === 0 ? <li className="lista-vazia">Nenhum animal ativo com esse filtro.</li> : null}
          {visiveis.map((a) => (
            <li key={a.codigo} className="item-selecao">
              <label className="marcar">
                <input type="checkbox" checked={v.animais.includes(a.codigo)} onChange={() => alternar(a.codigo)} />
                <span className="item-selecao-texto">
                  <strong>{a.codigo}</strong>
                  {a.nome ? ` · ${a.nome}` : ""}
                  <span className="texto-suave">
                    {" "}
                    · {ROTULO_ESPECIE[a.especie]} · {a.loteNome ?? "sem lote"}
                    {a.pesoAtualKg !== null ? ` · ${kg(a.pesoAtualKg)} em ${data(a.dataUltimaPesagem ?? "")}` : " · sem pesagem"}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Preço</legend>
        <div className="opcoes-valor" role="radiogroup" aria-label="Como informar o preço">
          {opcoes.modos.map((m) => (
            <label key={m.valor} className="marcar">
              <input type="radio" name="modoPreco" value={m.valor} checked={v.modoPreco === m.valor} onChange={() => mudar("modoPreco", m.valor as ModoPreco)} />
              <span>{m.rotulo}</span>
            </label>
          ))}
        </div>
        <Campo
          campo="preco"
          rotulo={v.modoPreco === "kg" ? "Preço por kg vivo (R$)" : v.modoPreco === "cabeca" ? "Preço por cabeça (R$)" : "Valor total (R$)"}
          obrigatorio
          erro={erroDe("preco")}
          dica={v.modoPreco === "kg" ? "Ex.: 11,80. Cada animal vale preço × peso de saída." : "O total é dividido igualmente entre os animais."}
        >
          <input {...ligar("preco", true)} type="text" inputMode="decimal" autoComplete="off" maxLength={20} value={v.preco} onChange={(e) => mudar("preco", e.target.value)} aria-required="true" />
        </Campo>
        {v.animais.length > 0 ? (
          <div className="pesos-venda">
            <p className="campo-rotulo">Peso de saída (kg){v.modoPreco === "kg" ? " *" : " — opcional"}</p>
            <p className="campo-dica">Vem preenchido com a última pesagem. O peso informado vira uma pesagem de saída na data da venda.</p>
            <div className="grade-pesos">
              {v.animais.map((c) => (
                <div className="campo" key={c}>
                  <label htmlFor={`peso-${c}`}>{c}</label>
                  <input
                    id={`peso-${c}`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={8}
                    value={v.pesos[c] ?? ""}
                    onChange={(e) => {
                      const valor = e.target.value;
                      setV((atual) => ({ ...atual, pesos: { ...atual.pesos, [c]: valor } }));
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        ) : null}
        <div className="grade-form">
          <Campo campo="despesas" rotulo="Despesas da venda (R$)" erro={erroDe("despesas")} dica="Frete, comissão e taxas. Lança 1 despesa no financeiro.">
            <input {...ligar("despesas", true)} type="text" inputMode="decimal" autoComplete="off" maxLength={20} value={v.despesas} onChange={(e) => mudar("despesas", e.target.value)} />
          </Campo>
          <Campo campo="despesasDescricao" rotulo="Descrição das despesas" erro={erroDe("despesasDescricao")}>
            <input {...texto("despesasDescricao", opcoes.limites.despesasDescricao)} placeholder="Ex.: Frete e comissão" />
          </Campo>
        </div>
        <p className="previa-rateio" aria-live="polite">
          {textoPrevia}
        </p>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Comprador e recebimento</legend>
        <div className="grade-form">
          <Campo campo="comprador" rotulo="Comprador" obrigatorio erro={erroDe("comprador")}>
            <input {...texto("comprador", opcoes.limites.comprador)} placeholder="Ex.: Frigorífico da região" aria-required="true" />
          </Campo>
          <Campo campo="data" rotulo="Data da venda" obrigatorio erro={erroDe("data")} dica="Não pode ser antes da última pesagem ou transferência.">
            <input {...ligar("data", true)} type="date" max={opcoes.hoje} value={v.data} onChange={(e) => mudar("data", e.target.value)} aria-required="true" />
          </Campo>
          <Campo campo="recebimento" rotulo="Recebimento" obrigatorio erro={erroDe("recebimento")} dica="A receita fica pendente no financeiro até ser recebida.">
            <select {...ligar("recebimento", true)} value={v.recebimento} onChange={(e) => mudar("recebimento", e.target.value as ValoresVenda["recebimento"])}>
              <option value="recebido">Já recebido</option>
              <option value="pendente">A receber</option>
            </select>
          </Campo>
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
          <Campo campo="documento" rotulo="Número do documento" erro={erroDe("documento")} dica="GTA ou nota (só o número).">
            <input {...texto("documento", opcoes.limites.documento)} {...ligar("documento", true)} />
          </Campo>
          <Campo campo="responsavel" rotulo="Responsável" erro={erroDe("responsavel")}>
            <input {...texto("responsavel", opcoes.limites.responsavel)} />
          </Campo>
        </div>
        <Campo campo="observacoes" rotulo="Observações" erro={erroDe("observacoes")}>
          <textarea {...ligar("observacoes")} rows={3} maxLength={opcoes.limites.observacoes} value={v.observacoes} onChange={(e) => mudar("observacoes", e.target.value)} />
        </Campo>
      </fieldset>

      <p className="bloco-nota">
        Ao salvar: a receita entra uma vez só no financeiro{previa && !("erro" in previa) ? ` (${moeda(previa.totalCentavos)})` : ""}, os animais saem do rebanho ativo e as fichas continuam com o
        histórico.
      </p>
      <AcoesForm
        enviando={enviando}
        rotulo="Registrar venda"
        cancelar={
          <Link href="/vendas" className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
