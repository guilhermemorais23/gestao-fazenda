import { numero } from "../../lib/formato.ts";
import { rebanhoVisivel } from "../../lib/painel.ts";

// Acerto da demo: o rebanho por espécie vira números com a fatia de cada espécie (sem gráfico
// de barras; a regra do projeto é gráfico só de linha).
export default function ListaRebanho({ itens }: { itens: { rotulo: string; quantidade: number }[] }) {
  const total = itens.reduce((s, i) => s + i.quantidade, 0);
  if (total === 0) return <p className="lista-vazia">Nenhum animal ativo com esses filtros.</p>;
  return (
    <ul className="lista-rebanho">
      {rebanhoVisivel(itens).map((i) => (
        <li key={i.rotulo}>
          <span className="rebanho-rotulo">{i.rotulo}</span>
          <span className="rebanho-num">{numero(i.quantidade)}</span>
          <span className="rebanho-fatia">{Math.round((i.quantidade / total) * 100)}% do rebanho</span>
        </li>
      ))}
    </ul>
  );
}
