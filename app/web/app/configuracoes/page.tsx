import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { connection } from "next/server";
import pacote from "../../package.json";
import { emProducao } from "../../lib/ambiente.ts";
import { buscarConfiguracoes, buscarOpcoesAnimais, buscarOpcoesEstoque, buscarOpcoesFinanceiro, buscarSessao } from "../../lib/api.ts";
import { abasConfigDoPerfil, contagemIntegracoes, hrefAbaConfig, lerAbaConfig } from "../../lib/configuracoes.ts";
import type { ChaveAbaConfig } from "../../lib/configuracoes.ts";
import type { ParametrosUrl } from "../../lib/filtros.ts";
import { numero } from "../../lib/formato.ts";
import { perfilDaSessao } from "../../lib/listaAnimais.ts";
import { rotuloVersao } from "../../lib/menu.ts";
import type { Configuracoes as DadosConfig, Perfil, Usuario } from "../../lib/tipos.ts";
import Icone from "../../components/Icone";
import { AbasConfig } from "../../components/configuracoes/Comum";
import type { TomCfg } from "../../components/configuracoes/Comum";
import { SecaoAlertas, SecaoCategorias, SecaoDemo, SecaoFazenda, SecaoHistorico, SecaoIntegracoes, SecaoUsuarios } from "../../components/configuracoes/Secoes";
import "./configuracoes.css";

export const metadata: Metadata = { title: "Configurações — Fazenda Horizonte" };

// Configurações (visual novo): 4 cards, abas-pílula na URL (?aba=) e painéis em cartão branco.
// Só leitura: nada aqui finge uma configuração ou integração que não existe; o que não existe
// aparece como etiqueta "Futuro". searchParams é Promise no Next 16 e já deixa a página dinâmica.
// O Campo não recebe o Histórico nem a regra de despesas em R$ (a API também não manda).
// FAZENDA_PRODUCAO é lido no pedido (connection), não no build: no servidor, a aba Sobre a demo esconde senhas e comando.
export default async function Configuracoes({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  await connection();
  const producao = emProducao();
  const params = await searchParams;
  const [c, sessao] = await Promise.all([buscarConfiguracoes(), buscarSessao()]);
  const perfil = perfilDaSessao(sessao);
  const eu = sessao?.usuario ?? null;
  const aba = lerAbaConfig(params.aba, perfil);

  return (
    <div className="dashboard visao cfg-pagina">
      <header className="visao-cabecalho">
        <div>
          <div className="cfg-titulo-linha">
            <h1>Configurações</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          <p className="visao-subtitulo">Dados da fazenda, usuários, perfis e integrações</p>
        </div>
      </header>

      {c === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <>
          <Cards c={c} />
          <AbasConfig abas={abasConfigDoPerfil(perfil)} atual={aba} />
          <section className="cfg-conteudo" aria-label={abasConfigDoPerfil(perfil).find((a) => a.chave === aba)?.rotulo ?? "Fazenda"}>
            <Conteudo aba={aba} c={c} perfil={perfil} eu={eu} producao={producao} />
          </section>
        </>
      )}
    </div>
  );
}

function Cards({ c }: { c: DadosConfig }) {
  const n = contagemIntegracoes(c.integracoes);
  return (
    <section className="grade-resumo" aria-label="Resumo">
      <Card href="/animais" icone={<Icone nome="rebanho" tamanho={24} />} tom="verde" titulo="Rebanho" valor={numero(c.numeros.animaisAtivos)} unidade="animais ativos" />
      <Card href="/locais" icone={<Icone nome="colinas" tamanho={24} />} tom="azul" titulo="Locais" valor={numero(c.numeros.locais)} unidade="em uso" />
      <Card href={hrefAbaConfig("usuarios")} icone={<Icone nome="olho" tamanho={24} />} tom="amarelo" titulo="Usuários" valor={numero(c.numeros.usuarios)} unidade={`com login · ${c.perfis.length} perfis`} />
      <Card href={hrefAbaConfig("integracoes")} icone={<Icone nome="configuracoes" tamanho={24} />} tom="laranja" titulo="Integrações" valor={numero(n.ligadas)} unidade={`ligadas de ${c.integracoes.length}`} />
    </section>
  );
}

function Card({ href, icone, tom, titulo, valor, unidade }: { href: string; icone: ReactNode; tom: TomCfg; titulo: string; valor: string; unidade: string }) {
  return (
    <Link href={href} className="vg-card cfg-card" scroll={false}>
      <span className={`vg-card-icone tom-${tom}`}>{icone}</span>
      <span className="vg-card-textos">
        <span className="vg-card-titulo">{titulo}</span>
        <span className="vg-card-valor">
          {valor} <span className="vg-card-unidade">{unidade}</span>
        </span>
      </span>
    </Link>
  );
}

async function Conteudo({ aba, c, perfil, eu, producao }: { aba: ChaveAbaConfig; c: DadosConfig; perfil: Perfil; eu: Usuario | null; producao: boolean }) {
  const admin = perfil === "administrador";
  switch (aba) {
    case "fazenda":
      return <SecaoFazenda c={c} admin={admin} />;
    case "usuarios":
      return <SecaoUsuarios c={c} eu={eu} />;
    case "categorias": {
      // Só esta aba pede as listas de categorias. O Campo não recebe as do financeiro.
      const [animais, estoque, financeiro] = await Promise.all([buscarOpcoesAnimais(), buscarOpcoesEstoque(), admin ? buscarOpcoesFinanceiro() : Promise.resolve(null)]);
      return <SecaoCategorias d={{ animais, estoque, financeiro }} admin={admin} />;
    }
    case "integracoes":
      return <SecaoIntegracoes c={c} />;
    case "alertas":
      return <SecaoAlertas c={c} perfil={perfil} />;
    case "historico":
      // lerAbaConfig já devolve Fazenda ao Campo; a checagem aqui é a segunda trava.
      return admin && c.historico ? <SecaoHistorico c={c} /> : <SecaoFazenda c={c} admin={admin} />;
    case "demo":
      return <SecaoDemo c={c} versao={rotuloVersao(pacote.version)} producao={producao} />;
  }
}
