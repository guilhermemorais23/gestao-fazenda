// Painel do Financeiro (visual novo, 30/11): o que a lista (financeiro.mjs) não traz.
// - variação de receitas, despesas e resultado contra o período anterior de mesma duração;
// - receitas x despesas dos últimos 6 meses de calendário (por competência);
// - as 5 últimas movimentações e as contas em aberto com data futura.
// Só leitura e mesma regra de sempre: cancelado não entra; consumo de estoque não é lançamento,
// então não aparece aqui (sem dupla contagem). O banco não guarda vencimento: a data de
// competência faz o papel dele (o campo "vencimentoPor" diz isso à tela).
import { variacaoPct } from "./dashboard.mjs";
import { intervaloPeriodo, janelaDeMeses, somarDias } from "./regras.mjs";

export const MESES_DO_PAINEL = 6;
export const ITENS_DO_PAINEL = 5;

function totais(db, inicio, fim) {
  return db
    .prepare(
      `SELECT COALESCE(SUM(CASE tipo WHEN 'receita' THEN valor_centavos END), 0) AS receitas,
              COALESCE(SUM(CASE tipo WHEN 'despesa' THEN valor_centavos END), 0) AS despesas
         FROM lancamentos WHERE status <> 'cancelado' AND data_competencia BETWEEN :inicio AND :fim`,
    )
    .get({ inicio, fim });
}

// Um ponto por mês da janela (mês sem lançamento = 0), do mais antigo ao atual.
function meses(db, hoje) {
  const janela = janelaDeMeses(hoje, MESES_DO_PAINEL);
  const lista = [];
  const [a, m] = janela.inicio.split("-").map(Number);
  for (let i = 0; i < MESES_DO_PAINEL; i++) {
    const t = a * 12 + (m - 1) + i;
    lista.push({ mes: `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`, receitasCentavos: 0, despesasCentavos: 0 });
  }
  const porMes = new Map(lista.map((x) => [x.mes, x]));
  const linhas = db
    .prepare(
      `SELECT substr(data_competencia, 1, 7) AS mes, tipo, SUM(valor_centavos) AS total
         FROM lancamentos WHERE status <> 'cancelado' AND data_competencia BETWEEN :inicio AND :fim
        GROUP BY mes, tipo`,
    )
    .all({ inicio: janela.primeiroDia, fim: janela.ultimoDia });
  for (const r of linhas) {
    const p = porMes.get(r.mes);
    if (!p) continue;
    if (r.tipo === "receita") p.receitasCentavos += r.total;
    else p.despesasCentavos += r.total;
  }
  return { inicio: janela.primeiroDia, fim: janela.ultimoDia, pontos: lista };
}

const curto = (l) => ({
  id: l.id,
  tipo: l.tipo,
  categoria: l.categoria,
  descricao: l.descricao,
  valorCentavos: l.valor_centavos,
  dataCompetencia: l.data_competencia,
  status: l.status,
});

// GET /api/financeiro/painel?periodo=30|90|365|todos (periodo já validado).
export function painelFinanceiro(db, periodo, hoje) {
  const todos = periodo === "todos";
  const atual = todos ? { inicio: "0000-01-01", fim: "9999-12-31" } : intervaloPeriodo(hoje, periodo);
  const agora = totais(db, atual.inicio, atual.fim);
  let anterior = null;
  if (!todos) {
    const fim = somarDias(atual.inicio, -1);
    const inicio = somarDias(fim, -(periodo - 1));
    const t = totais(db, inicio, fim);
    anterior = { inicio, fim, receitasCentavos: t.receitas, despesasCentavos: t.despesas, resultadoCentavos: t.receitas - t.despesas };
  }
  const resultado = agora.receitas - agora.despesas;

  const ultimas = db
    .prepare(
      `SELECT id, tipo, categoria, descricao, valor_centavos, data_competencia, status FROM lancamentos
        WHERE status <> 'cancelado' AND data_competencia <= :hoje
        ORDER BY data_competencia DESC, id DESC LIMIT :limite`,
    )
    .all({ hoje, limite: ITENS_DO_PAINEL })
    .map(curto);

  const EM_ABERTO_FUTURO = "status IN ('previsto', 'pendente') AND data_competencia >= :hoje";
  const aVencer = db
    .prepare(
      `SELECT id, tipo, categoria, descricao, valor_centavos, data_competencia, status,
              CAST(julianday(data_competencia) - julianday(:hoje) AS INTEGER) AS dias
         FROM lancamentos WHERE ${EM_ABERTO_FUTURO}
        ORDER BY data_competencia, id LIMIT :limite`,
    )
    .all({ hoje, limite: ITENS_DO_PAINEL })
    .map((l) => ({ ...curto(l), dias: l.dias }));
  const contaVencer = db.prepare(`SELECT COUNT(*) AS n FROM lancamentos WHERE ${EM_ABERTO_FUTURO}`).get({ hoje }).n;

  return {
    hoje,
    periodo: { dias: todos ? null : periodo, inicio: atual.inicio, fim: atual.fim, todos },
    atual: { receitasCentavos: agora.receitas, despesasCentavos: agora.despesas, resultadoCentavos: resultado },
    anterior,
    variacao: {
      receitasPct: anterior ? variacaoPct(agora.receitas, anterior.receitasCentavos) : null,
      despesasPct: anterior ? variacaoPct(agora.despesas, anterior.despesasCentavos) : null,
      resultadoPct: anterior ? variacaoPct(resultado, anterior.resultadoCentavos) : null,
    },
    meses: meses(db, hoje),
    ultimas,
    aVencer: { total: contaVencer, itens: aVencer },
    vencimentoPor: "data_competencia",
  };
}
