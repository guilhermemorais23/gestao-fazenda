import Link from "next/link";
import { valorDeAuditoria } from "../../../lib/animais.ts";
import type { NomesPorId } from "../../../lib/animais.ts";
import { data, moeda } from "../../../lib/formato.ts";
import { hrefTransferir } from "../../../lib/transferencia.ts";
import type { FichaAnimal, MovimentacaoDaFicha, OpcoesAnimais } from "../../../lib/tipos.ts";
import HistoricoAlteracoes from "../../HistoricoAlteracoes";
import LinhaDoTempo from "../LinhaDoTempo";
import { LinkEntrada, Painel } from "./Comum";

const ROTULO_MOV: Record<string, string> = { entrada: "Entrada", transferencia: "Transferência", saida: "Saída" };

// Movimentações: entrada, transferências e saída; depois a linha do tempo completa e o
// histórico de alterações do cadastro (que antes ficavam no Resumo).
export default function AbaMovimentacoes({ f, admin, opcoes }: { f: FichaAnimal; admin: boolean; opcoes: OpcoesAnimais | null }) {
  const a = f.animal;
  const transferencias = f.movimentacoes.filter((m) => m.tipo === "transferencia").length;
  const nomes: NomesPorId = {
    lotes: Object.fromEntries((opcoes?.lotes ?? []).map((l) => [l.id, l.nome])),
    locais: Object.fromEntries((opcoes?.locais ?? []).map((l) => [l.id, l.nome])),
  };
  return (
    <div className="fa-coluna">
      <Painel
        titulo="Entrada, transferências e saída"
        id="t-movs"
        icone="local"
        extra={
          a.status === "ativo" ? (
            <Link href={hrefTransferir([a.codigo])} className="botao botao-secundario">
              Transferir de lote ou local
            </Link>
          ) : null
        }
      >
        <ol className="fa-eventos">
          {f.movimentacoes.map((m, i) => (
            <li key={`${m.data}-${i}`}>
              <time dateTime={m.data} className="fa-evento-data">
                {data(m.data)}
              </time>
              <div>
                <p>
                  <span className={`fa-tipo-mov fa-tipo-${m.tipo}`}>{ROTULO_MOV[m.tipo] ?? m.tipo}</span>
                </p>
                {m.tipo === "transferencia" && m.origem && m.destino ? <Transferencia m={m} /> : <p>{m.texto}</p>}
                {admin && m.valorCentavos !== null && m.tipo === "entrada" ? <p className="fa-evento-meta">Custo de aquisição: {moeda(m.valorCentavos)}</p> : null}
                {m.tipo === "entrada" && a.entrada ? (
                  <p className="fa-evento-meta">
                    <LinkEntrada e={a.entrada} />
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
        {transferencias === 0 ? <p className="fa-nota">Nenhuma transferência de lote ou local.</p> : null}
      </Painel>

      <div className="fa-duas">
        <Painel titulo="Linha do tempo" id="t-tempo" icone="relogio">
          <LinhaDoTempo eventos={f.linhaDoTempo} />
        </Painel>
        <Painel titulo="Histórico de alterações" id="t-historico" icone="lapis">
          <HistoricoAlteracoes
            registros={f.auditoria}
            formatar={(campo, valor) => valorDeAuditoria(campo, valor, nomes)}
            vazio="Nenhuma alteração registrada. O cadastro veio dos dados fictícios da demo."
          />
        </Painel>
      </div>
    </div>
  );
}

const nomeLote = (p: NonNullable<MovimentacaoDaFicha["origem"]>) => (p.loteNome ? `Lote ${p.loteNome}` : "Sem lote");
const nomeLocal = (p: NonNullable<MovimentacaoDaFicha["origem"]>) => p.localNome ?? "sem local";

/** Origem -> destino de uma transferência, com motivo e quem registrou. */
function Transferencia({ m }: { m: MovimentacaoDaFicha }) {
  const o = m.origem!;
  const d = m.destino!;
  return (
    <>
      <p className="transferencia-trecho">
        <span>
          {nomeLote(o)} · {nomeLocal(o)}
        </span>
        <span aria-hidden="true"> → </span>
        <span className="sr-only"> para </span>
        <span>
          {nomeLote(d)} · {nomeLocal(d)}
        </span>
      </p>
      <p className="fa-evento-meta">
        {m.motivo ? `Motivo: ${m.motivo}` : "Sem motivo informado"}
        {m.usuario ? ` · por ${m.usuario}` : ""}
      </p>
    </>
  );
}
