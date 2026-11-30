import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { ReactNode } from "react";
import { buscarEntrada } from "../../../lib/api.ts";
import { ROTULO_ESPECIE, ROTULO_SEXO, ROTULO_STATUS, contagemAnimais, dataHora, hrefAba, rotuloCategoria } from "../../../lib/animais.ts";
import { avisoEntradaSalva, textoAnimaisCriados } from "../../../lib/entradas.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, kg, moeda } from "../../../lib/formato.ts";
import { hrefLote, idValido } from "../../../lib/lotes.ts";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

const entradaDoId = cache(buscarEntrada);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idValido((await params).id);
  if (id === null) return { title: NAO_ENCONTRADA };
  const r = await entradaDoId(id);
  if (r && "naoEncontrado" in r) return { title: NAO_ENCONTRADA };
  return { title: `Entrada ${id} — Fazenda Horizonte` };
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="dado">
      <dt>{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// Resumo de uma entrada (Parte 5): os animais criados (com link para a ficha) e a despesa
// lançada, se foi compra. Id fora do formato ou que a API não conhece -> notFound().
export default async function ResumoDaEntrada({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const busca = await searchParams;
  const r = await entradaDoId(id);
  if (r && "naoEncontrado" in r) notFound();

  if (r === null) {
    return (
      <div className="pagina pagina-ficha">
        <p>
          <Link href="/animais" className="link-acao">
            ← Voltar para os animais
          </Link>
        </p>
        <h1>Entrada {id}</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }

  const e = r.dados;
  const salvo = avisoEntradaSalva(busca.salvo);
  const codigos = e.animais.map((a) => a.codigo);

  return (
    <div className="pagina pagina-ficha">
      <p>
        <Link href="/animais" className="link-acao">
          ← Voltar para os animais
        </Link>
      </p>

      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo} {codigos.length ? textoAnimaisCriados(codigos) : ""}
        </p>
      ) : null}

      <header className="cabecalho-ficha cabecalho-lote">
        <div className="cabecalho-ficha-texto">
          <h1>
            {e.tipoRotulo} de {contagemAnimais(e.quantidade).toLowerCase()}
          </h1>
          <p className="ficha-sub">
            {ROTULO_ESPECIE[e.especie]} · {data(e.data)}
            {e.fornecedor ? ` · ${e.fornecedor}` : ""}
          </p>
        </div>
        <div className="acoes-cabecalho">
          <Link href="/animais/entrada" className="botao botao-principal so-admin">
            Nova entrada
          </Link>
        </div>
      </header>

      <div className="grade-ficha">
        <section className="bloco" aria-labelledby="t-dados">
          <h2 id="t-dados">Dados da entrada</h2>
          <dl className="lista-dados">
            <Dado rotulo="Tipo">{e.tipoRotulo}</Dado>
            <Dado rotulo="Data">{data(e.data)}</Dado>
            <Dado rotulo="Espécie">{ROTULO_ESPECIE[e.especie]}</Dado>
            <Dado rotulo="Lote">{e.loteId !== null ? <Link href={hrefLote(e.loteId)}>{e.loteNome ?? `Lote ${e.loteId}`}</Link> : "Sem lote"}</Dado>
            <Dado rotulo="Local">{e.localNome ?? "—"}</Dado>
            <Dado rotulo={e.tipo === "compra" ? "Fornecedor" : "Origem"}>{e.fornecedor ?? "—"}</Dado>
            <Dado rotulo="Documento">{e.documento ?? "—"}</Dado>
            <Dado rotulo="Responsável">{e.responsavel ?? "—"}</Dado>
            <Dado rotulo="Registrado">
              {dataHora(e.registradoEm)} por {e.usuario}
            </Dado>
          </dl>
          {e.observacoes ? (
            <div className="observacoes">
              <h3>Observações</h3>
              <p>{e.observacoes}</p>
            </div>
          ) : null}
        </section>

        <section className="bloco" aria-labelledby="t-financeiro">
          <h2 id="t-financeiro">Financeiro</h2>
          {e.lancamento ? (
            <>
              <dl className="lista-dados">
                <Dado rotulo="Despesa lançada">
                  <span className="valor-dado">−{moeda(e.lancamento.valorCentavos)}</span>
                </Dado>
                <Dado rotulo="Descrição">{e.lancamento.descricao}</Dado>
                <Dado rotulo="Categoria">{e.lancamento.categoria}</Dado>
                <Dado rotulo="Competência">{data(e.lancamento.dataCompetencia)}</Dado>
              </dl>
              <p className="bloco-nota">Uma única despesa para a compra toda; cada animal guarda a sua parte como custo de aquisição.</p>
            </>
          ) : (
            <p className="lista-vazia">Sem lançamento: nascimento e transferência não lançam despesa.</p>
          )}
        </section>
      </div>

      <section className="bloco" aria-labelledby="t-animais">
        <h2 id="t-animais">Animais criados ({e.animais.length})</h2>
        {e.animais.length === 0 ? (
          <p className="lista-vazia">Nenhum animal nesta entrada.</p>
        ) : (
          <ul className="lista-selecao">
            {e.animais.map((a) => (
              <li key={a.codigo} className="item-selecao">
                <div className="item-selecao-texto">
                  <span className="codigo-animal">{a.codigo}</span>
                  {a.nome ? <span className="cartao-nome"> {a.nome}</span> : null}
                  <span className="cartao-meta bloco-linha">
                    {rotuloCategoria(a.categoria)} · {ROTULO_SEXO[a.sexo]}
                    {a.brinco ? ` · Brinco ${a.brinco}` : ""}
                    {a.pesoEntradaKg !== null ? ` · ${kg(a.pesoEntradaKg)}` : " · sem peso de entrada"}
                    {a.custoAquisicaoCentavos !== null ? ` · custo ${moeda(a.custoAquisicaoCentavos)}` : ""}
                    {a.status !== "ativo" ? ` · ${ROTULO_STATUS[a.status]}` : ""}
                  </span>
                </div>
                <Link href={hrefAba(a.codigo, "resumo")} className="botao botao-secundario botao-pequeno" aria-label={`Ver ficha de ${a.codigo}`}>
                  Ficha
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
