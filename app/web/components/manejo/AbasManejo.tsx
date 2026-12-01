import Link from "next/link";
import "./abas-manejo.css";

// Abas-pílula das seções do manejo: a mesma faixa nas 5 telas (Agenda e as 4 abas).
export const ABAS_MANEJO = [
  { rotulo: "Agenda", href: "/manejo" },
  { rotulo: "Atividades", href: "/manejo/atividades" },
  { rotulo: "Sanidade", href: "/manejo/sanidade" },
  { rotulo: "Reprodução", href: "/manejo/reproducao" },
  { rotulo: "Alimentação", href: "/manejo/alimentacao" },
] as const;

export type HrefManejo = (typeof ABAS_MANEJO)[number]["href"];

export default function AbasManejo({ atual }: { atual: HrefManejo }) {
  return (
    <nav className="manejo-abas" aria-label="Seções do manejo">
      <ul>
        {ABAS_MANEJO.map((a) => (
          <li key={a.href}>
            <Link href={a.href} className="manejo-aba" aria-current={a.href === atual ? "page" : undefined}>
              {a.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
