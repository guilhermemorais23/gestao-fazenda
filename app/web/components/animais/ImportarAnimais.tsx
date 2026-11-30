"use client";

import { useState } from "react";
import type { ChangeEvent } from "react";
import Link from "next/link";
import Icone from "../Icone";
import { baixarArquivo } from "./baixarArquivo.ts";
import { enviarJson } from "../../lib/envio.ts";
import { COLUNAS_IMPORTACAO, LIMITE_BYTES, conferirCsv, lerCsv, mensagemDaApi, modeloCsv } from "../../lib/importacao.ts";
import type { Conferencia, ContextoImportacao } from "../../lib/importacao.ts";
import type { OpcoesAnimais } from "../../lib/tipos.ts";

type Resultado = { tipo: "criado"; codigo: string } | { tipo: "erro"; mensagem: string };

// Passos: escolher o arquivo -> prévia com a conferência de cada linha -> confirmar ->
// resultado por linha (criado com o código, ou o erro que a API devolveu).
export default function ImportarAnimais({ opcoes, hoje }: { opcoes: OpcoesAnimais; hoje: string }) {
  const [arquivo, setArquivo] = useState<string | null>(null);
  const [conf, setConf] = useState<Conferencia | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [resultados, setResultados] = useState<Record<number, Resultado>>({});

  const ctx: ContextoImportacao = {
    hoje,
    especies: opcoes.especies.map((e) => e.valor),
    categoriasPorEspecie: opcoes.categoriasPorEspecie,
    lotes: opcoes.lotes,
    locais: opcoes.locais,
    limites: opcoes.limites,
  };
  const localExemplo = opcoes.locais.find((l) => l.tipo !== "deposito")?.nome ?? "Pasto 1";
  const validas = conf ? conf.linhas.filter((l) => l.corpo) : [];
  const terminou = Object.keys(resultados).length > 0 && !enviando;
  const criados = Object.values(resultados).filter((r) => r.tipo === "criado").length;

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setResultados({});
    if (!f) {
      setArquivo(null);
      setConf(null);
      return;
    }
    setArquivo(f.name);
    if (f.size > LIMITE_BYTES) {
      setConf({ erroArquivo: `Arquivo grande demais (máximo ${LIMITE_BYTES / 1024} KB).`, avisos: [], linhas: [] });
      return;
    }
    setConf(conferirCsv(lerCsv(await f.text()), ctx));
  }

  async function confirmar() {
    if (enviando || !validas.length) return;
    setEnviando(true);
    // Uma linha por vez, na ordem do arquivo: os códigos saem em sequência e um erro não para as outras.
    for (const l of validas) {
      const r = await enviarJson("/api/animais", "POST", l.corpo);
      const res: Resultado =
        r.tipo === "ok" && typeof r.json.codigo === "string"
          ? { tipo: "criado", codigo: r.json.codigo }
          : { tipo: "erro", mensagem: r.tipo === "campos" ? mensagemDaApi(r.erro, r.campos) : r.tipo === "erro" ? mensagemDaApi(r.erro) : mensagemDaApi(null) };
      setResultados((atual) => ({ ...atual, [l.numero]: res }));
    }
    setEnviando(false);
  }

  return (
    <div className="importar">
      <section className="vg-painel importar-passo" aria-labelledby="passo-1">
        <h2 id="passo-1">1. Escolha o arquivo</h2>
        <p className="texto-suave">
          CSV com “;” ou “,” e a 1ª linha com o nome das colunas. Até 200 animais por vez. Obrigatórias:{" "}
          {COLUNAS_IMPORTACAO.filter((c) => c.obrigatoria)
            .map((c) => c.chave)
            .join(", ")}
          .
        </p>
        <div className="importar-acoes">
          <button type="button" className="botao botao-secundario" onClick={() => baixarArquivo(modeloCsv(localExemplo), "modelo-importar-animais.csv")}>
            <Icone nome="download" tamanho={18} />
            Baixar modelo
          </button>
          <label className="botao botao-principal importar-arquivo">
            <Icone nome="upload" tamanho={18} />
            {arquivo ? "Trocar arquivo" : "Escolher CSV"}
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={escolher} disabled={enviando} />
          </label>
          {arquivo ? <span className="texto-suave">{arquivo}</span> : null}
        </div>
        <details className="importar-colunas">
          <summary>O que vai em cada coluna</summary>
          <ul>
            {COLUNAS_IMPORTACAO.map((c) => (
              <li key={c.chave}>
                <code>{c.chave}</code>
                {c.obrigatoria ? " (obrigatória)" : ""}
                {c.dica ? `: ${c.dica}` : ""}
              </li>
            ))}
          </ul>
        </details>
      </section>

      {conf?.erroArquivo ? (
        <p className="aviso aviso-erro" role="alert">
          {conf.erroArquivo}
        </p>
      ) : null}

      {conf && !conf.erroArquivo ? (
        <section className="vg-painel importar-passo" aria-labelledby="passo-2">
          <h2 id="passo-2">2. Confira e confirme</h2>
          {conf.avisos.map((a) => (
            <p key={a} className="aviso aviso-suave" role="status">
              {a}
            </p>
          ))}
          <p aria-live="polite">
            <strong>{validas.length}</strong> de {conf.linhas.length} {conf.linhas.length === 1 ? "linha pronta" : "linhas prontas"} para cadastrar
            {conf.linhas.length - validas.length ? ` · ${conf.linhas.length - validas.length} com erro (não serão enviadas)` : ""}.
          </p>
          <div className="tabela-rolavel">
            <table className="tabela-dados tabela-importar">
              <caption className="sr-only">Prévia da importação</caption>
              <thead>
                <tr>
                  <th scope="col">Linha</th>
                  <th scope="col">Espécie</th>
                  <th scope="col">Sexo</th>
                  <th scope="col">Categoria</th>
                  <th scope="col">Brinco</th>
                  <th scope="col">Nome</th>
                  <th scope="col">Local</th>
                  <th scope="col">Lote</th>
                  <th scope="col" className="col-esq">
                    Conferência
                  </th>
                </tr>
              </thead>
              <tbody>
                {conf.linhas.map((l) => {
                  const r = resultados[l.numero];
                  return (
                    <tr key={l.numero} data-estado={r?.tipo ?? (l.corpo ? "ok" : "erro")}>
                      <td>{l.numero}</td>
                      <td>{l.resumo.especie || "—"}</td>
                      <td>{l.resumo.sexo || "—"}</td>
                      <td>{l.resumo.categoria || "—"}</td>
                      <td>{l.resumo.brinco || "—"}</td>
                      <td>{l.resumo.nome || "—"}</td>
                      <td>{l.resumo.local || "—"}</td>
                      <td>{l.resumo.lote || "Sem lote"}</td>
                      <td className="col-texto importar-conf">
                        {r?.tipo === "criado" ? (
                          <span className="etiqueta status-verde">
                            Criado:{" "}
                            <Link href={`/animais/${encodeURIComponent(r.codigo)}`} className="codigo-animal">
                              {r.codigo}
                            </Link>
                          </span>
                        ) : r?.tipo === "erro" ? (
                          <span className="importar-erro">Erro da API: {r.mensagem}</span>
                        ) : l.corpo ? (
                          <span className="etiqueta status-verde">Pronta</span>
                        ) : (
                          <ul className="importar-erros">
                            {l.erros.map((e) => (
                              <li key={e}>{e}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="importar-acoes">
            {terminou ? (
              <>
                <p className="aviso aviso-sucesso" role="status">
                  {criados} {criados === 1 ? "animal cadastrado" : "animais cadastrados"}
                  {validas.length - criados ? `; ${validas.length - criados} recusado(s) pela API (veja a coluna Conferência)` : ""}.
                </p>
                <Link href="/animais" className="botao botao-principal">
                  Ver a lista de animais
                </Link>
              </>
            ) : (
              <button type="button" className="botao botao-principal" disabled={enviando || validas.length === 0} onClick={confirmar}>
                {enviando ? "Cadastrando…" : `Cadastrar ${validas.length} ${validas.length === 1 ? "animal" : "animais"}`}
              </button>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
