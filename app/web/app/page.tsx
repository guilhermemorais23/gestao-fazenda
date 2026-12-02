import { buscarDashboard, buscarFiltros, buscarInicio, buscarSessao } from "../lib/api.ts";
import { mostrarBoasVindas, temFiltroNaUrl } from "../lib/boasVindas.ts";
import BoasVindas from "../components/BoasVindas";
import { lerFiltros } from "../lib/filtros.ts";
import type { ParametrosUrl } from "../lib/filtros.ts";
import { data, kg, mesAno, mesCurto } from "../lib/formato.ts";
import { acoesRapidas, cardsResumo, pesoMedioMensal, saudacao, seriesFinanceiras, variacao } from "../lib/painel.ts";
import CardResumo from "../components/visao/CardResumo";
import Cartao from "../components/visao/Cartao";
import GraficoArea from "../components/visao/GraficoArea";
import PainelFinanceiro from "../components/visao/PainelFinanceiro";
import Pilula from "../components/visao/Pilula";
import Rosca from "../components/visao/Rosca";
import SeletorPeriodo from "../components/visao/SeletorPeriodo";
import ListaEstoque from "../components/listas/ListaEstoque";
import PainelAlertasDoDia from "../components/painel/PainelAlertasDoDia";
import AcoesRapidas from "../components/painel/AcoesRapidas";

const SEM_API = "Sem dados — a API não respondeu.";

// Página de servidor: ler searchParams (assíncrono no Next 16) já a torna dinâmica, e as buscas
// na API são sem cache. O navegador nunca chama a API direto.
// Visual da imagem aprovada (30/11): saudação + seletor de período, 4 cards com variação,
// rosca + peso médio, receitas x despesas + alertas do dia e as ações rápidas.
// O que saiu daqui (manchete, "Ver mais números", "Mais detalhes") continua nas telas próprias:
// espécies e peso em Animais/Pesagens, receitas e despesas no Financeiro, estoque crítico no
// Estoque e em Alertas, atividades em Atividades.
export default async function VisaoGeral({ searchParams }: { searchParams: Promise<ParametrosUrl> }) {
  const params = await searchParams;
  const [opcoes, sessao, inicio] = await Promise.all([buscarFiltros(), buscarSessao(), buscarInicio()]);
  // Parte 11: fazenda do cliente vazia = boas-vindas no lugar do painel.
  if (inicio && mostrarBoasVindas("visao", inicio, temFiltroNaUrl(params))) return <BoasVindas tela="visao" contagens={inicio.contagens} />;
  // Sem a API não dá para conferir o lote: ele fica só para o select desligado mostrar
  // (a busca do dashboard nem acontece nesse caso).
  const filtros = lerFiltros(params, opcoes ? opcoes.lotes.map((l) => l.id) : null);
  const d = opcoes ? await buscarDashboard(filtros) : null;
  // Perfil Campo (B2): sem nenhum R$ (card, painel de dinheiro e ações de cadastro).
  const semDinheiro = d?.semDinheiro === true;
  const peso = d ? pesoMedioMensal(d.blocos.peso.series) : [];
  const financeiro = d && !semDinheiro ? seriesFinanceiras(d) : null;

  return (
    <div className="dashboard visao">
      <header className="visao-cabecalho">
        <div>
          <h1>
            {saudacao(new Date(), sessao?.usuario.nome ?? null)} <span aria-hidden="true">👋</span>
          </h1>
          <p className="visao-subtitulo">Aqui está o resumo da operação da {d?.fazenda?.nome ?? "Fazenda Horizonte"}.</p>
        </div>
        <SeletorPeriodo opcoes={opcoes} atuais={filtros} />
      </header>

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
      {d?.cards.despesas.fazendaToda ? <p className="aviso-suave">Financeiro e estoque mostram a fazenda toda — não filtram por espécie/lote.</p> : null}

      <section aria-labelledby="titulo-indicadores">
        <h2 id="titulo-indicadores" className="sr-only">
          Indicadores
        </h2>
        <div className="grade-resumo">
          {cardsResumo(d).map((card) => (
            <CardResumo key={card.chave} card={card} />
          ))}
        </div>
      </section>

      <div className="grade-visao grade-visao-1">
        <Cartao titulo="Composição do rebanho" id="titulo-rebanho">
          {d ? <Rosca itens={d.blocos.rebanho} /> : <p className="lista-vazia">{SEM_API}</p>}
        </Cartao>

        <Cartao titulo="Evolução do peso médio" id="titulo-peso" extra={<Pilula v={variacao(d?.topo?.pesoMedio.variacaoPct)} />}>
          {!d ? (
            <p className="lista-vazia">{SEM_API}</p>
          ) : peso.length ? (
            <GraficoArea
              rotulos={peso.map((p) => mesCurto(p.mes))}
              formato="kg"
              doZero={false}
              series={[{ chave: "peso", nome: "Peso médio", cor: "verde", valores: peso.map((p) => p.kg) }]}
              descricao={`Peso médio do rebanho por mês: ${peso.map((p) => `${mesAno(p.mes)} ${kg(p.kg)}`).join("; ")}.`}
            />
          ) : (
            <p className="lista-vazia">Nenhuma pesagem suficiente com esses filtros.</p>
          )}
        </Cartao>
      </div>

      <div className="grade-visao grade-visao-2">
        {/* Campo: sem o painel de dinheiro; o Estoque crítico (em kg) fica no lugar dele. */}
        {semDinheiro ? (
          <Cartao titulo="Estoque crítico" id="titulo-estoque-critico">
            {d ? <ListaEstoque itens={d.blocos.estoqueCritico} /> : <p className="lista-vazia">{SEM_API}</p>}
          </Cartao>
        ) : financeiro ? (
          <PainelFinanceiro opcoes={financeiro.opcoes} receitas={financeiro.receitas} despesas={financeiro.despesas} variacao={variacao(d?.topo?.financeiro?.variacaoPct)} />
        ) : (
          <Cartao titulo="Receitas x Despesas" id="titulo-financeiro">
            <p className="lista-vazia">{SEM_API}</p>
          </Cartao>
        )}
        <PainelAlertasDoDia alertas={d ? d.blocos.alertas : null} />
      </div>

      <AcoesRapidas acoes={acoesRapidas(semDinheiro)} />

      <footer className="rodape-dados">
        {d?.dataReferencia ? `${d.ficticio === false ? "Dados de referência de" : "Dados fictícios gerados em"} ${data(d.dataReferencia)} · período de ${data(d.periodo.inicio)} a ${data(d.periodo.fim)}` : d?.ficticio === false ? "" : "Dados fictícios"}
      </footer>
    </div>
  );
}
