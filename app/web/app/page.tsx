import { BLOCOS, CARDS, CARDS_DE_DINHEIRO, VER_MAIS_DOS_BLOCOS, cardsPrincipais, dicaDoCard, valoresDosCards } from "../lib/dashboard.ts";
import { buscarDashboard, buscarFiltros } from "../lib/api.ts";
import { lerFiltros } from "../lib/filtros.ts";
import type { ParametrosUrl } from "../lib/filtros.ts";
import { data, numero } from "../lib/formato.ts";
import { descricaoDoPeso, notaDoPeso } from "../lib/peso.ts";
import Bloco, { SemDados } from "../components/Bloco";
import Recolhivel from "../components/Recolhivel";
import CardIndicador from "../components/CardIndicador";
import Filtros from "../components/Filtros";
import Linha from "../components/graficos/Linha";
import LinhasFinanceiras from "../components/graficos/LinhasFinanceiras";
import SemaforoDoDia from "../components/painel/SemaforoDoDia";
import ListaRebanho from "../components/listas/ListaRebanho";
import { manchete, oQueFazer, semaforo } from "../lib/painel.ts";
import ListaEstoque from "../components/listas/ListaEstoque";
import ListaAlertas from "../components/listas/ListaAlertas";
import ListaAtividades from "../components/listas/ListaAtividades";

const SEM_API = "Sem dados — a API não respondeu.";
const AVISO_FAZENDA_TODA = "Fazenda toda — não filtra por espécie/lote";

// Página de servidor: ler searchParams (assíncrono no Next 16) já a torna dinâmica,
// e as buscas na API são sem cache. O navegador nunca chama a API direto.
export default async function VisaoGeral({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const opcoes = await buscarFiltros();
  // Sem a API não dá para conferir o lote: ele fica só para o select desligado mostrar
  // (a busca do dashboard nem acontece nesse caso).
  const filtros = lerFiltros(params, opcoes ? opcoes.lotes.map((l) => l.id) : null);
  const d = opcoes ? await buscarDashboard(filtros) : null;
  const valores = valoresDosCards(d);
  const [rebanho, peso, financeiro, estoque, alertas, atividades] = BLOCOS;
  // Perfil Campo (B2): sem cards, semáforo nem painel de dinheiro.
  const semDinheiro = d?.semDinheiro === true;
  const visiveis = CARDS.filter((c) => !semDinheiro || !CARDS_DE_DINHEIRO.includes(c.chave));
  const principais = cardsPrincipais(semDinheiro);

  return (
    <div className="dashboard">
      <header className="cabecalho">
        <div className="cabecalho-titulo">
          <h1>Visão geral</h1>
          <span className="selo">DADOS FICTÍCIOS</span>
        </div>
        {d?.fazenda ? (
          <p className="cabecalho-fazenda">
            {d.fazenda.nome} · {d.fazenda.municipio}/{d.fazenda.uf} · {numero(d.fazenda.areaHa)} ha
          </p>
        ) : null}
        <Filtros opcoes={opcoes} atuais={filtros} />
        {d === null ? (
          <p className="aviso aviso-erro" role="alert">
            Não foi possível carregar os dados da demo. A API está ligada?
          </p>
        ) : null}
        {d?.semResultado ? (
          <p className="aviso" role="status">
            Nenhum animal com esses filtros.
          </p>
        ) : null}
        {d?.cards.despesas.fazendaToda ? (
          <p className="aviso-suave">Financeiro e estoque mostram a fazenda toda — não filtram por espécie/lote.</p>
        ) : null}
      </header>

      {/* Acerto da demo: proposta 1 (semáforo) em cima e proposta 2 (manchete + números) embaixo. */}
      {d && !d.semResultado ? <SemaforoDoDia luzes={semaforo(d)} tarefas={oQueFazer(d.blocos.alertas)} /> : null}

      <section aria-labelledby="titulo-indicadores">
        <h2 id="titulo-indicadores" className="sr-only">
          Indicadores
        </h2>
        {d && !d.semResultado ? <p className="manchete">{manchete(d)}</p> : null}
        <div className="grade-cards">
          {visiveis.filter((c) => principais.includes(c.chave)).map((card) => (
            <CardIndicador key={card.chave} titulo={card.titulo} dica={dicaDoCard(card, filtros)} valor={valores[card.chave]} />
          ))}
        </div>
        {/* Dashboard simples: o resto dos números fica a um toque, sem encher a tela. */}
        <Recolhivel className="mais-numeros" resumo={`Ver mais números (${visiveis.length - principais.length})`}>
          <div className="grade-cards">
            {visiveis.filter((c) => !principais.includes(c.chave)).map((card) => (
              <CardIndicador key={card.chave} titulo={card.titulo} dica={dicaDoCard(card, filtros)} valor={valores[card.chave]} />
            ))}
          </div>
        </Recolhivel>
      </section>

      <section aria-labelledby="titulo-blocos">
        <h2 id="titulo-blocos" className="titulo-paineis">
          Detalhes
        </h2>
        <p className="texto-suave dica-paineis">Toque em um assunto para abrir.</p>
        <div className="grade-blocos grade-blocos-simples">
          <Bloco recolhivel verMais={VER_MAIS_DOS_BLOCOS[rebanho.titulo]} {...rebanho}>
            {d ? (
              <ListaRebanho itens={d.blocos.rebanho} />
            ) : (
              <SemDados texto={SEM_API} />
            )}
          </Bloco>

          <Bloco
            recolhivel
            verMais={VER_MAIS_DOS_BLOCOS[peso.titulo]}
            {...peso}
            descricao={d?.blocos.peso.janela ? descricaoDoPeso(d.blocos.peso.janela.meses) : peso.descricao}
            nota={d ? notaDoPeso(d.blocos.peso.minimoPesagens) : undefined}
          >
            {!d ? (
              <SemDados texto={SEM_API} />
            ) : d.blocos.peso.series.length ? (
              <Linha series={d.blocos.peso.series} janela={d.blocos.peso.janela} />
            ) : (
              <SemDados texto="Nenhuma pesagem suficiente com esses filtros." />
            )}
          </Bloco>

{semDinheiro ? null : (
          <Bloco recolhivel verMais={VER_MAIS_DOS_BLOCOS[financeiro.titulo]} {...financeiro} nota={d?.blocos.financeiro.fazendaToda ? AVISO_FAZENDA_TODA : undefined}>
            {d ? (
              <LinhasFinanceiras barras={d.blocos.financeiro.barras} agrupamento={d.blocos.financeiro.agrupamento} />
            ) : (
              <SemDados texto={SEM_API} />
            )}
          </Bloco>
          )}

          <Bloco recolhivel verMais={VER_MAIS_DOS_BLOCOS[estoque.titulo]} {...estoque} nota={d?.cards.estoque.fazendaToda ? AVISO_FAZENDA_TODA : undefined}>
            {d ? <ListaEstoque itens={d.blocos.estoqueCritico} /> : <SemDados texto={SEM_API} />}
          </Bloco>

          <Bloco recolhivel verMais={VER_MAIS_DOS_BLOCOS[alertas.titulo]} {...alertas}>{d ? <ListaAlertas itens={d.blocos.alertas} /> : <SemDados texto={SEM_API} />}</Bloco>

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
