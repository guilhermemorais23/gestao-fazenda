// Custo consolidado estimado (Parte 7, spec 13.6): aquisição + alimentação + sanidade + outros
// custos atribuídos ao animal ou ao lote. Só leitura: atribuir custo não cria lançamento novo, então
// não há dupla contagem com o caixa. "Outros" = despesas manuais não canceladas ligadas ao animal
// (inteiras) ou ao lote (rateio por cabeça entre quem estava no lote naquele dia).
import { ratear } from "./regras.mjs";
import { consumosEmOrdem, custoAlimentacaoDoAnimal, custoAlimentacaoDoLote, presenca } from "./estoque.mjs";

export const NOTA_CUSTO =
  "Estimado: aquisição pelo rateio exato da compra; alimentação e custos do lote divididos pelos animais que estavam nele no dia. Despesas indiretas (salários, energia, estrutura) não entram.";

const SQL_OUTROS = `
  SELECT l.id, l.data_competencia AS data, l.categoria, l.descricao, l.valor_centavos, l.animal_id, l.lote_id
    FROM lancamentos l
   WHERE l.tipo = 'despesa' AND l.origem = 'manual' AND l.status <> 'cancelado'`;

// Sanidade (Parte 8): eventos com custo. A tabela pode não existir num banco antigo de teste.
function eventosSanitarios(db) {
  const existe = db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'eventos_sanitarios'").get();
  if (!existe) return [];
  return db
    .prepare(
      `SELECT e.id, e.data, e.tipo, e.produto, e.animal_id, e.lote_id,
              COALESCE(e.custo_centavos, 0) + COALESCE((SELECT m.custo_centavos FROM movimentacoes_estoque m WHERE m.id = e.movimentacao_id), 0) AS custo
         FROM eventos_sanitarios e
        WHERE e.anulado_em IS NULL`,
    )
    .all()
    .filter((e) => e.custo > 0);
}

// Parte de um animal num custo do lote naquele dia (rateio exato pela ordem do id).
function parteNoLote(pres, animalId, loteId, data, custo) {
  if (pres.loteDoAnimal(animalId, data) !== loteId) return 0;
  const ids = pres.animaisNoLote(loteId, data);
  const i = ids.indexOf(animalId);
  return i < 0 ? 0 : ratear(custo, ids.length)[i];
}

/** Leituras que valem para todos os animais: o relatório de custos monta uma vez e reaproveita. */
export function contextoDeCustos(db) {
  return {
    pres: presenca(db),
    consumos: consumosEmOrdem(db),
    sanitarios: eventosSanitarios(db),
    outros: db.prepare(`${SQL_OUTROS} ORDER BY l.data_competencia, l.id`).all(),
  };
}

export function custoDoAnimal(db, animalId, ctx = null) {
  const a = db.prepare("SELECT id, custo_aquisicao_centavos, status FROM animais WHERE id = ?").get(animalId);
  if (!a) return null;
  const pres = ctx?.pres ?? presenca(db);
  const alimentacao = custoAlimentacaoDoAnimal(db, animalId, { pres, consumos: ctx?.consumos });

  const outros = [];
  const candidatos = ctx
    ? ctx.outros.filter((l) => l.animal_id === animalId || l.lote_id !== null)
    : db.prepare(`${SQL_OUTROS} AND (l.animal_id = ? OR l.lote_id IS NOT NULL) ORDER BY l.data_competencia, l.id`).all(animalId);
  for (const l of candidatos) {
    const valor = l.animal_id === animalId ? l.valor_centavos : l.lote_id !== null ? parteNoLote(pres, animalId, l.lote_id, l.data, l.valor_centavos) : 0;
    if (valor > 0) outros.push({ lancamentoId: l.id, data: l.data, categoria: l.categoria, descricao: l.descricao, valorCentavos: valor, rateado: l.animal_id !== animalId });
  }
  const sanidade = [];
  for (const e of ctx?.sanitarios ?? eventosSanitarios(db)) {
    const valor = e.animal_id === animalId ? e.custo : e.lote_id !== null ? parteNoLote(pres, animalId, e.lote_id, e.data, e.custo) : 0;
    if (valor > 0) sanidade.push({ eventoId: e.id, data: e.data, tipo: e.tipo, produto: e.produto, valorCentavos: valor, rateado: e.animal_id !== animalId });
  }
  const soma = (lista) => lista.reduce((t, x) => t + x.valorCentavos, 0);
  const aquisicao = a.custo_aquisicao_centavos ?? 0;
  const total = aquisicao + alimentacao.totalCentavos + soma(sanidade) + soma(outros);

  const v = db
    .prepare(
      `SELECT va.valor_centavos, va.despesas_centavos, v.id, v.data, v.comprador
         FROM venda_animais va JOIN vendas v ON v.id = va.venda_id WHERE va.animal_id = ?`,
    )
    .get(animalId);
  const venda = v
    ? {
        id: v.id,
        data: v.data,
        comprador: v.comprador,
        receitaCentavos: v.valor_centavos,
        despesasCentavos: v.despesas_centavos,
        // Resultado estimado do animal: o que entrou na venda menos as despesas dela e os custos atribuídos.
        resultadoCentavos: v.valor_centavos - v.despesas_centavos - total,
      }
    : null;
  return {
    estimado: true,
    aquisicaoCentavos: aquisicao,
    alimentacaoCentavos: alimentacao.totalCentavos,
    sanidadeCentavos: soma(sanidade),
    outrosCentavos: soma(outros),
    totalCentavos: total,
    sanidade,
    outros,
    venda,
    nota: NOTA_CUSTO,
  };
}

export function custoDoLote(db, loteId) {
  const pres = presenca(db);
  // Aquisição: os animais que entraram por compra já neste lote (rateio exato da compra, Parte 5).
  const aquisicao = db
    .prepare(
      `SELECT COALESCE(SUM(a.custo_aquisicao_centavos), 0) AS c, COUNT(*) AS n
         FROM animais a JOIN entradas e ON e.id = a.entrada_id WHERE e.tipo = 'compra' AND e.lote_id = ?`,
    )
    .get(loteId);
  const alimentacao = custoAlimentacaoDoLote(db, loteId).totalCentavos;
  const outros = db
    .prepare(`${SQL_OUTROS} AND l.lote_id = ? ORDER BY l.data_competencia, l.id`)
    .all(loteId)
    .map((l) => ({ lancamentoId: l.id, data: l.data, categoria: l.categoria, descricao: l.descricao, valorCentavos: l.valor_centavos }));
  // Lançamento ligado a um animal conta no lote em que ele estava naquele dia.
  for (const l of db.prepare(`${SQL_OUTROS} AND l.animal_id IS NOT NULL ORDER BY l.data_competencia, l.id`).all()) {
    if (pres.loteDoAnimal(l.animal_id, l.data) === loteId) {
      outros.push({ lancamentoId: l.id, data: l.data, categoria: l.categoria, descricao: l.descricao, valorCentavos: l.valor_centavos });
    }
  }
  let sanidade = 0;
  for (const e of eventosSanitarios(db)) {
    if (e.lote_id === loteId || (e.animal_id !== null && pres.loteDoAnimal(e.animal_id, e.data) === loteId)) sanidade += e.custo;
  }
  const outrosCentavos = outros.reduce((t, x) => t + x.valorCentavos, 0);
  const total = aquisicao.c + alimentacao + sanidade + outrosCentavos;
  // Vendas dos animais que estavam no lote na data da venda.
  const vendas = db
    .prepare(
      `SELECT va.animal_id, va.valor_centavos, va.despesas_centavos, v.data FROM venda_animais va JOIN vendas v ON v.id = va.venda_id`,
    )
    .all()
    .filter((x) => {
      const a = db.prepare("SELECT lote_id FROM animais WHERE id = ?").get(x.animal_id);
      return a?.lote_id === loteId;
    });
  const receitas = vendas.reduce((t, x) => t + x.valor_centavos, 0);
  const despesasVenda = vendas.reduce((t, x) => t + x.despesas_centavos, 0);
  return {
    estimado: true,
    aquisicaoCentavos: aquisicao.c,
    animaisComprados: aquisicao.n,
    alimentacaoCentavos: alimentacao,
    sanidadeCentavos: sanidade,
    outrosCentavos,
    totalCentavos: total,
    outros,
    vendas: { animais: vendas.length, receitaCentavos: receitas, despesasCentavos: despesasVenda },
    nota: NOTA_CUSTO,
  };
}

// Para o Financeiro: o custo consolidado de cada lote.
export function custosPorLote(db) {
  return db
    .prepare("SELECT id, nome, especie, status FROM lotes ORDER BY id")
    .all()
    .map((l) => {
      const c = custoDoLote(db, l.id);
      const animais = db.prepare("SELECT COUNT(*) AS n FROM animais WHERE lote_id = ? AND status = 'ativo'").get(l.id).n;
      return {
        loteId: l.id,
        loteNome: l.nome,
        especie: l.especie,
        status: l.status,
        animaisAtivos: animais,
        aquisicaoCentavos: c.aquisicaoCentavos,
        alimentacaoCentavos: c.alimentacaoCentavos,
        sanidadeCentavos: c.sanidadeCentavos,
        outrosCentavos: c.outrosCentavos,
        totalCentavos: c.totalCentavos,
        receitaVendasCentavos: c.vendas.receitaCentavos,
      };
    });
}
