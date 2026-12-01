"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import Icone from "../Icone";
import AvatarAnimal from "./AvatarAnimal";
import EtiquetaStatus from "./EtiquetaStatus";
import MenuAcoesAnimal from "./MenuAcoesAnimal";
import { baixarArquivo } from "./baixarArquivo.ts";
import { ROTULO_ESPECIE, ROTULO_SEXO, rotuloCategoria, textoGmd } from "../../lib/animais.ts";
import type { FiltrosAnimais, OrdemAnimais } from "../../lib/animais.ts";
import { data, hojeLocal, kg } from "../../lib/formato.ts";
import {
  acoesDaSelecao,
  acoesDoAnimal,
  alternarSelecao,
  ariaSort,
  csvAnimais,
  estadoPagina,
  hrefOrdenar,
  marcarPagina,
  nomeArquivoCsv,
  textoSelecionados,
  tomCategoria,
} from "../../lib/listaAnimais.ts";
import type { Perfil } from "../../lib/listaAnimais.ts";
import type { AnimalDaLista } from "../../lib/tipos.ts";

type Props = {
  /** Animais da página aberta (20 por página). */
  itens: AnimalDaLista[];
  /** Filtros da URL: a ordenação pelo cabeçalho parte deles. */
  filtros: FiltrosAnimais;
  perfil: Perfil;
  /** Rodapé do cartão: "Mostrando 1 a 20 de N animais" e a paginação. */
  rodape: ReactNode;
};

const ficha = (codigo: string) => `/animais/${encodeURIComponent(codigo)}`;
const quemE = (a: AnimalDaLista) => (a.nome ? `${a.codigo} (${a.nome})` : a.codigo);

function Peso({ a }: { a: AnimalDaLista }) {
  if (a.pesoAtualKg === null) return <span className="texto-suave">Sem pesagem</span>;
  return <span className="valor-dado">{kg(a.pesoAtualKg)}</span>;
}

/** GMD (D6): verde com "+" quando ganha, âmbar com "−" quando perde. Na tabela sem o "kg/dia" (está no título). */
function Gmd({ a, curto }: { a: AnimalDaLista; curto: boolean }) {
  const g = textoGmd(a.gmdKgDia);
  return (
    <span className="valor-dado gmd" data-sinal={g.sinal ?? undefined}>
      {curto ? g.texto.replace(" kg/dia", "") : g.texto}
    </span>
  );
}

function UltimaPesagem({ a }: { a: AnimalDaLista }) {
  if (!a.dataUltimaPesagem) return <span className="texto-suave">—</span>;
  return (
    <span className="ultima-pesagem">
      <Icone nome="calendario" tamanho={16} />
      <span className="valor-dado">{data(a.dataUltimaPesagem)}</span>
    </span>
  );
}

function Categoria({ a }: { a: AnimalDaLista }) {
  return <span className={`etiqueta etiqueta-cat cat-${tomCategoria(a.categoria)}`}>{rotuloCategoria(a.categoria)}</span>;
}

function Subtitulo({ a }: { a: AnimalDaLista }) {
  return (
    <span className="texto-suave texto-pequeno animal-sub">
      Brinco: {a.brinco ?? "—"}
      {a.nome ? ` · ${a.nome}` : ""}
    </span>
  );
}

/** Título de coluna que ordena (link para a mesma lista com outra ordem). */
function TituloOrdena({ filtros, ordem, children }: { filtros: FiltrosAnimais; ordem: OrdemAnimais; children: ReactNode }) {
  const s = ariaSort(filtros, ordem);
  return (
    <th scope="col" aria-sort={s}>
      <Link href={hrefOrdenar(filtros, ordem)} scroll={false} className="titulo-ordena" title="Ordenar por esta coluna">
        {children}
        <span aria-hidden="true" className="titulo-ordena-seta">
          {s === "ascending" ? "▲" : s === "descending" ? "▼" : "↕"}
        </span>
      </Link>
    </th>
  );
}

// A lista em dois formatos: tabela no conteúdo largo e cartões no estreito (o CSS mostra um só).
// A seleção vale para as duas e continua ao trocar de página. Nome, brinco e raça vêm do
// usuário: sempre como texto.
export default function TabelaAnimais({ itens, filtros, perfil, rodape }: Props) {
  const [sel, setSel] = useState<AnimalDaLista[]>([]);
  const admin = perfil === "administrador";
  const marcado = (a: AnimalDaLista) => sel.some((s) => s.codigo === a.codigo);
  const estado = estadoPagina(sel, itens);
  const acoes = acoesDaSelecao(sel, perfil);
  const alternar = (a: AnimalDaLista) => setSel((s) => alternarSelecao(s, a));
  const caixaPagina = (
    <input
      type="checkbox"
      className="caixa"
      aria-label="Marcar todos os animais desta página"
      checked={estado === "todos"}
      ref={(el) => {
        if (el) el.indeterminate = estado === "alguns";
      }}
      onChange={() => setSel((s) => marcarPagina(s, itens))}
    />
  );
  const caixaAnimal = (a: AnimalDaLista) => (
    <input type="checkbox" className="caixa" aria-label={`Selecionar ${quemE(a)}`} checked={marcado(a)} onChange={() => alternar(a)} />
  );
  const editar = (a: AnimalDaLista, comTexto: boolean) =>
    admin ? (
      <Link href={`${ficha(a.codigo)}/editar`} className={comTexto ? "botao botao-secundario botao-pequeno so-admin" : "botao-linha so-admin"} aria-label={`Editar ${quemE(a)}`} title="Editar">
        <Icone nome="lapis" tamanho={18} />
        {comTexto ? <span>Editar</span> : null}
      </Link>
    ) : null;

  return (
    <div className="lista-animais animais-v3-lista">
      <div className="selecao-topo" aria-live="polite">
        {sel.length ? (
          <div className="barra-selecao" role="group" aria-label="Ações dos animais selecionados">
            <strong className="barra-selecao-n">{textoSelecionados(sel.length)}</strong>
            {acoes.foraDasAcoes > 0 && acoes.transferir ? (
              <span className="texto-suave texto-pequeno">
                {acoes.foraDasAcoes} não {acoes.foraDasAcoes === 1 ? "ativo fica" : "ativos ficam"} fora de Transferir{acoes.vender ? " e Vender" : ""}
              </span>
            ) : null}
            <div className="barra-selecao-acoes">
              {acoes.transferir ? (
                <Link href={acoes.transferir} className="botao botao-secundario botao-pequeno">
                  Transferir
                </Link>
              ) : null}
              {acoes.vender ? (
                <Link href={acoes.vender} className="botao botao-secundario botao-pequeno so-admin">
                  Vender
                </Link>
              ) : null}
              <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => baixarArquivo(csvAnimais(sel), nomeArquivoCsv(hojeLocal(), true))}>
                <Icone nome="download" tamanho={16} />
                Exportar selecionados
              </button>
              <button type="button" className="botao botao-pequeno botao-texto" onClick={() => setSel([])}>
                Limpar seleção
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="cartao-tabela">
        <table className="tabela-animais tabela-animais-v3">
          <caption className="sr-only">Animais encontrados</caption>
          <thead>
            <tr>
              <th scope="col" className="col-caixa">
                {caixaPagina}
              </th>
              <TituloOrdena filtros={filtros} ordem="codigo">
                Animal
              </TituloOrdena>
              <th scope="col">Espécie</th>
              <th scope="col">Raça</th>
              <th scope="col">Categoria</th>
              <th scope="col">Lote</th>
              <TituloOrdena filtros={filtros} ordem="peso">
                Peso atual
              </TituloOrdena>
              <th scope="col">GMD (kg/dia)</th>
              <th scope="col">Status</th>
              <th scope="col">Última pesagem</th>
              <th scope="col">Ações</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((a) => (
              <tr key={a.codigo} data-marcado={marcado(a) || undefined}>
                <td className="col-caixa">{caixaAnimal(a)}</td>
                <th scope="row">
                  <span className="animal-celula">
                    <AvatarAnimal especie={a.especie} raca={a.raca} codigo={a.codigo} tamanho={36} />
                    <span className="animal-textos">
                      <Link href={ficha(a.codigo)} className="codigo-animal">
                        {a.codigo}
                      </Link>
                      <Subtitulo a={a} />
                    </span>
                  </span>
                </th>
                <td>{ROTULO_ESPECIE[a.especie]}</td>
                <td>{a.raca ?? "—"}</td>
                <td>
                  <Categoria a={a} />
                </td>
                <td title={a.localNome ?? undefined}>{a.loteNome ?? "Sem lote"}</td>
                <td>
                  <Peso a={a} />
                </td>
                <td>
                  <Gmd a={a} curto />
                </td>
                <td>
                  <EtiquetaStatus status={a.status} />
                </td>
                <td>
                  <UltimaPesagem a={a} />
                </td>
                <td>
                  <div className="acoes-linha">
                    <Link href={ficha(a.codigo)} className="botao-linha" aria-label={`Ver ficha de ${quemE(a)}`} title="Ver ficha">
                      <Icone nome="olho" tamanho={18} />
                    </Link>
                    {editar(a, false)}
                    <MenuAcoesAnimal acoes={acoesDoAnimal(a, perfil)} quem={quemE(a)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="cartoes-topo">
          <label className="marcar-pagina">
            {caixaPagina}
            <span>Marcar todos da página</span>
          </label>
        </div>
        <ul className="cartoes-animais">
          {itens.map((a) => (
            <li key={a.codigo} className="cartao-animal" data-marcado={marcado(a) || undefined}>
              <div className="cartao-topo">
                {caixaAnimal(a)}
                <AvatarAnimal especie={a.especie} raca={a.raca} codigo={a.codigo} tamanho={44} />
                <span className="animal-textos">
                  <Link href={ficha(a.codigo)} className="codigo-animal">
                    {a.codigo}
                  </Link>
                  <Subtitulo a={a} />
                </span>
                <MenuAcoesAnimal acoes={acoesDoAnimal(a, perfil)} quem={quemE(a)} />
              </div>
              <div className="cartao-etiquetas">
                <Categoria a={a} />
                <EtiquetaStatus status={a.status} />
              </div>
              <p className="cartao-meta">
                {ROTULO_ESPECIE[a.especie]}
                {a.raca ? ` · ${a.raca}` : ""} · {ROTULO_SEXO[a.sexo]}
              </p>
              <p className="cartao-meta">
                {a.loteNome ?? "Sem lote"}
                {a.localNome ? ` · ${a.localNome}` : ""}
              </p>
              <dl className="cartao-numeros">
                <div>
                  <dt>Peso atual</dt>
                  <dd>
                    <Peso a={a} />
                  </dd>
                </div>
                <div>
                  <dt>GMD</dt>
                  <dd>
                    <Gmd a={a} curto={false} />
                  </dd>
                </div>
                <div>
                  <dt>Última pesagem</dt>
                  <dd>
                    <UltimaPesagem a={a} />
                  </dd>
                </div>
              </dl>
              <div className="acoes-linha">
                <Link href={ficha(a.codigo)} className="botao botao-secundario botao-pequeno" aria-label={`Ver ficha de ${quemE(a)}`}>
                  <Icone nome="olho" tamanho={18} />
                  <span>Ver ficha</span>
                </Link>
                {editar(a, true)}
              </div>
            </li>
          ))}
        </ul>
        {rodape}
      </div>
    </div>
  );
}
