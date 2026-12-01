import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { ReactNode } from "react";
import { buscarLocais, buscarLote, buscarSessao } from "../../../lib/api.ts";
import { ROTULO_ESPECIE, contagemAnimais, textoGmd } from "../../../lib/animais.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, hojeLocal, moeda } from "../../../lib/formato.ts";
import { ocupacao } from "../../../lib/locais.ts";
import { avisoLoteSalvo, hrefLote, idValido, lerMovidos, pesoMedioTexto, rotuloObjetivo } from "../../../lib/lotes.ts";
import { abasDoLote, acoesDaFichaLote, custoPorCabeca, diasDesde, lerAbaLote } from "../../../lib/listaLotes.ts";
import type { ChaveAbaLote } from "../../../lib/listaLotes.ts";
import { perfilDaSessao } from "../../../lib/listaAnimais.ts";
import type { DetalheLote, LocalDaLista } from "../../../lib/tipos.ts";
import Icone from "../../../components/Icone";
import IconeFicha from "../../../components/animais/ficha/IconeFicha";
import type { NomeIconeFicha } from "../../../components/animais/ficha/IconeFicha";
import MenuAcoesFicha from "../../../components/animais/ficha/MenuAcoesFicha";
import { EtiquetaCapacidade, EtiquetaLote } from "../../../components/lotes/EtiquetaLote";
import AbasLote from "../../../components/lotes/ficha/AbasLote";
import {
  AbaAlimentacaoLote,
  AbaAnimaisLote,
  AbaCustosLote,
  AbaHistoricoLote,
  AbaMovimentacoesLote,
  AbaPesagensLote,
  AbaResumoLote,
} from "../../../components/lotes/ficha/AbasConteudoLote";
import "../../animais/[codigo]/ficha.css";
import "../lotes.css";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<ParametrosUrl> };

// Título e página pedem o mesmo lote: o fetch tem signal (sem memoização do Next), então cache().
const loteDoId = cache(buscarLote);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idValido((await params).id);
  if (id === null) return { title: NAO_ENCONTRADA };
  const r = await loteDoId(id);
  if (r && "naoEncontrado" in r) return { title: NAO_ENCONTRADA };
  return { title: r ? `${r.dados.lote.nome} — Lotes — Fazenda Horizonte` : "Lote — Fazenda Horizonte" };
}

// Ficha do lote (servidor) no padrão da ficha do animal: trilha, cabeçalho com o ícone da
// espécie, "Ações ⌄" e "Editar", 4 cards, abas-pílula na URL (?aba=) e o conteúdo da aba.
// params e searchParams são Promises no Next 16. Id fora do formato ou desconhecido -> 404.
// O Campo não vê R$ (a API manda null): sem card de custo, sem aba Custos, sem Editar.
export default async function FichaDoLote({ params, searchParams }: Props) {
  const id = idValido((await params).id);
  if (id === null) notFound();
  const busca = await searchParams;
  const [r, locais, sessao] = await Promise.all([loteDoId(id), buscarLocais(), buscarSessao()]);
  if (r && "naoEncontrado" in r) notFound();

  if (r === null) {
    return (
      <div className="pagina fa-pagina">
        <Trilha />
        <p className="fa-voltar">
          <Link href="/lotes" className="link-acao">
            ← Voltar para a lista
          </Link>
        </p>
        <h1>Lote</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }

  const d = r.dados;
  const { lote, resumo } = d;
  const perfil = perfilDaSessao(sessao);
  const admin = perfil === "administrador";
  const abas = abasDoLote(perfil);
  const aba = lerAbaLote(busca.aba, perfil);
  const salvo = avisoLoteSalvo(busca.salvo, lerMovidos(busca.movidos));
  // D3: a capacidade só avisa. O número vem da lista de locais (contagem atual da API).
  const local = locais?.itens.find((l) => l.id === lote.localId) ?? null;
  const nomesLocais = Object.fromEntries((locais?.itens ?? []).map((l) => [l.id, l.nome]));
  const acoes = acoesDaFichaLote(lote, d.animais.map((a) => a.codigo), perfil);
  const gmd = textoGmd(resumo.gmdMedioKgDia ?? null);
  const temGmd = resumo.gmdMedioKgDia !== null && resumo.gmdMedioKgDia !== undefined;
  const porCabeca = custoPorCabeca(d.custoConsolidado.totalCentavos, resumo.animais);

  return (
    <div className="pagina fa-pagina lot-ficha">
      <Trilha />
      <p className="fa-voltar">
        <Link href="/lotes" className="link-acao">
          ← Voltar para a lista
        </Link>
      </p>

      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}
      {local?.acimaDaCapacidade ? (
        <p className="aviso aviso-suave" role="status">
          Acima da capacidade: {local.nome} está com {ocupacao(local.animais, local.capacidade)}. A capacidade só avisa; nada foi bloqueado.
        </p>
      ) : null}

      <header className="fa-topo">
        <div className="fa-foto lot-ficha-icone" aria-hidden="true">
          <Icone nome={lote.especie} tamanho={56} />
        </div>
        <div className="fa-identidade">
          <div className="fa-titulo">
            <h1>{lote.nome}</h1>
            <EtiquetaLote status={lote.status} />
            {local?.acimaDaCapacidade ? <EtiquetaCapacidade /> : null}
          </div>
          {lote.responsavel ? <p className="fa-nome">Responsável: {lote.responsavel}</p> : null}
          <ul className="fa-atributos" aria-label="Dados rápidos">
            <Atributo icone="animal">{ROTULO_ESPECIE[lote.especie]}</Atributo>
            <Atributo icone="etiqueta">Objetivo: {rotuloObjetivo(lote.objetivo)}</Atributo>
            <Atributo icone="local">{lote.localNome ?? "Sem local"}</Atributo>
            <Atributo icone="calendario">Formado em {data(lote.dataFormacao)}</Atributo>
          </ul>
        </div>
        <div className="fa-acoes">
          {acoes.length ? <MenuAcoesFicha acoes={acoes} quem={`lote ${lote.nome}`} /> : null}
          {admin ? (
            <Link href={`${hrefLote(lote.id)}/editar`} className="botao botao-principal so-admin fa-editar">
              <IconeFicha nome="lapis" tamanho={16} /> Editar
            </Link>
          ) : null}
        </div>
      </header>

      <section className="fa-cards" aria-label="Indicadores do lote">
        <Card icone="lote" titulo="Animais" valor={String(resumo.animais)} sub={lote.status === "ativo" ? "Ativos no lote" : "Lote encerrado"} />
        <Card
          icone="balanca"
          titulo="Peso médio"
          valor={resumo.pesoMedioKg !== null && resumo.animaisPesados > 0 ? pesoMedioTexto(resumo.pesoMedioKg, resumo.animaisPesados) : null}
          sub={resumo.animaisPesados > 0 ? `De ${contagemAnimais(resumo.animaisPesados).toLowerCase()} pesados` : "Sem pesagem"}
        />
        <Card
          icone="tendencia"
          titulo="GMD médio"
          valor={temGmd ? gmd.texto : null}
          sinal={temGmd ? gmd.sinal : null}
          sub={temGmd ? `De ${contagemAnimais(resumo.animaisComGmd ?? 0).toLowerCase()} com duas pesagens` : "Precisa de duas pesagens"}
        />
        {admin ? (
          <Card
            icone="etiqueta"
            titulo="Custo por cabeça"
            valor={porCabeca === null ? null : moeda(porCabeca)}
            sub={porCabeca === null ? "Sem animais ativos" : `Estimado: ${moeda(d.custoConsolidado.totalCentavos)} ÷ ${resumo.animais}`}
            tom="amarelo"
          />
        ) : (
          <Card
            icone="calendario"
            titulo="Última pesagem"
            valor={resumo.ultimaPesagem ? data(resumo.ultimaPesagem.data) : null}
            sub={resumo.ultimaPesagem ? `${diasDesde(resumo.ultimaPesagem.data, hojeLocal())} · ${contagemAnimais(resumo.ultimaPesagem.animais).toLowerCase()}` : "Sem pesagem"}
            tom="amarelo"
          />
        )}
      </section>

      <AbasLote id={lote.id} abas={abas} atual={aba} />

      <section className="fa-conteudo" aria-label={abas.find((x) => x.chave === aba)?.rotulo ?? "Resumo"}>
        <ConteudoDaAba aba={aba} d={d} admin={admin} local={local} nomesLocais={nomesLocais} />
      </section>
    </div>
  );
}

function Trilha() {
  return (
    <nav className="fa-trilha" aria-label="Você está em">
      <ol>
        <li>
          <Link href="/lotes">Lotes</Link>
        </li>
        <li aria-current="page">Detalhes do lote</li>
      </ol>
    </nav>
  );
}

function Atributo({ icone, children }: { icone: NomeIconeFicha; children: ReactNode }) {
  return (
    <li>
      <IconeFicha nome={icone} tamanho={18} />
      <span>{children}</span>
    </li>
  );
}

type PropsCard = { icone: NomeIconeFicha; titulo: string; valor: string | null; sub: string | null; sinal?: "positivo" | "negativo" | null; tom?: "verde" | "amarelo" };

function Card({ icone, titulo, valor, sub, sinal = null, tom = "verde" }: PropsCard) {
  return (
    <div className="fa-card">
      <span className={`fa-card-icone tom-${tom}`}>
        <IconeFicha nome={icone} tamanho={24} />
      </span>
      <span className="fa-card-textos">
        <span className="fa-card-titulo">{titulo}</span>
        <span className="fa-card-valor" data-sinal={sinal ?? undefined}>
          {valor ?? "—"}
        </span>
        {sub ? <span className="fa-card-sub">{sub}</span> : null}
      </span>
    </div>
  );
}

type PropsConteudo = { aba: ChaveAbaLote; d: DetalheLote; admin: boolean; local: LocalDaLista | null; nomesLocais: Readonly<Record<number, string>> };

function ConteudoDaAba({ aba, d, admin, local, nomesLocais }: PropsConteudo) {
  switch (aba) {
    case "resumo":
      return <AbaResumoLote d={d} admin={admin} local={local} />;
    case "animais":
      return <AbaAnimaisLote d={d} />;
    case "pesagens":
      return <AbaPesagensLote d={d} />;
    case "alimentacao":
      return <AbaAlimentacaoLote d={d} admin={admin} />;
    case "custos":
      // lerAbaLote já devolve Resumo ao Campo; a checagem aqui é a segunda trava.
      return admin ? <AbaCustosLote d={d} /> : <AbaResumoLote d={d} admin={admin} local={local} />;
    case "movimentacoes":
      return <AbaMovimentacoesLote d={d} />;
    case "historico":
      return <AbaHistoricoLote d={d} nomesLocais={nomesLocais} />;
  }
}
