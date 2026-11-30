import { BLOCOS, CARDS, CARDS_DE_DINHEIRO, VER_MAIS_DOS_BLOCOS, cardsPrincipais, dicaDoCard, valoresDosCards } from "../lib/dashboard.ts";
import { buscarDashboard, buscarFiltros, buscarSessao } from "../lib/api.ts";
import { lerFiltros } from "../lib/filtros.ts";
import type { ParametrosUrl } from "../lib/filtros.ts";
import { data, numero } from "../lib/formato.ts";
import { descricaoDoPeso, notaDoPeso } from "../lib/peso.ts";
import { acoesRapidas, cardsDoTopo, manchete, saudacao } from "../lib/painel.ts";
import Bloco, { SemDados } from "../components/Bloco";
import Recolhivel from "../components/Recolhivel";
import CardIndicador from "../components/CardIndicador";
import Filtros from "../components/Filtros";
import Linha from "../components/graficos/Linha";
import LinhasFinanceiras from "../components/graficos/LinhasFinanceiras";
import ListaRebanho from "../components/listas/ListaRebanho";
import ListaEstoque from "../components/listas/ListaEstoque";
import ListaAtividades from "../components/listas/ListaAtividades";
import CardKpi from "../components/painel/CardKpi";
import Painel from "../components/painel/Painel";
import PainelAlertasDoDia from "../components/painel/PainelAlertasDoDia";
import AcoesRapidas from "../components/painel/AcoesRapidas";

const SEM_API = "Sem dados — a API não respondeu.";
const AVISO_FAZENDA_TODA = "Fazenda toda — não filtra por espécie/lote";

// Página de servidor: ler searchParams (assíncrono no Next 16) já a torna dinâmica,
// e as buscas na API são sem cache. O navegador nunca chama a API direto.
// Visual novo (plano 2026-11-30): saudação, manchete, 4 cards com o semáforo dentro (D1/D2),
// painéis lado a lado, alertas do dia, ações rápidas (D5) e, embaixo, os detalhes de antes.
export default async function VisaoGeral({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const [opcoes, sessao] = await Promise.all([buscarFiltros(), buscarSessao()]);
  // Sem a API não dá para conferir o lote: ele fica só para o select desligado mostrar
  // (a busca do dashboard nem acontece nesse caso).
  const filtros = lerFiltros(params, opcoes ? opcoes.lotes.map((l) => l.id) : null);
  const d = opcoes ? await buscarDashboard(filtros) : null;
  const valores = valoresDosCards(d);
  const [rebanho, peso, financeiro, estoque, , atividades] = BLOCOS;
  // Perfil Campo (B2): sem nenhum R$ (cards, painel de dinheiro e ações de cadastro).
  const semDinheiro = d?.semDinheiro === true;
  const visiveis = CARDS.filter((c) => !semDinheiro || !CARDS_DE_DINHEIRO.includes(c.chave));
  const principais = cardsPrincipais(semDinheiro);
  const outros = visiveis.filter((c) => !principais.includes(c.chave));
  const painelEstoque = (
    <Painel titulo="Estoque crítico" icone="estoque" nota={d?.cards.estoque.fazendaToda ? AVISO_FAZENDA_TODA : undefined} link={VER_MAIS_DOS_BLOCOS[estoque.titulo]}>
      {d ? <ListaEstoque itens={d.blocos.estoqueCritico} /> : <SemDados texto={SEM_API} />}
    </Painel>
  );

  return (
    <div className="dashboard visao-v2">
      <header className="cabecalho cabecalho-v2">
        <div className="cabecalho-v2-texto">
          <p className="cabecalho-sobre">Visão geral</p>
          <div className="cabecalho-titulo">
            <h1>{saudacao(new Date(), sessao?.usuario.nome ?? null)}</h1>
            <span className="selo">DADOS FICTÍCIOS</span>
          </div>
          {d?.fazenda ? (
            <p className="cabecalho-fazenda">
              {d.fazenda.nome} · {d.fazenda.municipio}/{d.fazenda.uf} · {numero(d.fazenda.areaHa)} ha
            </p>
          ) : null}
        </div>
        <Filtros opcoes={opcoes} atuais={filtros} />
        {d === null ? (
          <p className="aviso aviso-erro cabecalho-v2-aviso" role="alert">
            Não foi possível carregar os dados da demo. A API está ligada?
          </p>
        ) : null}
        {d?.semResultado ? (
          <p className="aviso cabecalho-v2-aviso" role="status">
            Nenhum animal com esses filtros.
          </p>
        ) : null}
        {d?.cards.despesas.fazendaToda ? (
          <p className="aviso-suave cabecalho-v2-aviso">Financeiro e estoque mostram a fazenda toda — não filtram por espécie/lote.</p>
        ) : null}
      </header>

      <section aria-labelledby="titulo-indicadores">
        <h2 id="titulo-indicadores" className="sr-only">
          Indicadores
        </h2>
        {d && !d.semResultado ? <p className="manchete">{manchete(d)}</p> : null}
        <div className="grade-kpi">
          {cardsDoTopo(d).map((card) => (
            <CardKpi key={card.chave} card={card} />
          ))}
        </div>
        {/* Dashboard simples: o resto dos números fica a um toque, sem encher a tela. */}
        <Recolhivel className="mais-numeros" resumo={`Ver mais números (${outros.length})`}>
          <div className="grade-cards">
            {outros.map((card) => (
              <CardIndicador key={card.chave} titulo={card.titulo} dica={dicaDoCard(card, filtros)} valor={valores[card.chave]} />
            ))}
          </div>
        </Recolhivel>
      </section>

      <section aria-labelledby="titulo-paineis" className="paineis-v2">
        <h2 id="titulo-paineis" className="sr-only">
          Painéis
        </h2>
        <div className="grade-painel-2">
          <Painel titulo="Composição do rebanho" icone="rebanho" descricao={rebanho.descricao} link={{ href: "/animais", rotulo: "Ver detalhes" }}>
            {d ? <ListaRebanho itens={d.blocos.rebanho} /> : <SemDados texto={SEM_API} />}
          </Painel>

          <Painel
            titulo="Evolução do peso médio"
            icone="peso"
            descricao={d?.blocos.peso.janela ? descricaoDoPeso(d.blocos.peso.janela.meses) : peso.descricao}
            nota={d ? notaDoPeso(d.blocos.peso.minimoPesagens) : undefined}
            link={VER_MAIS_DOS_BLOCOS[peso.titulo]}
          >
            {!d ? (
              <SemDados texto={SEM_API} />
            ) : d.blocos.peso.series.length ? (
              <Linha series={d.blocos.peso.series} janela={d.blocos.peso.janela} />
            ) : (
              <SemDados texto="Nenhuma pesagem suficiente com esses filtros." />
            )}
          </Painel>
        </div>

        <div className="grade-painel-2">
          {/* Campo: sem o painel de dinheiro; o Estoque crítico fica no lugar dele. */}
          {semDinheiro ? (
            painelEstoque
          ) : (
            <Painel
              titulo="Receitas x Despesas"
              icone="dinheiro"
              descricao={financeiro.descricao}
              nota={d?.blocos.financeiro.fazendaToda ? AVISO_FAZENDA_TODA : undefined}
              link={VER_MAIS_DOS_BLOCOS[financeiro.titulo]}
            >
              {d ? <LinhasFinanceiras barras={d.blocos.financeiro.barras} agrupamento={d.blocos.financeiro.agrupamento} /> : <SemDados texto={SEM_API} />}
            </Painel>
          )}
          <PainelAlertasDoDia alertas={d ? d.blocos.alertas : null} />
        </div>
      </section>

      <AcoesRapidas acoes={acoesRapidas(semDinheiro)} />

      <section aria-labelledby="titulo-blocos">
        <h2 id="titulo-blocos" className="titulo-paineis">
          Mais detalhes
        </h2>
        <p className="texto-suave dica-paineis">Toque em um assunto para abrir.</p>
        <div className="grade-blocos grade-blocos-simples">
          {semDinheiro ? null : (
            <Bloco recolhivel verMais={VER_MAIS_DOS_BLOCOS[estoque.titulo]} {...estoque} nota={d?.cards.estoque.fazendaToda ? AVISO_FAZENDA_TODA : undefined}>
              {d ? <ListaEstoque itens={d.blocos.estoqueCritico} /> : <SemDados texto={SEM_API} />}
            </Bloco>
          )}
          <Bloco recolhivel verMais={VER_MAIS_DOS_BLOCOS[atividades.titulo]} {...atividades}>
            {d ? <ListaAtividades itens={d.blocos.atividades} /> : <SemDados texto={SEM_API} />}
          </Bloco>
        </div>
      </section>

      <footer className="rodape-dados">
        {d?.dataReferencia
          ? `Dados fictícios gerados em ${data(d.dataReferencia)} · período de ${data(d.periodo.inicio)} a ${data(d.periodo.fim)}`
          : "Dados fictícios"}
      </footer>
    </div>
  );
}
