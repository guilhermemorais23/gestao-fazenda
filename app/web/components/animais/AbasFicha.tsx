import Link from "next/link";
import { ABAS_FICHA, hrefAba } from "../../lib/animais.ts";
import type { ChaveAba } from "../../lib/animais.ts";

// Cada aba é um link de verdade (?aba=), então o endereço guarda a aba e o Voltar funciona.
// No celular a barra rola para o lado por dentro, sem empurrar a página.
export default function AbasFicha({ codigo, atual, lote = null }: { codigo: string; atual: ChaveAba; lote?: number | null }) {
  return (
    <nav className="abas-ficha" aria-label="Seções da ficha">
      <ul>
        {ABAS_FICHA.map((a) => (
          <li key={a.chave}>
            <Link href={hrefAba(codigo, a.chave, lote)} className="aba" aria-current={a.chave === atual ? "page" : undefined} scroll={false}>
              {a.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
