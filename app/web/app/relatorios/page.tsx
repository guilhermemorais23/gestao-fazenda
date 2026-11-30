import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarRelatorios } from "../../lib/api.ts";
import { hrefCsv, hrefRelatorio } from "../../lib/manejo.ts";
import BotaoVoltar from "../../components/BotaoVoltar";

export const metadata: Metadata = { title: "Relatórios — Fazenda Horizonte" };

// Relatórios (Parte 8, spec 19): na tela e em CSV (abre no Excel). PDF: Futuro.
export default async function Relatorios() {
  await connection();
  const r = await buscarRelatorios();
  return (
    <div className="pagina pagina-lotes">
      <BotaoVoltar />
      <header className="cabecalho">
        <div className="cabecalho-titulo">
          <h1>Relatórios</h1>
          <span className="selo">DADOS FICTÍCIOS</span>
        </div>
        <p className="texto-suave">
          Abra na tela ou baixe em CSV (abre no Excel em português). Exportar em PDF: <em>Futuro</em>.
        </p>
      </header>
      {r === null ? (
        <p className="aviso aviso-erro" role="alert">
          Não foi possível carregar os dados da demo. A API está ligada?
        </p>
      ) : (
        <ul className="grade-relatorios">
          {r.relatorios.map((x) => (
            <li key={x.chave} className="cartao-relatorio">
              <h2>
                <Link href={hrefRelatorio(x.chave)}>{x.titulo}</Link>
              </h2>
              <p className="texto-suave">{x.descricao}</p>
              <p className="cartao-relatorio-acoes">
                <Link href={hrefRelatorio(x.chave)} className="botao botao-secundario botao-pequeno">
                  Ver na tela
                </Link>
                <a href={hrefCsv(x.chave, x.periodo ? "90" : null)} className="botao botao-secundario botao-pequeno" download>
                  Baixar CSV{x.periodo ? " (90 dias)" : ""}
                </a>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
