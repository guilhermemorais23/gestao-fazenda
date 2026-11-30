"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ordenarErros, rotuloCategoria } from "../../lib/animais.ts";
import { SEM_RESPOSTA, enviarJson } from "../../lib/envio.ts";
import { data, kg } from "../../lib/formato.ts";
import { CAMPOS_FORM_PESAGEM, LIMITES_PESAGEM, contarPesados, corpoDaPesagem, hrefDepoisDaPesagem, textoPesagensGravadas } from "../../lib/pesagens.ts";
import type { LinhaPesagem, ValoresPesagem } from "../../lib/pesagens.ts";
import { errosDosAnimais } from "../../lib/transferencia.ts";
import { AcoesForm, Campo, ResumoErros, idCampo, idDica, idErro, useEnvio } from "../form/Campos";
import TabelaPesagemLote from "./TabelaPesagemLote";

export type AnimalParaPesar = {
  codigo: string;
  nome: string | null;
  categoria: string;
  pesoAtualKg: number | null;
  dataUltimaPesagem: string | null;
};

type Props = {
  /** Um animal = pesagem individual; o lote = um campo de peso por animal (vazio = não pesado). */
  modo: "individual" | "lote";
  animais: AnimalParaPesar[];
  tipos: { valor: string; rotulo: string }[];
  tipoPadrao: string;
  hoje: string;
  /** Peso máximo aceito para a espécie (só a dica; a API confere). */
  pesoMaxKg: number | null;
  voltar: { href: string; rotulo: string };
};

const ROTULOS: Record<string, string> = {
  data: "Data da pesagem",
  tipo: "Tipo",
  itens: "Pesos",
  equipamento: "Equipamento/local",
  responsavel: "Responsável",
  observacao: "Observação",
};

type Pendente = { corpo: Record<string, unknown>; avisos: Record<string, string>; mensagem: string };

// Pesagem manual (Parte 5). Tudo ou nada. D2: se um peso sai da faixa de GMD da espécie, a API
// responde 409 com os avisos; a tela mostra e o botão "Confirmar mesmo assim" reenvia o MESMO corpo
// com confirmarDiscrepancia. Mexer em qualquer campo descarta o pedido de confirmação.
export default function FormPesagem({ modo, animais, tipos, tipoPadrao, hoje, pesoMaxKg, voltar }: Props) {
  const router = useRouter();
  const [valores, setValores] = useState<ValoresPesagem>({ data: hoje, tipo: tipoPadrao, equipamento: "", responsavel: "", observacao: "" });
  const [pesos, setPesos] = useState<Record<string, string>>({});
  const [porAnimal, setPorAnimal] = useState<Record<string, string>>({});
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [gravadas, setGravadas] = useState<number | null>(null);
  const refAvisos = useRef<HTMLDivElement>(null);
  const envio = useEnvio();
  const { erroDe, ligar, enviando } = envio;

  const linhas: LinhaPesagem[] = animais.map((a) => ({ codigo: a.codigo, peso: Object.hasOwn(pesos, a.codigo) ? pesos[a.codigo] : "" }));
  const pesados = contarPesados(linhas);
  const unico = modo === "individual" ? animais[0] : null;

  function mudar(campo: keyof ValoresPesagem, valor: string) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    setPendente(null);
    envio.limpar(campo);
  }

  function mudarPeso(codigo: string, valor: string) {
    setPesos((m) => ({ ...m, [codigo]: valor }));
    setPendente(null);
    setPorAnimal((m) => {
      if (!Object.hasOwn(m, codigo)) return m;
      const novo = { ...m };
      delete novo[codigo];
      return novo;
    });
    envio.limpar("itens");
  }

  async function enviar(corpo: Record<string, unknown>) {
    envio.comecar();
    const r = await enviarJson("/api/pesagens", "POST", corpo);
    if (r.tipo === "ok") {
      if (unico) {
        router.push(hrefDepoisDaPesagem(unico.codigo));
        return;
      }
      setPendente(null);
      setPorAnimal({});
      setGravadas(typeof r.json.quantidade === "number" ? r.json.quantidade : contarPesados(linhas));
      envio.mostrar([], null);
      return;
    }
    if (r.tipo === "confirmar") {
      setPorAnimal({});
      setPendente({ corpo, avisos: r.avisos, mensagem: r.erro });
      envio.mostrar([], null);
      refAvisos.current?.focus();
      return;
    }
    setPendente(null);
    if (r.tipo === "campos") {
      setPorAnimal(errosDosAnimais(r.json));
      envio.mostrar(ordenarErros(r.campos, CAMPOS_FORM_PESAGEM), r.erro);
      return;
    }
    setPorAnimal({});
    envio.mostrar([], r.tipo === "erro" && r.erro ? r.erro : SEM_RESPOSTA);
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    await enviar(corpoDaPesagem(valores, linhas));
  }

  async function confirmar() {
    if (enviando || !pendente) return;
    await enviar({ ...pendente.corpo, confirmarDiscrepancia: true });
  }

  if (gravadas !== null) {
    return (
      <div className="resultado-transferencia">
        <p className="aviso aviso-sucesso" role="status">
          {textoPesagensGravadas(gravadas)} Data: {data(valores.data)}.
        </p>
        <div className="acoes-form">
          <Link href={voltar.href} className="botao botao-principal">
            {voltar.rotulo}
          </Link>
          <Link href="/pesagens" className="botao botao-secundario">
            Ver pesagens
          </Link>
        </div>
      </div>
    );
  }

  const erroItens = erroDe("itens");
  const dicaPeso = `Em kg, por exemplo 412,5${pesoMaxKg ? ` (até ${kg(pesoMaxKg)})` : ""}.`;
  const erroUnico = unico && Object.hasOwn(porAnimal, unico.codigo) ? porAnimal[unico.codigo] : null;
  const avisoUnico = unico && pendente && Object.hasOwn(pendente.avisos, unico.codigo) ? pendente.avisos[unico.codigo] : null;

  return (
    <form className="form-animal" noValidate onSubmit={salvar} aria-busy={enviando || undefined}>
      <ResumoErros refResumo={envio.refResumo} erros={envio.erros} erroGeral={envio.erroGeral} rotulos={ROTULOS} />

      <div ref={refAvisos} tabIndex={-1} className="avisos-pesagem" role={pendente ? "alert" : undefined} hidden={!pendente}>
        {pendente ? (
          <>
            <p className="resumo-erros-titulo">{pendente.mensagem}</p>
            <ul>
              {Object.entries(pendente.avisos).map(([codigo, msg]) => (
                <li key={codigo}>
                  <strong>{codigo}</strong>: {msg}
                </li>
              ))}
            </ul>
            <p className="campo-dica">Se o peso estiver certo, confirme. A pesagem fica marcada como “discrepância confirmada”.</p>
            <div className="acoes-form">
              <button type="button" className="botao botao-principal" onClick={confirmar} disabled={enviando}>
                {enviando ? "Salvando…" : "Confirmar mesmo assim"}
              </button>
              <button type="button" className="botao botao-secundario" onClick={() => setPendente(null)} disabled={enviando}>
                Corrigir o peso
              </button>
            </div>
          </>
        ) : null}
      </div>

      <fieldset className="grupo-form">
        <legend>Pesagem</legend>
        <div className="grade-form">
          <Campo campo="data" rotulo="Data da pesagem" obrigatorio erro={erroDe("data")} dica="Não pode ser no futuro nem antes da entrada. Uma por animal por dia.">
            <input {...ligar("data", true)} type="date" max={hoje} value={valores.data} onChange={(e) => mudar("data", e.target.value)} aria-required="true" />
          </Campo>
          <Campo campo="tipo" rotulo="Tipo" erro={erroDe("tipo")}>
            <select {...ligar("tipo")} value={valores.tipo} onChange={(e) => mudar("tipo", e.target.value)}>
              {tipos.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.rotulo}
                </option>
              ))}
            </select>
          </Campo>
          {unico ? (
            <div className="campo" data-erro={erroItens || erroUnico ? true : undefined}>
              <label htmlFor={idCampo("itens")}>
                Peso (kg)<span className="obrigatorio"> *</span>
              </label>
              <input
                id={idCampo("itens")}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="done"
                maxLength={12}
                className="campo-peso"
                value={linhas[0]?.peso ?? ""}
                onChange={(e) => mudarPeso(unico.codigo, e.target.value)}
                aria-required="true"
                aria-invalid={erroItens || erroUnico ? true : undefined}
                aria-describedby={[erroItens || erroUnico ? idErro("itens") : null, idDica("itens")].filter(Boolean).join(" ")}
              />
              <p id={idDica("itens")} className="campo-dica">
                {dicaPeso}{" "}
                {unico.pesoAtualKg !== null && unico.dataUltimaPesagem
                  ? `Última: ${kg(unico.pesoAtualKg)} em ${data(unico.dataUltimaPesagem)}.`
                  : "Primeira pesagem depois da entrada: sem GMD ainda."}
              </p>
              {erroUnico || erroItens ? (
                <p id={idErro("itens")} className="campo-erro">
                  {erroUnico ?? erroItens}
                </p>
              ) : null}
              {avisoUnico ? <p className="campo-aviso">{avisoUnico}</p> : null}
            </div>
          ) : null}
        </div>
      </fieldset>

      {unico ? null : (
        <fieldset className="grupo-form">
          <legend>
            Pesos ({pesados} de {animais.length})
          </legend>
          <div id={idCampo("itens")} tabIndex={-1} className="campo" data-erro={erroItens ? true : undefined}>
            <p className="campo-dica">{dicaPeso} Deixe vazio o animal que não foi pesado.</p>
            <TabelaPesagemLote
              animais={animais.map((a) => ({ ...a, categoriaRotulo: rotuloCategoria(a.categoria) }))}
              pesos={pesos}
              erros={porAnimal}
              avisos={pendente?.avisos ?? {}}
              aoMudar={mudarPeso}
            />
            {erroItens ? <p className="campo-erro">{erroItens}</p> : null}
          </div>
        </fieldset>
      )}

      <fieldset className="grupo-form">
        <legend>Detalhes (opcional)</legend>
        <div className="grade-form">
          <Campo campo="equipamento" rotulo="Equipamento/local" erro={erroDe("equipamento")}>
            <input
              {...ligar("equipamento")}
              type="text"
              autoComplete="off"
              maxLength={LIMITES_PESAGEM.equipamento}
              value={valores.equipamento}
              onChange={(e) => mudar("equipamento", e.target.value)}
              placeholder="Ex.: Balança do curral"
            />
          </Campo>
          <Campo campo="responsavel" rotulo="Responsável" erro={erroDe("responsavel")}>
            <input
              {...ligar("responsavel")}
              type="text"
              autoComplete="off"
              maxLength={LIMITES_PESAGEM.responsavel}
              value={valores.responsavel}
              onChange={(e) => mudar("responsavel", e.target.value)}
            />
          </Campo>
          <Campo campo="observacao" rotulo="Observação" erro={erroDe("observacao")}>
            <input
              {...ligar("observacao")}
              type="text"
              autoComplete="off"
              maxLength={LIMITES_PESAGEM.observacao}
              value={valores.observacao}
              onChange={(e) => mudar("observacao", e.target.value)}
            />
          </Campo>
        </div>
      </fieldset>

      <AcoesForm
        enviando={enviando}
        rotulo={unico ? "Registrar pesagem" : pesados === 1 ? "Registrar 1 pesagem" : `Registrar ${pesados} pesagens`}
        cancelar={
          <Link href={voltar.href} className="botao botao-secundario">
            Cancelar
          </Link>
        }
      />
    </form>
  );
}
