import { BLOCOS, CARDS } from "../lib/dashboard.ts";
import BlocoReservado from "../components/BlocoReservado";
import CardIndicador from "../components/CardIndicador";
import Filtros from "../components/Filtros";

export default function VisaoGeral() {
  return (
    <div className="dashboard">
      <header className="cabecalho">
        <div className="cabecalho-titulo">
          <h1>Visão geral</h1>
          <span className="selo">DADOS FICTÍCIOS</span>
        </div>
        <Filtros />
      </header>

      <section aria-labelledby="titulo-indicadores">
        <h2 id="titulo-indicadores" className="sr-only">
          Indicadores
        </h2>
        <div className="grade-cards">
          {CARDS.map((card) => (
            <CardIndicador key={card.titulo} titulo={card.titulo} valor={null} dica={card.dica} />
          ))}
        </div>
      </section>

      <section aria-labelledby="titulo-blocos">
        <h2 id="titulo-blocos" className="sr-only">
          Painéis
        </h2>
        <div className="grade-blocos">
          {BLOCOS.map((bloco) => (
            <BlocoReservado key={bloco.titulo} titulo={bloco.titulo} descricao={bloco.descricao} />
          ))}
        </div>
      </section>
    </div>
  );
}
