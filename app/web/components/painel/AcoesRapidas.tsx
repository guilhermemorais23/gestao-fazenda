import Link from "next/link";
import Icone from "../Icone";
import type { AcaoRapida } from "../../lib/painel.ts";

// Ações rápidas (D5): todas com tela real. As do administrador já vêm filtradas para o Campo
// (acoesRapidas(semDinheiro)) e ainda levam .so-admin, como os outros botões de cadastro.
export default function AcoesRapidas({ acoes }: { acoes: AcaoRapida[] }) {
  return (
    <section className="acoes-rapidas-secao" aria-labelledby="titulo-acoes">
      <h2 id="titulo-acoes" className="titulo-paineis">
        Ações rápidas
      </h2>
      <ul className="acoes-rapidas" data-quantas={acoes.length}>
        {acoes.map((a) => (
          <li key={a.href} className={a.soAdmin ? "so-admin" : undefined}>
            <Link href={a.href} className="acao-rapida">
              <span className="kpi-icone">
                <Icone nome={a.icone} tamanho={20} />
              </span>
              <span>{a.rotulo}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
