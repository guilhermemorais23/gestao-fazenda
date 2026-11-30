// Financeiro (Parte 7, spec 13): lista de lançamentos, resumo do período, receitas e despesas por
// categoria, lançamento manual e edição. Nada é apagado: o lançamento manual errado é cancelado e
// sai das contas. O automático (compra/venda) só muda status, pagamento e observação.
import { categoriasLancamentoComExtras } from "./categorias.mjs";
import { intervaloPeriodo } from "./regras.mjs";
import {
  CATEGORIAS_DESPESA,
  CATEGORIAS_RECEITA,
  CATEGORIAS_SO_AUTOMATICAS,
  FORMAS_PAGAMENTO,
  LIMITES_FINANCEIRO,
  ORIGENS_LANCAMENTO,
  ROTULOS_LANCAMENTO,
  STATUS_LANCAMENTO,
  VALOR_MAX_CENTAVOS,
  validarLancamento,
} from "./regras-financeiro.mjs";
import { USUARIO_DEMO, emTransacao, gravarAuditoria, lerAuditoria, mudancasCriacao, mudancasEdicao } from "./auditoria.mjs";
import { custosPorLote } from "./custos.mjs";

const ROTULO_STATUS = Object.fromEntries(STATUS_LANCAMENTO.map((s) => [s.valor, s.rotulo]));
const ROTULO_ORIGEM = Object.fromEntries(ORIGENS_LANCAMENTO.map((o) => [o.valor, o.rotulo]));
const ROTULO_FORMA = Object.fromEntries(FORMAS_PAGAMENTO.map((f) => [f.valor, f.rotulo]));
const CAMPOS_AUDITORIA = Object.keys(ROTULOS_LANCAMENTO);

const SQL_LANCAMENTOS = `
  SELECT l.*, lo.nome AS lote_nome, a.codigo AS animal_codigo,
         (SELECT m.produto_id FROM movimentacoes_estoque m WHERE m.id = l.movimentacao_id) AS produto_id
    FROM lancamentos l
    LEFT JOIN lotes lo ON lo.id = l.lote_id
    LEFT JOIN animais a ON a.id = l.animal_id`;

// De onde veio o lançamento automático, com o endereço da tela de origem.
function origemDe(l) {
  if (l.origem === "compra_animais") return { tipo: l.origem, rotulo: ROTULO_ORIGEM[l.origem], href: `/entradas/${l.entrada_id}` };
  if (l.origem === "compra_estoque") return { tipo: l.origem, rotulo: ROTULO_ORIGEM[l.origem], href: l.produto_id ? `/estoque/produtos/${l.produto_id}` : null };
  if (l.origem === "venda_animal" || l.origem === "despesa_venda") return { tipo: l.origem, rotulo: ROTULO_ORIGEM[l.origem], href: `/vendas/${l.venda_id}` };
  return { tipo: "manual", rotulo: ROTULO_ORIGEM.manual, href: null };
}

function item(l) {
  return {
    id: l.id,
    tipo: l.tipo,
    categoria: l.categoria,
    descricao: l.descricao,
    valorCentavos: l.valor_centavos,
    dataCompetencia: l.data_competencia,
    status: l.status,
    statusRotulo: ROTULO_STATUS[l.status],
    dataPagamento: l.data_pagamento,
    formaPagamento: l.forma_pagamento,
    formaPagamentoRotulo: l.forma_pagamento ? ROTULO_FORMA[l.forma_pagamento] : null,
    contraparte: l.contraparte,
    observacao: l.observacao,
    loteId: l.lote_id,
    loteNome: l.lote_nome,
    animalId: l.animal_id,
    animalCodigo: l.animal_codigo,
    origem: origemDe(l),
    automatico: l.origem !== "manual",
    usuario: l.usuario,
    registradoEm: l.registrado_em,
  };
}

function periodoDe(filtros, hoje) {
  if (filtros.periodo === "todos") return { dias: null, inicio: "0000-01-01", fim: "9999-12-31", todos: true };
  return { dias: filtros.periodo, ...intervaloPeriodo(hoje, filtros.periodo), todos: false };
}

// GET /api/financeiro. filtros já validados (validarFiltrosFinanceiro).
export function listarFinanceiro(db, filtros, hoje) {
  const periodo = periodoDe(filtros, hoje);
  const pa = { inicio: periodo.inicio, fim: periodo.fim };
  // Resumo do período (sem os cancelados): é a mesma conta dos cards do Dashboard.
  const r = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN tipo = 'receita' THEN valor_centavos END), 0) AS receitas,
              COALESCE(SUM(CASE WHEN tipo = 'despesa' THEN valor_centavos END), 0) AS despesas,
              COALESCE(SUM(CASE WHEN tipo = 'receita' AND status = 'pago' THEN valor_centavos END), 0) AS recebido,
              COALESCE(SUM(CASE WHEN tipo = 'despesa' AND status = 'pago' THEN valor_centavos END), 0) AS pago,
              COUNT(*) AS n
         FROM lancamentos WHERE status <> 'cancelado' AND data_competencia BETWEEN :inicio AND :fim`,
    )
    .get(pa);
  // Em aberto (previsto ou pendente), de qualquer data: o que falta pagar e receber.
  const aberto = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN tipo = 'receita' THEN valor_centavos END), 0) AS receber,
              COALESCE(SUM(CASE WHEN tipo = 'despesa' THEN valor_centavos END), 0) AS pagar,
              COUNT(*) AS n
         FROM lancamentos WHERE status IN ('previsto', 'pendente')`,
    )
    .get();
  const porCategoria = (tipo) =>
    db
      .prepare(
        `SELECT categoria, SUM(valor_centavos) AS total, COUNT(*) AS n FROM lancamentos
          WHERE status <> 'cancelado' AND tipo = :tipo AND data_competencia BETWEEN :inicio AND :fim
          GROUP BY categoria ORDER BY total DESC, categoria`,
      )
      .all({ ...pa, tipo })
      .map((c) => ({ categoria: c.categoria, valorCentavos: c.total, lancamentos: c.n }));

  const status = filtros.status;
  const lancamentos = db
    .prepare(
      `${SQL_LANCAMENTOS}
        WHERE l.data_competencia BETWEEN :inicio AND :fim
          AND (:tipo IS NULL OR l.tipo = :tipo)
          AND (:categoria IS NULL OR l.categoria = :categoria)
          AND (:status IS NULL OR l.status = :status OR (:status = 'em_aberto' AND l.status IN ('previsto', 'pendente')))
          AND (:origem IS NULL OR l.origem = :origem)
        ORDER BY l.data_competencia DESC, l.id DESC`,
    )
    .all({ ...pa, tipo: filtros.tipo, categoria: filtros.categoria, status, origem: filtros.origem })
    .map(item);
  return {
    periodo,
    filtros: { ...filtros },
    resumo: {
      receitasCentavos: r.receitas,
      despesasCentavos: r.despesas,
      resultadoCentavos: r.receitas - r.despesas,
      recebidoCentavos: r.recebido,
      pagoCentavos: r.pago,
      lancamentos: r.n,
      aReceberCentavos: aberto.receber,
      aPagarCentavos: aberto.pagar,
      emAberto: aberto.n,
      rotulo: "Resultado simplificado (receitas − despesas, sem os cancelados)",
    },
    porCategoria: { receitas: porCategoria("receita"), despesas: porCategoria("despesa") },
    custosPorLote: custosPorLote(db),
    total: lancamentos.length,
    lancamentos,
  };
}

export function opcoesFinanceiro(db, hoje) {
  return {
    hoje,
    categorias: {
      receita: categoriasLancamentoComExtras(db).receita.map((c) => ({ valor: c, rotulo: c, manual: !Object.hasOwn(CATEGORIAS_SO_AUTOMATICAS, c) })),
      despesa: categoriasLancamentoComExtras(db).despesa.map((c) => ({ valor: c, rotulo: c, manual: !Object.hasOwn(CATEGORIAS_SO_AUTOMATICAS, c) })),
    },
    status: STATUS_LANCAMENTO.map((s) => ({ ...s })),
    formas: FORMAS_PAGAMENTO.map((f) => ({ ...f })),
    origens: ORIGENS_LANCAMENTO.map((o) => ({ ...o })),
    lotes: db.prepare("SELECT id, nome, especie, status FROM lotes ORDER BY id").all().map((l) => ({ ...l })),
    limites: { ...LIMITES_FINANCEIRO, valorMaxCentavos: VALOR_MAX_CENTAVOS },
  };
}

const buscar = (db, id) => db.prepare(`${SQL_LANCAMENTOS} WHERE l.id = ?`).get(id) ?? null;

export function detalheLancamento(db, id) {
  const l = buscar(db, id);
  if (!l) return null;
  return {
    lancamento: item(l),
    auditoria: lerAuditoria(db, "lancamento", id, { ...ROTULOS_LANCAMENTO, animalCodigo: "Animal" }),
  };
}

// Forma do corpo (para validar a edição e montar a auditoria).
const forma = (l) => ({
  id: l.id,
  origem: l.origem,
  tipo: l.tipo,
  categoria: l.categoria,
  descricao: l.descricao,
  valorCentavos: l.valor_centavos,
  dataCompetencia: l.data_competencia,
  status: l.status,
  dataPagamento: l.data_pagamento,
  formaPagamento: l.forma_pagamento,
  contraparte: l.contraparte,
  loteId: l.lote_id,
  animalId: l.animal_id,
  animalCodigo: l.animal_codigo,
  observacao: l.observacao,
});

function contexto(db, modo, hoje, atual = null) {
  return {
    categorias: categoriasLancamentoComExtras(db),
    modo,
    hoje,
    atual,
    lote: (id) => db.prepare("SELECT id, nome, status FROM lotes WHERE id = ?").get(id) ?? null,
    animal: (codigo) => db.prepare("SELECT id, codigo, status FROM animais WHERE codigo = ?").get(codigo) ?? null,
  };
}

const paraAuditoria = (v) => Object.fromEntries(CAMPOS_AUDITORIA.map((k) => [k, v[k] ?? null]));

// POST /api/financeiro/lancamentos. Devolve { ok: true, id } ou { ok: false, erros }.
export function criarLancamento(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarLancamento(entrada, contexto(db, "criar", hoje));
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO lancamentos (tipo, categoria, descricao, valor_centavos, data_competencia, origem, movimentacao_id, animal_id, lote_id, entrada_id,
                                  status, data_pagamento, forma_pagamento, contraparte, observacao, venda_id, usuario, registrado_em)
         VALUES (:tipo, :categoria, :descricao, :valor, :data, 'manual', NULL, :animal, :lote, NULL,
                 :status, :pagamento, :forma, :contraparte, :obs, NULL, :usuario, :agora)`,
      )
      .run({
        tipo: v.tipo,
        categoria: v.categoria,
        descricao: v.descricao,
        valor: v.valorCentavos,
        data: v.dataCompetencia,
        animal: v.animalId,
        lote: v.loteId,
        status: v.status,
        pagamento: v.dataPagamento,
        forma: v.formaPagamento,
        contraparte: v.contraparte,
        obs: v.observacao,
        usuario,
        agora,
      });
    const id = Number(lastInsertRowid);
    gravarAuditoria(db, { entidade: "lancamento", acao: "criado", registroId: id, mudancas: mudancasCriacao(CAMPOS_AUDITORIA, paraAuditoria(v)), agora, usuario });
    return { ok: true, id, tipo: v.tipo, valorCentavos: v.valorCentavos };
  });
}

// PUT /api/financeiro/lancamentos/:id. Devolve null, { ok: true, id, alterado } ou { ok: false, erros }.
export function editarLancamento(db, id, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const l = buscar(db, id);
  if (!l) return null;
  const atual = forma(l);
  const r = validarLancamento(entrada, contexto(db, "editar", hoje, atual));
  if (!r.ok) return r;
  const v = r.valores;
  const mudancas = mudancasEdicao(CAMPOS_AUDITORIA, paraAuditoria(atual), paraAuditoria(v));
  if (mudancas.length === 0) return { ok: true, id, alterado: false };
  return emTransacao(db, () => {
    db.prepare(
      `UPDATE lancamentos SET tipo = :tipo, categoria = :categoria, descricao = :descricao, valor_centavos = :valor, data_competencia = :data,
                              animal_id = :animal, lote_id = :lote, status = :status, data_pagamento = :pagamento, forma_pagamento = :forma,
                              contraparte = :contraparte, observacao = :obs
        WHERE id = :id`,
    ).run({
      id,
      tipo: v.tipo,
      categoria: v.categoria,
      descricao: v.descricao,
      valor: v.valorCentavos,
      data: v.dataCompetencia,
      animal: v.animalId,
      lote: v.loteId,
      status: v.status,
      pagamento: v.dataPagamento,
      forma: v.formaPagamento,
      contraparte: v.contraparte,
      obs: v.observacao,
    });
    gravarAuditoria(db, { entidade: "lancamento", acao: v.status === "cancelado" && atual.status !== "cancelado" ? "anulado" : "editado", registroId: id, mudancas, agora, usuario });
    return { ok: true, id, alterado: true, cancelado: v.status === "cancelado" && atual.status !== "cancelado" };
  });
}
