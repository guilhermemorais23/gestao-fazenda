import Link from "next/link";
import Icone from "../Icone";
import type { AcaoRapida } from "../../lib/painel.ts";

// Ações rápidas: 6 botões com ícone e texto lado a lado, o primeiro sólido. Todas levam a telas reais. As do
// administrador já vêm filtradas para o Campo e ainda levam .so-admin, como os outros cadastros.
export default function AcoesRapidas({ acoes }: { acoes: AcaoRapida[] }) {
  return (
    <section className="acoes-secao" aria-labelledby="titulo-acoes">
      <h2 id="titulo-acoes">Ações rápidas</h2>
      <ul className="acoes-rapidas" data-quantas={acoes.length}>
        {acoes.map((a, i) => (
          <li key={a.rotulo} className={a.soAdmin ? "so-admin" : undefined}>
            <Link href={a.href} className={i === 0 ? "acao-rapida acao-rapida-principal" : "acao-rapida"}>
              <Icone nome={a.icone} tamanho={22} />
              <span>{a.rotulo}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
