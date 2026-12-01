import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { ReactNode } from "react";
import { buscarFicha, buscarOpcoesAnimais, buscarSessao } from "../../../lib/api.ts";
import { ROTULO_ESPECIE, ROTULO_SEXO, ROTULO_STATUS, avisoSalvo, codigoValido, lerLoteDeOrigem, rotuloCategoria, textoGmd, textoIdade } from "../../../lib/animais.ts";
import type { ChaveAba } from "../../../lib/animais.ts";
import { abasDoPerfil, acoesDaFicha, lerAbaDoPerfil, textoDias } from "../../../lib/ficha.ts";
import { perfilDaSessao } from "../../../lib/listaAnimais.ts";
import { hrefLoteAba } from "../../../lib/listaLotes.ts";
import type { ParametrosUrl } from "../../../lib/filtros.ts";
import { data, hojeLocal, kg } from "../../../lib/formato.ts";
import { pesagensValidas } from "../../../lib/pesagens.ts";
import type { FichaAnimal, OpcoesAnimais } from "../../../lib/tipos.ts";
import AbasFicha from "../../../components/animais/AbasFicha";
import AvatarAnimal from "../../../components/animais/AvatarAnimal";
import EtiquetaStatus from "../../../components/animais/EtiquetaStatus";
import IconeFicha from "../../../components/animais/ficha/IconeFicha";
import type { NomeIconeFicha } from "../../../components/animais/ficha/IconeFicha";
import MenuAcoesFicha from "../../../components/animais/ficha/MenuAcoesFicha";
import AbaResumo from "../../../components/animais/ficha/AbaResumo";
import AbaPesagens from "../../../components/animais/ficha/AbaPesagens";
import AbaManejo from "../../../components/animais/ficha/AbaManejo";
import AbaAlimentacao from "../../../components/animais/ficha/AbaAlimentacao";
import AbaGenealogia from "../../../components/animais/ficha/AbaGenealogia";
import AbaMovimentacoes from "../../../components/animais/ficha/AbaMovimentacoes";
import AbaCustos from "../../../components/animais/ficha/AbaCustos";
import "./ficha.css";

type Props = { params: Promise<{ codigo: string }>; searchParams: Promise<ParametrosUrl> };

// Título e página pedem a mesma ficha: o fetch tem signal (sem memoização do Next), então cache().
const fichaDoCodigo = cache(buscarFicha);
const NAO_ENCONTRADA = "Página não encontrada — Fazenda Horizonte";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  if (!codigoValido(codigo)) return { title: NAO_ENCONTRADA };
  const resultado = await fichaDoCodigo(codigo);
  // API fora do ar (null): a página mostra o aviso com o código, então o título também.
  if (resultado && "naoEncontrado" in resultado) return { title: NAO_ENCONTRADA };
  return { title: `${codigo} — Animais — Fazenda Horizonte` };
}

// Ficha do animal (servidor), no visual da imagem aprovada: trilha, cabeçalho com o desenho
// do animal, "Ações" e "Editar", 4 cards, abas-pílula na URL (?aba=) e o conteúdo da aba.
// params e searchParams são Promises no Next 16. Código fora do formato ou desconhecido -> 404.
export default async function FichaDoAnimal({ params, searchParams }: Props) {
  const { codigo } = await params;
  if (!codigoValido(codigo)) notFound();
  const busca = await searchParams;
  const [resultado, opcoes, sessao] = await Promise.all([fichaDoCodigo(codigo), buscarOpcoesAnimais(), buscarSessao()]);
  if (resultado && "naoEncontrado" in resultado) notFound();
  // Veio do detalhe de um lote (?lote=3): o "Voltar" leva de volta a ele, não à lista de animais.
  const loteOrigem = lerLoteDeOrigem(busca.lote);
  const voltar = loteOrigem !== null ? { href: hrefLoteAba(loteOrigem, "animais"), rotulo: "Voltar para o lote" } : { href: "/animais", rotulo: "Voltar para a listagem" };

  if (resultado === null) {
    return (
      <div className="pagina fa-pagina">
        <Trilha />
        <p className="fa-voltar">
          <Link href={voltar.href} className="link-acao">
            ← {voltar.rotulo}
          </Link>
        </p>
        <h1>{codigo}</h1>
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      </div>
    );
  }

  const f = resultado.dados;
  const a = f.animal;
  const perfil = perfilDaSessao(sessao);
  const admin = perfil === "administrador";
  const abas = abasDoPerfil(perfil);
  const aba = lerAbaDoPerfil(busca.aba, perfil);
  const salvo = avisoSalvo(busca.salvo);
  const acoes = acoesDaFicha(a, perfil);
  const hoje = hojeLocal();
  const ultima = pesagensValidas(f.pesagens).at(-1) ?? null;
  const gmd = textoGmd(f.gmdUltimo);

  return (
    <div className="pagina fa-pagina">
      <Trilha />
      <p className="fa-voltar">
        <Link href={voltar.href} className="link-acao">
          ← {voltar.rotulo}
        </Link>
      </p>

      {salvo ? (
        <p className="aviso aviso-sucesso" role="status">
          {salvo}
        </p>
      ) : null}

      <header className="fa-topo">
        {/* Sem foto na demo: o desenho da espécie (pelagem pela raça), como na lista. */}
        <div className="fa-foto">
          <AvatarAnimal especie={a.especie} raca={a.raca} codigo={a.codigo} tamanho={104} />
        </div>
        <div className="fa-identidade">
          <div className="fa-titulo">
            <h1>{a.codigo}</h1>
            <EtiquetaStatus status={a.status} />
          </div>
          {a.nome ? <p className="fa-nome">{a.nome}</p> : null}
          <ul className="fa-atributos" aria-label="Dados rápidos">
            <Atributo icone="animal">
              {ROTULO_ESPECIE[a.especie]} ({ROTULO_SEXO[a.sexo]})
            </Atributo>
            <Atributo icone="raca">{a.raca ?? "Raça não informada"}</Atributo>
            <Atributo icone="lote">Lote: {a.loteNome ?? "sem lote"}</Atributo>
            <Atributo icone="brinco">Brinco: {a.brinco ?? "—"}</Atributo>
            <Atributo icone="idade">Idade: {textoIdade(a.idadeMeses)}</Atributo>
          </ul>
        </div>
        <div className="fa-acoes">
          {acoes.length ? <MenuAcoesFicha acoes={acoes} quem={a.codigo} /> : <span className="texto-suave fa-sem-acoes">Fora do rebanho: sem novas ações</span>}
          {admin ? (
            <Link href={`/animais/${encodeURIComponent(a.codigo)}/editar`} className="botao botao-principal so-admin fa-editar">
              <IconeFicha nome="lapis" tamanho={16} /> Editar
            </Link>
          ) : null}
        </div>
      </header>

      <section className="fa-cards" aria-label="Indicadores do animal">
        <Card icone="balanca" titulo="Peso atual" valor={f.pesoAtualKg !== null ? kg(f.pesoAtualKg) : null} sub={f.pesoAtualKg === null ? "Sem pesagem" : null} />
        <Card
          icone="tendencia"
          titulo="GMD"
          valor={f.gmdUltimo !== null ? gmd.texto : null}
          sinal={gmd.sinal}
          sub={f.gmdUltimo === null ? "Precisa de duas pesagens" : "Desde a pesagem anterior"}
        />
        <Card icone="calendario" titulo="Última pesagem" valor={ultima ? data(ultima.data) : null} sub={ultima ? textoDias(ultima.data, hoje) : "Nenhuma pesagem válida"} />
        <Card
          icone="etiqueta"
          titulo="Situação"
          valor={a.status === "ativo" ? rotuloCategoria(a.categoria) : ROTULO_STATUS[a.status]}
          sub={a.status === "ativo" ? "Categoria · no rebanho" : a.dataSaida ? `Saída em ${data(a.dataSaida)}` : rotuloCategoria(a.categoria)}
          tom="amarelo"
        />
      </section>

      <AbasFicha codigo={a.codigo} abas={abas} atual={aba} lote={loteOrigem} />

      <section className="fa-conteudo" aria-label={abas.find((x) => x.chave === aba)?.rotulo ?? "Resumo"}>
        <ConteudoDaAba aba={aba} f={f} opcoes={opcoes} admin={admin} hoje={hoje} lote={loteOrigem} />
      </section>
    </div>
  );
}

function Trilha() {
  return (
    <nav className="fa-trilha" aria-label="Você está em">
      <ol>
        <li>
          <Link href="/animais">Animais</Link>
        </li>
        <li aria-current="page">Detalhes do animal</li>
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

type PropsConteudo = { aba: ChaveAba; f: FichaAnimal; opcoes: OpcoesAnimais | null; admin: boolean; hoje: string; lote: number | null };

function ConteudoDaAba({ aba, f, opcoes, admin, hoje, lote }: PropsConteudo) {
  switch (aba) {
    case "resumo":
      return <AbaResumo f={f} admin={admin} hoje={hoje} lote={lote} />;
    case "pesagens":
      return <AbaPesagens f={f} />;
    case "manejo":
      return <AbaManejo f={f} />;
    case "alimentacao":
      return <AbaAlimentacao f={f} admin={admin} />;
    case "genealogia":
      return <AbaGenealogia f={f} admin={admin} />;
    case "movimentacoes":
      return <AbaMovimentacoes f={f} admin={admin} opcoes={opcoes} />;
    case "custos":
      // lerAbaDoPerfil já devolve Resumo ao Campo; a checagem aqui é a segunda trava.
      return admin ? <AbaCustos f={f} /> : <AbaResumo f={f} admin={admin} hoje={hoje} lote={lote} />;
  }
}
