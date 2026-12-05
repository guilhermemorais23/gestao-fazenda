"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros } from "../../lib/animais.ts";
import { kg } from "../../lib/formato.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import {
  CAMPOS_FORM_ENTRADA,
  LIMITE_LINHAS,
  LIMITES_TEXTO_ENTRADA,
  camposDaApi,
  categoriasDoSexo,
  centavosBR,
  corpoDaEntrada,
  hrefEntrada,
  novaLinha,
  previaRateio,
  textoPrevia,
} from "../../lib/entradas.ts";
import type { LinhaEntrada, ModoValor, ValoresEntrada } from "../../lib/entradas.ts";
import { errosDosAnimais } from "../../lib/transferencia.ts";
import type { CategoriaOpcao, Especie, OpcoesEntradas, Sexo } from "../../lib/tipos.ts";
import SelectCategoria from "../form/SelectCategoria";
import SelectComNovo from "../form/SelectComNovo";
import { OBJETIVOS_LOTE, TIPOS_LOCAL_ANIMAL, corpoNovoLocal, corpoNovoLote } from "../../lib/novoItem.ts";
import { juntarCategorias } from "../../lib/categorias.ts";

import { AcoesForm, Campo, ResumoErros, idCampo, useEnvio } from "../form/Campos";
import { useRascunho } from "../form/useRascunho";

type Props = { opcoes: OpcoesEntradas; hoje: string };

const ROTULOS: Record<string, string> = {
  tipo: "Tipo de entrada",
  data: "Data da entrada",
  especie: "Espécie",
  raca: "Raça",
  loteId: "Lote",
  localId: "Local",
  fornecedor: "Fornecedor ou origem",
  responsavel: "Responsável",
  documento: "Documento",
  valor: "Valor da compra",
  observacoes: "Observações",
  animais: "Animais",
};

type CampoLinha = Exclude<keyof LinhaEntrada, "chave">;
const idLinha = (chave: number, campo: CampoLinha) => idCampo(`linha-${chave}-${campo}`);

// Nova entrada (Parte 5): compra, nascimento ou transferência, de um animal ou de um grupo (D4,
// até 200). Os dados em comum vêm uma vez; cada animal tem a sua linha. A compra lança UMA despesa
// e o valor é rateado por igual (D1), com a prévia aqui. Tudo ou nada: se uma linha falhar, nada
// é gravado e a linha mostra o erro.
export default function FormEntrada({ opcoes, hoje }: Props) {
  const router = useRouter();
  const [valores, setValores] = useState<ValoresEntrada>({
    tipo: "compra",
    data: hoje,
    especie: "",
    raca: "",
    loteId: "",
    localId: "",
    fornecedor: "",
    responsavel: "",
    documento: "",
    observacoes: "",
    modoValor: "total",
    valor: "",
  });
  const [linhas, setLinhas] = useState<LinhaEntrada[]>([novaLinha(1)]);
  useRascunho(valores, setValores);
  useRascunho(linhas, setLinhas, "linhas");
  const proxima = useRef(2);
  const [porLinha, setPorLinha] = useState<Record<string, string>>({});
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;
  // Categorias criadas agora nesta tela ("+ Nova categoria"), por espécie.
  const [novasCat, setNovasCat] = useState<Partial<Record<Especie, CategoriaOpcao[]>>>({});

  const especie = (opcoes.especies.find((e) => e.valor === valores.especie)?.valor ?? "") as Especie | "";
  const categorias = especie ? juntarCategorias(opcoes.categoriasPorEspecie[especie], novasCat[especie] ?? []) : [];
  // v1.1.0: locais e lotes criados agora nesta tela ("+ Novo local" / "+ Novo lote").
  const [novosLocais, setNovosLocais] = useState<{ id: number; nome: string }[]>([]);
  const [novosLotes, setNovosLotes] = useState<{ id: number; nome: string; especie: Especie; localId: number }[]>([]);
  const locais = [...opcoes.locais.map((l) => ({ id: l.id, nome: l.nome })), ...novosLocais];
  const todosLotes = [...opcoes.lotes.map((l) => ({ id: l.id, nome: l.nome, especie: l.especie, localId: l.localId })), ...novosLotes];
  const lotes = especie ? todosLotes.filter((l) => l.especie === especie) : [];
  const lote = lotes.find((l) => String(l.id) === valores.loteId) ?? null;
  const localDoLote = lote ? (locais.find((l) => l.id === lote.localId) ?? null) : null;
  const compra = valores.tipo === "compra";
  const nascimento = valores.tipo === "nascimento";
  const pesoMax = especie ? opcoes.limites.pesoMaxKgPorEspecie[especie] : null;

  // Prévia do rateio (D1): calculada a cada digitação, sem estado próprio.
  const lido = compra ? centavosBR(valores.valor) : null;
  const previa = lido && "centavos" in lido ? previaRateio(valores.modoValor, lido.centavos, linhas.length) : null;
  const textoDaPrevia = lido && "erro" in lido ? lido.erro : previa === null ? null : "erro" in previa ? previa.erro : textoPrevia(previa);

  function mudar<K extends keyof ValoresEntrada>(campo: K, valor: ValoresEntrada[K]) {
    setValores((atual) => {
      const novo = { ...atual, [campo]: valor };
      // Trocar a espécie limpa o lote (é de uma espécie só).
      if (campo === "especie") novo.loteId = "";
      return novo;
    });
    // Categoria depende da espécie: trocar a espécie limpa a categoria de cada linha.
    if (campo === "especie") setLinhas((ls) => ls.map((l) => ({ ...l, categoria: "" })));
    envio.limpar(campo === "modoValor" ? "valor" : campo);
  }

  function mudarLinha(i: number, campo: CampoLinha, valor: string) {
    setLinhas((ls) =>
      ls.map((l, j) => {
        if (j !== i) return l;
        const nova = { ...l, [campo]: valor };
        // Categoria de outro sexo não serve: volta para "Escolha".
        if (campo === "sexo" && !categoriasDoSexo(categorias, valor as Sexo).some((c) => c.valor === l.categoria)) nova.categoria = "";
        return nova;
      }),
    );
    setPorLinha((m) => {
      const n = String(i + 1);
      if (!Object.hasOwn(m, n)) return m;
      const novo = { ...m };
      delete novo[n];
      return novo;
    });
  }

  function adicionar(qtd: number) {
    setLinhas((ls) => {
      const novas = [...ls];
      for (let k = 0; k < qtd && novas.length < LIMITE_LINHAS; k++) novas.push(novaLinha(proxima.current++, novas.at(-1)));
      return novas;
    });
    envio.limpar("animais");
  }

  function tirar(i: number) {
    setLinhas((ls) => ls.filter((_, j) => j !== i));
    // Os erros vêm pelo número da linha: tirar uma linha muda a numeração, então somem.
    setPorLinha({});
    envio.limpar("animais");
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    envio.comecar();
    const { corpo, erros } = corpoDaEntrada(valores, linhas);
    if (Object.keys(erros).length) {
      envio.mostrar(ordenarErros(erros, CAMPOS_FORM_ENTRADA), null);
      return;
    }
    const r = await enviarJson("/api/entradas", "POST", corpo);
    if (r.tipo === "ok" && typeof r.json.id === "number") {
      router.push(`${hrefEntrada(r.json.id)}?salvo=criada`);
      return;
    }
    if (r.tipo === "campos") {
      setPorLinha(errosDosAnimais(r.json));
      envio.mostrar(ordenarErros(camposDaApi(r.campos), CAMPOS_FORM_ENTRADA), r.erro);
      return;
    }
    envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  const texto = (campo: "raca" | "fornecedor" | "responsavel" | "documento") => ({
    ...ligar(campo),
    type: "text",
    autoComplete: "off",
    maxLength: LIMITES_TEXTO_ENTRADA[campo],
    value: valores[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });
  const erroAnimais = erroDe("animais");

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />

      <fieldset className="grupo-form">
        <legend>Entrada</legend>
        <div className="grade-form">
          <Campo campo="tipo" rotulo="Tipo de entrada" obrigatorio erro={erroDe("tipo")} dica={compra ? "A compra lança uma despesa no financeiro." : "Nascimento e transferência não lançam despesa."}>
            <select {...ligar("tipo", true)} value={valores.tipo} onChange={(e) => mudar("tipo", e.target.value)} aria-required="true">
              {opcoes.tipos.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo campo="data" rotulo="Data da entrada" obrigatorio erro={erroDe("data")} dica="Não pode ser no futuro.">
            <input {...ligar("data", true)} type="date" max={hoje} value={valores.data} onChange={(e) => mudar("data", e.target.value)} aria-required="true" />
          </Campo>
          <Campo campo="especie" rotulo="Espécie" obrigatorio erro={erroDe("especie")}>
            <select {...ligar("especie")} value={valores.especie} onChange={(e) => mudar("especie", e.target.value)} aria-required="true">
              <option value="">Escolha</option>
              {opcoes.especies.map((e) => (
                <option key={e.valor} value={e.valor}>
                  {e.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo campo="raca" rotulo="Raça" erro={erroDe("raca")}>
            <input {...texto("raca")} placeholder="Ex.: Nelore" />
          </Campo>
          <Campo
            novo="local"
            campo="localId"
            rotulo="Local"
            obrigatorio={!lote}
            erro={erroDe("localId")}
            dica={lote ? "Sem escolher, os animais vão para o local do lote." : locais.length ? undefined : "Ainda não há locais: use “+ Novo local”."}
          >
            <SelectComNovo
              selectProps={{ ...ligar("localId", !!lote || !locais.length), value: valores.localId, onChange: (e) => mudar("localId", e.target.value), "aria-required": lote ? undefined : true }}
              opcoes={locais.map((l) => ({ valor: String(l.id), rotulo: l.nome }))}
              vazio={lote ? `Local do lote${localDoLote ? ` (${localDoLote.nome})` : ""}` : "Escolha"}
              rotuloNovo="+ Novo local"
              rotuloNome="Nome do novo local"
              extra={{ rotulo: "Tipo", opcoes: TIPOS_LOCAL_ANIMAL, inicial: "pasto" }}
              url="/api/locais"
              montar={corpoNovoLocal}
              onCriado={(o) => {
                setNovosLocais((n) => [...n, { id: Number(o.valor), nome: o.rotulo }]);
                mudar("localId", o.valor);
              }}
            />
          </Campo>
          <Campo novo="lote" campo="loteId" rotulo="Lote" erro={erroDe("loteId")} dica={especie ? "Só lotes da espécie escolhida." : "Escolha a espécie primeiro."}>
            <SelectComNovo
              selectProps={{ ...ligar("loteId", true), value: valores.loteId, disabled: !especie, onChange: (e) => mudar("loteId", e.target.value) }}
              opcoes={lotes.map((l) => ({ valor: String(l.id), rotulo: l.nome }))}
              vazio="Sem lote"
              rotuloNovo="+ Novo lote"
              rotuloNome="Nome do novo lote"
              extra={{ rotulo: "Objetivo", opcoes: OBJETIVOS_LOTE, inicial: "engorda" }}
              url="/api/lotes"
              montar={(nome, objetivo) => corpoNovoLote(nome, objetivo, especie || null, valores.localId)}
              onCriado={(o) => {
                if (!especie) return;
                setNovosLotes((n) => [...n, { id: Number(o.valor), nome: o.rotulo, especie, localId: Number(valores.localId) }]);
                mudar("loteId", o.valor);
              }}
            />
          </Campo>
          <Campo campo="fornecedor" rotulo={nascimento ? "Origem" : compra ? "Fornecedor" : "Fazenda de origem"} erro={erroDe("fornecedor")}>
            <input {...texto("fornecedor")} placeholder={compra ? "Ex.: Fazenda Boa Vista" : undefined} />
          </Campo>
          <Campo campo="documento" rotulo="Número do documento" erro={erroDe("documento")} dica="Nota fiscal ou GTA (só o número).">
            <input {...texto("documento")} {...ligar("documento", true)} />
          </Campo>
          <Campo campo="responsavel" rotulo="Responsável" erro={erroDe("responsavel")}>
            <input {...texto("responsavel")} />
          </Campo>
        </div>
      </fieldset>

      {compra ? (
        <fieldset className="grupo-form">
          <legend>Valor da compra</legend>
          <div className="opcoes-valor" role="radiogroup" aria-label="Como informar o valor">
            {(
              [
                ["total", "Valor total"],
                ["cabeca", "Valor por cabeça"],
              ] as [ModoValor, string][]
            ).map(([modo, rotulo]) => (
              <label key={modo} className="marcar">
                <input type="radio" name="modoValor" value={modo} checked={valores.modoValor === modo} onChange={() => mudar("modoValor", modo)} />
                <span>{rotulo}</span>
              </label>
            ))}
          </div>
          <Campo
            campo="valor"
            rotulo={valores.modoValor === "total" ? "Valor total (R$)" : "Valor por cabeça (R$)"}
            obrigatorio
            erro={erroDe("valor")}
            dica="Ex.: 32.000,00. O valor é repartido por igual entre os animais, centavo por centavo."
          >
            <input
              {...ligar("valor", true)}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              maxLength={20}
              value={valores.valor}
              onChange={(e) => mudar("valor", e.target.value)}
              aria-required="true"
            />
          </Campo>
          <p className="previa-rateio" aria-live="polite">
            {textoDaPrevia ?? "Digite o valor para ver quanto fica cada animal."}
          </p>
        </fieldset>
      ) : null}

      <fieldset className="grupo-form">
        <legend>
          Animais ({linhas.length}
          {linhas.length >= LIMITE_LINHAS ? `, máximo de ${LIMITE_LINHAS}` : ""})
        </legend>
        <div id={idCampo("animais")} tabIndex={-1} className="campo" data-erro={erroAnimais ? true : undefined}>
          <p className="campo-dica">
            Um animal por linha. Os códigos são gerados ao salvar{especie ? ` (o próximo é ${opcoes.proximoCodigo[especie]})` : ""}. Brinco, nome e peso são opcionais
            {pesoMax ? `; peso até ${kg(pesoMax)}` : ""}.
          </p>
          <ol className="linhas-entrada">
            {linhas.map((l, i) => {
              const n = String(i + 1);
              const erro = Object.hasOwn(porLinha, n) ? porLinha[n] : null;
              const doSexo = categoriasDoSexo(categorias, l.sexo as Sexo | "");
              return (
                <li key={l.chave} className="linha-entrada" data-erro={erro ? true : undefined}>
                  <div className="linha-entrada-topo">
                    <span className="linha-entrada-numero">Animal {n}</span>
                    {linhas.length > 1 ? (
                      <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => tirar(i)} aria-label={`Tirar o animal ${n}`}>
                        Tirar
                      </button>
                    ) : null}
                  </div>
                  {erro ? <p className="campo-erro">{erro}</p> : null}
                  <div className="grade-form">
                    <div className="campo">
                      <label htmlFor={idLinha(l.chave, "sexo")}>
                        Sexo<span className="obrigatorio"> *</span>
                      </label>
                      <select id={idLinha(l.chave, "sexo")} value={l.sexo} onChange={(e) => mudarLinha(i, "sexo", e.target.value)} aria-required="true">
                        <option value="">Escolha</option>
                        {opcoes.sexos.map((s) => (
                          <option key={s.valor} value={s.valor}>
                            {s.rotulo}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="campo">
                      <label htmlFor={idLinha(l.chave, "categoria")}>
                        Categoria<span className="obrigatorio"> *</span>
                      </label>
                      <SelectCategoria
                        selectProps={{
                          id: idLinha(l.chave, "categoria"),
                          value: l.categoria,
                          disabled: !especie,
                          onChange: (e) => mudarLinha(i, "categoria", e.target.value),
                          "aria-required": true,
                        }}
                        vazio={especie ? "Escolha" : "Escolha a espécie"}
                        opcoes={doSexo}
                        contexto="animal"
                        especie={especie || null}
                        onCriada={(c) => {
                          if (!especie) return;
                          const nova: CategoriaOpcao = { ...c, sexo: null };
                          setNovasCat((n) => ({ ...n, [especie]: juntarCategorias(n[especie] ?? [], [nova]) }));
                          mudarLinha(i, "categoria", c.valor);
                        }}
                      />
                    </div>
                    <div className="campo">
                      <label htmlFor={idLinha(l.chave, "brinco")}>Brinco</label>
                      <input
                        id={idLinha(l.chave, "brinco")}
                        type="text"
                        autoComplete="off"
                        autoCapitalize="characters"
                        maxLength={LIMITES_TEXTO_ENTRADA.brinco}
                        value={l.brinco}
                        onChange={(e) => mudarLinha(i, "brinco", e.target.value)}
                      />
                    </div>
                    <div className="campo">
                      <label htmlFor={idLinha(l.chave, "nome")}>Nome</label>
                      <input
                        id={idLinha(l.chave, "nome")}
                        type="text"
                        autoComplete="off"
                        maxLength={LIMITES_TEXTO_ENTRADA.nome}
                        value={l.nome}
                        onChange={(e) => mudarLinha(i, "nome", e.target.value)}
                      />
                    </div>
                    <div className="campo">
                      <label htmlFor={idLinha(l.chave, "peso")}>Peso de entrada (kg)</label>
                      <input
                        id={idLinha(l.chave, "peso")}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        enterKeyHint="next"
                        maxLength={12}
                        placeholder="Ex.: 312,5"
                        value={l.peso}
                        onChange={(e) => mudarLinha(i, "peso", e.target.value)}
                      />
                    </div>
                    {nascimento ? null : (
                      <div className="campo">
                        <label htmlFor={idLinha(l.chave, "nascimento")}>Nascimento</label>
                        <input
                          id={idLinha(l.chave, "nascimento")}
                          type="date"
                          max={valores.data || hoje}
                          value={l.nascimento}
                          onChange={(e) => mudarLinha(i, "nascimento", e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          {nascimento ? <p className="campo-dica">Nascido na fazenda: a data de nascimento é a data da entrada.</p> : null}
          {erroAnimais ? <p className="campo-erro">{erroAnimais}</p> : null}
          <div className="acoes-form">
            <button type="button" className="botao botao-secundario" onClick={() => adicionar(1)} disabled={linhas.length >= LIMITE_LINHAS}>
              + 1 animal
            </button>
            <button type="button" className="botao botao-secundario" onClick={() => adicionar(10)} disabled={linhas.length >= LIMITE_LINHAS}>
              + 10 animais
            </button>
            <p className="campo-dica">A linha nova repete o sexo e a categoria da última.</p>
          </div>
        </div>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Observações</legend>
        <Campo campo="observacoes" rotulo="Observações" rotuloOculto erro={erroDe("observacoes")}>
          <textarea {...ligar("observacoes")} maxLength={LIMITES_TEXTO_ENTRADA.observacoes} value={valores.observacoes} onChange={(e) => mudar("observacoes", e.target.value)} />
        </Campo>
      </fieldset>

      <AcoesForm
        enviando={enviando}
        rotulo={linhas.length === 1 ? "Registrar entrada" : `Registrar entrada de ${linhas.length} animais`}
        cancelar={
          <Link href="/animais" className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
