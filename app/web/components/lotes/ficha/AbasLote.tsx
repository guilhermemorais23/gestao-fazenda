import Link from "next/link";
import { hrefLoteAba } from "../../../lib/listaLotes.ts";
import type { ChaveAbaLote } from "../../../lib/listaLotes.ts";

// Abas-pílula da ficha do lote (mesmo desenho da ficha do animal, classes fa-). Cada aba é um
// link (?aba=): o endereço guarda a aba e o Voltar funciona. `abas` já vem filtrada pelo perfil.
export default function AbasLote({ id, abas, atual }: { id: number; abas: readonly { chave: ChaveAbaLote; rotulo: string }[]; atual: ChaveAbaLote }) {
  return (
    <nav className="fa-abas" aria-label="Seções da ficha do lote">
      <ul>
        {abas.map((a) => (
          <li key={a.chave}>
            <Link href={hrefLoteAba(id, a.chave)} className="fa-aba" aria-current={a.chave === atual ? "page" : undefined} scroll={false}>
              {a.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
