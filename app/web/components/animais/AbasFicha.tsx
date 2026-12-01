import Link from "next/link";
import { hrefAba } from "../../lib/animais.ts";
import type { ChaveAba } from "../../lib/animais.ts";

type Aba = { chave: ChaveAba; rotulo: string };

// Abas-pílula da ficha. Cada aba é um link de verdade (?aba=), então o endereço guarda a aba e o
// Voltar funciona. No celular a faixa rola para o lado por dentro, sem empurrar a página.
// `abas` já vem filtrada pelo perfil (o Campo não recebe Custos).
export default function AbasFicha({ codigo, abas, atual, lote = null }: { codigo: string; abas: readonly Aba[]; atual: ChaveAba; lote?: number | null }) {
  return (
    <nav className="fa-abas" aria-label="Seções da ficha">
      <ul>
        {abas.map((a) => (
          <li key={a.chave}>
            <Link href={hrefAba(codigo, a.chave, lote)} className="fa-aba" aria-current={a.chave === atual ? "page" : undefined} scroll={false}>
              {a.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
