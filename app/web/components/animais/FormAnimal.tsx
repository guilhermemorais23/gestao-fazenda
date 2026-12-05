"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CAMPOS_FORM,
  ROTULO_ESPECIE,
  ROTULO_STATUS,
  corpoDaEdicao,
  corpoDoCadastro,
  ordenarErros,
  valoresIniciais,
} from "../../lib/animais.ts";
import type { Candidato, ErroDeCampo, ValoresForm } from "../../lib/animais.ts";
import { data } from "../../lib/formato.ts";
import { modoDaPagina } from "../../lib/envio.ts";
import { cabecalhosEscrita } from "../../lib/modo.ts";
import { hrefRegistrarPesagem } from "../../lib/pesagens.ts";
import { hrefTransferir } from "../../lib/transferencia.ts";
import type { AnimalDaFicha, CategoriaOpcao, Especie, OpcoesAnimais, Sexo } from "../../lib/tipos.ts";
import SelectCategoria from "../form/SelectCategoria";
import SelectComNovo from "../form/SelectComNovo";
import { OBJETIVOS_LOTE, TIPOS_LOCAL_ANIMAL, corpoNovoLocal, corpoNovoLote } from "../../lib/novoItem.ts";
import { juntarCategorias } from "../../lib/categorias.ts";

import { Campo, Leitura, MensagemErro, idCampo, idDica, idErro } from "../form/Campos";
import { useRascunho } from "../form/useRascunho";

type Props = {
  modo: "criar" | "editar";
  opcoes: OpcoesAnimais;
  candidatos: Candidato[];
  /** Na edição, o animal como está na API. */
  animal: AnimalDaFicha | null;
};

type CampoTexto = Exclude<keyof ValoresForm, "nascimentoEstimado">;

const ROTULOS: Record<string, string> = {
  codigo: "Código",
  especie: "Espécie",
  brinco: "Brinco/RFID",
  nome: "Nome",
  raca: "Raça",
  sexo: "Sexo",
  categoria: "Categoria",
  origem: "Origem",
  dataEntrada: "Data de entrada",
  nascimento: "Nascimento",
  nascimentoEstimado: "Data estimada",
  pesoEntradaKg: "Peso de entrada",
  loteId: "Lote",
  localId: "Local",
  paiCodigo: "Pai",
  maeCodigo: "Mãe",
  status: "Status",
  dataSaida: "Data da saída",
  motivoSaida: "Motivo",
  observacoes: "Observações",
};

const SEM_RESPOSTA = "Não foi possível salvar agora. A API está ligada? Tente de novo.";

export default function FormAnimal({ modo, opcoes, candidatos, animal }: Props) {
  const router = useRouter();
  const criar = modo === "criar";
  const [valores, setValores] = useState<ValoresForm>(() => valoresIniciais(animal));
  useRascunho(valores, setValores);
  const [erros, setErros] = useState<ErroDeCampo[]>([]);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const resumoRef = useRef<HTMLDivElement>(null);
  // Categorias criadas agora nesta tela ("+ Nova categoria"), por espécie.
  const [novasCat, setNovasCat] = useState<Partial<Record<Especie, CategoriaOpcao[]>>>({});
  const categoriasDa = (esp: Especie) => juntarCategorias(opcoes.categoriasPorEspecie[esp], novasCat[esp] ?? []);

  const especie = (valores.especie || null) as Especie | null;
  const statusAtual = animal?.status ?? "ativo";
  // Vendido não muda de status aqui (só pela Venda, Parte 7); morto não volta a ativo.
  const statusEditavel = statusAtual !== "vendido";
  const statusEscolhivel = statusAtual === "ativo" || statusAtual === "baixado";
  const comSaida = valores.status === "morto" || valores.status === "baixado";

  const categorias = especie ? categoriasDa(especie).filter((c) => !valores.sexo || !c.sexo || c.sexo === valores.sexo) : [];
  // v1.1.0: locais e lotes criados agora nesta tela ("+ Novo local" / "+ Novo lote").
  const [novosLocais, setNovosLocais] = useState<{ id: number; nome: string }[]>([]);
  const [novosLotes, setNovosLotes] = useState<{ id: number; nome: string; especie: Especie }[]>([]);
  const todosLotes = [...opcoes.lotes.map((l) => ({ id: l.id, nome: l.nome, especie: l.especie })), ...novosLotes];
  const locais = [...opcoes.locais.map((l) => ({ id: l.id, nome: l.nome })), ...novosLocais];
  const lotes = especie ? todosLotes.filter((l) => l.especie === especie) : [];
  const parentes = (sexo: Sexo) =>
    especie ? candidatos.filter((c) => c.especie === especie && c.sexo === sexo && c.codigo !== animal?.codigo) : [];
  const erroDe = (campo: string) => erros.find((e) => e.campo === campo)?.mensagem ?? null;

  /** Muda um campo e limpa o que deixou de fazer sentido (categoria, lote, pai e mãe dependem da espécie). */
  function mudar(campo: keyof ValoresForm, valor: string | boolean) {
    setValores((atual) => {
      const novo = { ...atual, [campo]: valor } as ValoresForm;
      const esp = (novo.especie || null) as Especie | null;
      const cat = esp ? categoriasDa(esp).find((c) => c.valor === novo.categoria) : undefined;
      if (novo.categoria && (!cat || (novo.sexo && cat.sexo && cat.sexo !== novo.sexo))) novo.categoria = "";
      if (campo === "especie") {
        if (novo.loteId && !todosLotes.some((l) => String(l.id) === novo.loteId && l.especie === esp)) novo.loteId = "";
        for (const k of ["paiCodigo", "maeCodigo"] as const) {
          if (novo[k] && !candidatos.some((c) => c.codigo === novo[k] && c.especie === esp)) novo[k] = "";
        }
      }
      return novo;
    });
    // O erro do campo some quando a pessoa mexe nele (a API confere tudo de novo ao salvar).
    setErros((lista) => (lista.some((e) => e.campo === campo) ? lista.filter((e) => e.campo !== campo) : lista));
  }

  function mostrarErros(lista: ErroDeCampo[], geral: string | null) {
    flushSync(() => {
      setErros(lista);
      setErroGeral(geral);
      setEnviando(false);
    });
    // Foco no primeiro campo com erro; se o campo não está na tela, no resumo.
    const primeiro = lista.length ? document.getElementById(idCampo(lista[0].campo)) : null;
    if (primeiro) primeiro.focus();
    else resumoRef.current?.focus();
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErroGeral(null);
    const corpo = criar ? corpoDoCadastro(valores) : corpoDaEdicao(valores, { statusEditavel });
    const url = criar ? "/api/animais" : `/api/animais/${encodeURIComponent(animal?.codigo ?? "")}`;
    let resposta: Response;
    try {
      resposta = await fetch(url, {
        method: criar ? "POST" : "PUT",
        // Parte 11 (D7): o modo da página vai junto; trocou em outra aba = 409 com a mensagem.
        headers: cabecalhosEscrita(modoDaPagina()),
        body: JSON.stringify(corpo),
      });
    } catch {
      mostrarErros([], SEM_RESPOSTA);
      return;
    }
    const json = (await resposta.json().catch(() => null)) as { codigo?: string; erro?: string; campos?: Record<string, string> } | null;
    if (resposta.ok && typeof json?.codigo === "string") {
      // O botão continua desligado até a ficha abrir.
      router.push(`/animais/${encodeURIComponent(json.codigo)}?salvo=${criar ? "criado" : "editado"}`);
      return;
    }
    if (resposta.status === 400 && json?.campos && typeof json.campos === "object") {
      mostrarErros(ordenarErros(json.campos, CAMPOS_FORM), json.erro ?? "Confira os campos marcados.");
      return;
    }
    if (resposta.status === 404) {
      mostrarErros([], "Este animal não foi encontrado. Volte para a lista e abra de novo.");
      return;
    }
    mostrarErros([], (resposta.status === 400 || resposta.status === 409) && json?.erro ? json.erro : SEM_RESPOSTA);
  }

  /** Props comuns de um controle: id, erro e dica ligados para o leitor de tela. */
  const ligar = (campo: string, dica?: boolean) => {
    const erro = erroDe(campo);
    const descricao = [erro ? idErro(campo) : null, dica ? idDica(campo) : null].filter(Boolean).join(" ");
    return { id: idCampo(campo), "aria-invalid": erro ? true : undefined, "aria-describedby": descricao || undefined };
  };

  const texto = (campo: CampoTexto) => ({
    ...ligar(campo),
    value: valores[campo],
    onChange: (e: { target: { value: string } }) => mudar(campo, e.target.value),
  });

  const temErro = erros.length > 0 || erroGeral !== null;
  const codigoMostrado = criar ? (especie ? opcoes.proximoCodigo[especie] : null) : (animal?.codigo ?? null);

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <div ref={resumoRef} tabIndex={-1} className="resumo-erros" role={temErro ? "alert" : undefined} hidden={!temErro}>
        {temErro ? (
          <>
            <p className="resumo-erros-titulo">{erroGeral ?? "Confira os campos marcados."}</p>
            {erros.length ? (
              <ul>
                {erros.map((e) => (
                  <li key={e.campo}>
                    <a href={`#${idCampo(e.campo)}`}>
                      {Object.hasOwn(ROTULOS, e.campo) ? ROTULOS[e.campo] : e.campo}: {e.mensagem}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </div>

      <p className="form-legenda">
        Campos com <span aria-hidden="true">*</span>
        <span className="sr-only">asterisco</span> são obrigatórios. A API confere todos os dados ao salvar.
      </p>

      <fieldset className="grupo-form">
        <legend>Identificação</legend>
        <div className="grade-form">
          {criar ? (
            <Campo campo="especie" rotulo="Espécie" obrigatorio erro={erroDe("especie")}>
              <select {...texto("especie")} aria-required="true">
                <option value="">Escolha</option>
                {opcoes.especies.map((e) => (
                  <option key={e.valor} value={e.valor}>
                    {ROTULO_ESPECIE[e.valor]}
                  </option>
                ))}
              </select>
            </Campo>
          ) : (
            <Leitura rotulo="Espécie" valor={ROTULO_ESPECIE[animal!.especie]} motivo="Definida no cadastro; não muda." />
          )}
          <Leitura
            rotulo="Código"
            valor={codigoMostrado ?? "Escolha a espécie"}
            motivo={criar ? "Gerado automaticamente pela espécie, ao salvar." : "Gerado no cadastro; não muda."}
            dado
          />
          <Campo campo="brinco" rotulo="Brinco/RFID" erro={erroDe("brinco")} dica="Letras, números e hífen. Não pode repetir.">
            <input {...texto("brinco")} {...ligar("brinco", true)} type="text" autoCapitalize="characters" autoComplete="off" maxLength={opcoes.limites.brinco} />
          </Campo>
          <Campo campo="nome" rotulo="Nome" erro={erroDe("nome")}>
            <input {...texto("nome")} type="text" autoComplete="off" maxLength={opcoes.limites.nome} />
          </Campo>
          <Campo campo="raca" rotulo="Raça" erro={erroDe("raca")}>
            <input {...texto("raca")} type="text" autoComplete="off" maxLength={opcoes.limites.raca} />
          </Campo>
          <Campo campo="sexo" rotulo="Sexo" obrigatorio erro={erroDe("sexo")}>
            <select {...texto("sexo")} aria-required="true">
              <option value="">Escolha</option>
              {opcoes.sexos.map((s) => (
                <option key={s.valor} value={s.valor}>
                  {s.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          <Campo
            campo="categoria"
            rotulo="Categoria"
            obrigatorio
            erro={erroDe("categoria")}
            dica={especie ? "Depende da espécie e do sexo." : "Escolha a espécie primeiro."}
          >
            <SelectCategoria
              selectProps={{ ...texto("categoria"), ...ligar("categoria", true), "aria-required": true, disabled: !especie }}
              opcoes={categorias}
              contexto="animal"
              especie={especie}
              onCriada={(c) => {
                if (!especie) return;
                const nova: CategoriaOpcao = { ...c, sexo: null };
                setNovasCat((n) => ({ ...n, [especie]: juntarCategorias(n[especie] ?? [], [nova]) }));
                setValores((a) => ({ ...a, categoria: c.valor }));
                setErros((lista) => lista.filter((e) => e.campo !== "categoria"));
              }}
            />
          </Campo>
        </div>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Entrada na fazenda</legend>
        <div className="grade-form">
          {criar ? (
            <>
              <Campo campo="origem" rotulo="Origem" obrigatorio erro={erroDe("origem")} dica="Compra não entra aqui: use “Nova entrada”, na lista de Animais (lança a despesa).">
                <select {...texto("origem")} {...ligar("origem", true)} aria-required="true">
                  <option value="">Escolha</option>
                  {opcoes.origens.map((o) => (
                    <option key={o.valor} value={o.valor}>
                      {o.rotulo}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo campo="dataEntrada" rotulo="Data de entrada" obrigatorio erro={erroDe("dataEntrada")}>
                <input {...texto("dataEntrada")} type="date" aria-required="true" />
              </Campo>
            </>
          ) : (
            <>
              <Leitura rotulo="Origem" valor={animal!.origemRotulo} motivo="Definida na entrada; não muda." />
              <Leitura rotulo="Data de entrada" valor={data(animal!.dataEntrada)} motivo="Definida na entrada; não muda." dado />
            </>
          )}
          <Campo
            campo="nascimento"
            rotulo="Nascimento"
            erro={erroDe("nascimento")}
            dica={valores.origem === "nascimento" ? "Nascido na fazenda: é a mesma data da entrada." : undefined}
          >
            <input {...texto("nascimento")} {...ligar("nascimento", valores.origem === "nascimento")} type="date" />
          </Campo>
          <div className="campo campo-marcar">
            <label htmlFor={idCampo("nascimentoEstimado")} className="marcar">
              <input
                {...ligar("nascimentoEstimado")}
                type="checkbox"
                checked={valores.nascimentoEstimado}
                onChange={(e) => mudar("nascimentoEstimado", e.target.checked)}
              />
              <span>Data de nascimento estimada</span>
            </label>
            <MensagemErro campo="nascimentoEstimado" erro={erroDe("nascimentoEstimado")} />
          </div>
          {criar ? (
            <Campo campo="pesoEntradaKg" rotulo="Peso de entrada (kg)" erro={erroDe("pesoEntradaKg")} dica="Vira a primeira pesagem. Ex.: 412,5">
              <input
                {...texto("pesoEntradaKg")}
                {...ligar("pesoEntradaKg", true)}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="next"
              />
            </Campo>
          ) : (
            <Leitura
              rotulo="Pesagens"
              valor="Ver na aba Pesagens da ficha"
              motivo={
                <Link href={hrefRegistrarPesagem(animal?.codigo)} className="link-acao">
                  Registrar pesagem
                </Link>
              }
            />
          )}
          {criar ? (
            <>
              <Campo novo="local" campo="localId" rotulo="Local" obrigatorio erro={erroDe("localId")} dica={locais.length ? undefined : "Ainda não há locais: use “+ Novo local”."}>
                <SelectComNovo
                  selectProps={{ ...texto("localId"), ...ligar("localId", !locais.length), "aria-required": true }}
                  opcoes={locais.map((l) => ({ valor: String(l.id), rotulo: l.nome }))}
                  vazio="Escolha"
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
                  selectProps={{ ...texto("loteId"), ...ligar("loteId", true), disabled: !especie }}
                  opcoes={lotes.map((l) => ({ valor: String(l.id), rotulo: l.nome }))}
                  vazio="Sem lote"
                  rotuloNovo="+ Novo lote"
                  rotuloNome="Nome do novo lote"
                  extra={{ rotulo: "Objetivo", opcoes: OBJETIVOS_LOTE, inicial: "engorda" }}
                  url="/api/lotes"
                  montar={(nome, objetivo) => corpoNovoLote(nome, objetivo, especie, valores.localId)}
                  onCriado={(o) => {
                    if (!especie) return;
                    setNovosLotes((n) => [...n, { id: Number(o.valor), nome: o.rotulo, especie }]);
                    mudar("loteId", o.valor);
                  }}
                />
              </Campo>
            </>
          ) : (
            <>
              <Leitura rotulo="Lote" valor={animal!.loteNome ?? "Sem lote"} motivo={<MotivoTransferir animal={animal!} />} />
              <Leitura rotulo="Local" valor={animal!.localNome ?? "—"} motivo={<MotivoTransferir animal={animal!} />} />
            </>
          )}
        </div>
      </fieldset>

      <fieldset className="grupo-form">
        <legend>Genealogia</legend>
        <div className="grade-form">
          {(
            [
              ["paiCodigo", "Pai", "M", "Só machos da mesma espécie."],
              ["maeCodigo", "Mãe", "F", "Só fêmeas da mesma espécie."],
            ] as const
          ).map(([campo, rotulo, sexo, dica]) => (
            <Campo key={campo} campo={campo} rotulo={rotulo} erro={erroDe(campo)} dica={especie ? dica : "Escolha a espécie primeiro."}>
              <select {...texto(campo)} {...ligar(campo, true)} disabled={!especie}>
                <option value="">Não informado</option>
                {parentes(sexo).map((c) => (
                  <option key={c.codigo} value={c.codigo}>
                    {c.codigo}
                    {c.nome ? ` — ${c.nome}` : ""}
                    {c.status !== "ativo" ? ` (${ROTULO_STATUS[c.status].toLowerCase()})` : ""}
                  </option>
                ))}
              </select>
            </Campo>
          ))}
        </div>
      </fieldset>

      {criar ? null : (
        <fieldset className="grupo-form">
          <legend>Situação</legend>
          <div className="grade-form">
            {statusEscolhivel ? (
              <Campo campo="status" rotulo="Status" erro={erroDe("status")} dica="Morto ou baixado pede data e motivo. O animal nunca é apagado.">
                <select {...texto("status")} {...ligar("status", true)}>
                  {opcoes.status
                    .filter((s) => s.editavel)
                    .map((s) => (
                      <option key={s.valor} value={s.valor}>
                        {s.rotulo}
                      </option>
                    ))}
                </select>
              </Campo>
            ) : (
              <Leitura
                rotulo="Status"
                valor={ROTULO_STATUS[statusAtual]}
                motivo={statusAtual === "vendido" ? "Venda só pela tela de Venda (Parte 7)." : "Animal morto não muda de status."}
              />
            )}
            {statusEditavel && comSaida ? (
              <>
                <Campo campo="dataSaida" rotulo={valores.status === "morto" ? "Data da morte" : "Data da baixa"} obrigatorio erro={erroDe("dataSaida")}>
                  <input {...texto("dataSaida")} type="date" aria-required="true" />
                </Campo>
                <Campo campo="motivoSaida" rotulo="Motivo" obrigatorio erro={erroDe("motivoSaida")}>
                  <input {...texto("motivoSaida")} type="text" autoComplete="off" maxLength={opcoes.limites.motivoSaida} aria-required="true" />
                </Campo>
              </>
            ) : null}
            {statusAtual === "vendido" && animal?.dataSaida ? <Leitura rotulo="Data da venda" valor={data(animal.dataSaida)} motivo="Lançada pela Venda." dado /> : null}
          </div>
        </fieldset>
      )}

      <fieldset className="grupo-form">
        <legend>Observações</legend>
        <Campo
          campo="observacoes"
          rotulo="Observações"
          erro={erroDe("observacoes")}
          dica={`${valores.observacoes.length} de ${opcoes.limites.observacoes} caracteres.`}
          rotuloOculto
        >
          <textarea {...texto("observacoes")} {...ligar("observacoes", true)} rows={4} maxLength={opcoes.limites.observacoes} />
        </Campo>
      </fieldset>

      <div className="acoes-form">
        <button type="submit" className="botao botao-principal" disabled={enviando}>
          {enviando ? "Salvando…" : criar ? "Cadastrar animal" : "Salvar alterações"}
        </button>
        <Link href={criar ? "/animais" : `/animais/${encodeURIComponent(animal?.codigo ?? "")}`} className="botao botao-secundario">
          Cancelar
        </Link>
        <p className="filtros-status" aria-live="polite">
          {enviando ? "Enviando para a API…" : ""}
        </p>
      </div>
    </form>
  );
}

/** Lote e local mudam pela transferência, que grava o histórico (Parte 4). */
function MotivoTransferir({ animal }: { animal: AnimalDaFicha }) {
  if (animal.status !== "ativo") return <>Só animal ativo é transferido.</>;
  return (
    <>
      Muda pela{" "}
      <Link href={hrefTransferir([animal.codigo])} className="link-acao">
        Transferir
      </Link>
      , que guarda o histórico.
    </>
  );
}
