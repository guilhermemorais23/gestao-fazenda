import Link from "next/link";
import { hrefLancamento, valorComSinal } from "../../lib/financeiro.ts";
import { data } from "../../lib/formato.ts";
import type { LancamentoCurto } from "../../lib/tipos.ts";

export function EtiquetaTipo({ tipo }: { tipo: LancamentoCurto["tipo"] }) {
  return <span className={`fin-tipo fin-tipo-${tipo}`}>{tipo === "receita" ? "Receita" : "Despesa"}</span>;
}

// As 5 últimas (sem cancelado e sem data futura). Tabela no notebook; no celular, cartões.
// A descrição abre o lançamento (ficha com edição).
export default function UltimasMovimentacoes({ itens }: { itens: LancamentoCurto[] }) {
  if (itens.length === 0) return <p className="lista-vazia">Nenhuma movimentação ainda.</p>;
  return (
    <>
      <div className="fin-ultimas-tabela">
        <table className="fin-tabela">
          <caption className="sr-only">Últimas movimentações, da mais recente para a mais antiga</caption>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Descrição</th>
              <th scope="col">Categoria</th>
              <th scope="col">Tipo</th>
              <th scope="col" className="fin-col-valor">
                Valor
              </th>
            </tr>
          </thead>
          <tbody>
            {itens.map((l) => (
              <tr key={l.id}>
                <td className="fin-col-data">{data(l.dataCompetencia)}</td>
                <th scope="row" className="fin-col-descricao">
                  <Link href={hrefLancamento(l.id)}>{l.descricao}</Link>
                </th>
                <td>{l.categoria}</td>
                <td>
                  <EtiquetaTipo tipo={l.tipo} />
                </td>
                <td className={`fin-col-valor fin-valor-${l.tipo}`}>{valorComSinal(l.tipo, l.valorCentavos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="fin-ultimas-cartoes">
        {itens.map((l) => (
          <li key={l.id}>
            <span className="fin-ultimas-linha">
              <Link href={hrefLancamento(l.id)} className="fin-ultimas-nome">
                {l.descricao}
              </Link>
              <span className={`fin-valor-${l.tipo}`}>{valorComSinal(l.tipo, l.valorCentavos)}</span>
            </span>
            <span className="fin-ultimas-meta">
              {data(l.dataCompetencia)} · {l.categoria} · <EtiquetaTipo tipo={l.tipo} />
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
