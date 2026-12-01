import Link from "next/link";
import IconeFinanceiro from "./IconeFinanceiro";
import { hrefLancamento, valorComSinal } from "../../lib/financeiro.ts";
import { textoVencimento } from "../../lib/financeiroPainel.ts";
import { data } from "../../lib/formato.ts";
import type { PainelFinanceiro } from "../../lib/tipos.ts";

// Contas em aberto (previsto ou pendente) com data de hoje em diante, a mais próxima primeiro.
// O banco não guarda vencimento: a data de competência faz esse papel, e a nota diz isso.
export default function ContasAVencer({ contas }: { contas: PainelFinanceiro["aVencer"] }) {
  return (
    <>
      {contas.itens.length === 0 ? (
        <p className="lista-vazia">Nenhuma conta em aberto com data de hoje em diante.</p>
      ) : (
        <ul className="fin-contas">
          {contas.itens.map((c) => (
            <li key={c.id}>
              <span className={`fin-contas-icone fin-tom-${c.tipo === "receita" ? "azul" : "amarelo"}`}>
                <IconeFinanceiro nome="conta" tamanho={20} />
              </span>
              <span className="fin-contas-textos">
                <Link href={hrefLancamento(c.id)} className="fin-contas-nome">
                  {c.descricao}
                </Link>
                <span className="fin-contas-prazo" title={`Data de competência: ${data(c.dataCompetencia)}`}>
                  {textoVencimento(c.dias)} · {c.tipo === "receita" ? "a receber" : "a pagar"}
                </span>
              </span>
              <span className={`fin-contas-valor fin-valor-${c.tipo}`}>{valorComSinal(c.tipo, c.valorCentavos)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="fin-nota">Vencimento = data de competência do lançamento (o sistema ainda não guarda uma data de vencimento separada).</p>
    </>
  );
}
