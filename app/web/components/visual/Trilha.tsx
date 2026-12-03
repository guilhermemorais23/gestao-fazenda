import Link from "next/link";
import "./visual.css";

export type ItemTrilha = { rotulo: string; href?: string };

// Trilha "Você está em" do visual novo (mesmo desenho da .fa-trilha da ficha do animal).
// O último item é a tela atual: sem link e com aria-current="page".
export default function Trilha({ itens }: { itens: ItemTrilha[] }) {
  return (
    <nav className="vn-trilha" aria-label="Você está em">
      <ol>
        {itens.map((item, i) => {
          const atual = i === itens.length - 1;
          return (
            <li key={`${i}-${item.rotulo}`} aria-current={atual ? "page" : undefined}>
              {!atual && item.href ? <Link href={item.href}>{item.rotulo}</Link> : item.rotulo}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
