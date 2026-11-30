// Lotes (Parte 4): lista, detalhe, cadastro e edição com auditoria. O lote nunca é apagado:
// vazio, pode ser encerrado. Mudar o local do lote leva junto os animais ativos (D2).
import { ESPECIES, OBJETIVOS_LOTE, ROTULOS_LOTE, STATUS_LOTE, validarLote } from "./regras.mjs";
import { USUARIO_DEMO, chaveNome, emTransacao, gravarAuditoria, lerAuditoria, mudancasCriacao, mudancasEdicao } from "./auditoria.mjs";
import { avisoCapacidade, gravarMovimentacoes, ultimaDataDosAtivosDoLote } from "./movimentacoes.mjs";
import { SQL_ULTIMA_PESAGEM, ultimoGmdPorAnimal } from "./pesagens.mjs";
import { custoAlimentacaoDoLote } from "./estoque.mjs";
import { custoDoLote } from "./custos.mjs";

const RE_ID = /^[1-9]\d{0,8}$/;
const ROTULO_OBJETIVO = Object.fromEntries(OBJETIVOS_LOTE.map((o) => [o.valor, o.rotulo]));
const CAMPOS = Object.keys(ROTULOS_LOTE);

export const idDaRota = (x) => (typeof x === "string" && RE_ID.test(x) ? Number(x) : null);

// Peso médio = média da última pesagem válida de cada animal ativo (mesma conta do Dashboard).
const SQL_LOTES = `
  SELECT l.*, lo.nome AS local_nome,
         (SELECT COUNT(*) FROM animais a WHERE a.lote_id = l.id AND a.status = 'ativo') AS n,
         (SELECT COUNT(*) FROM animais a JOIN pesagens p ON p.id = ${SQL_ULTIMA_PESAGEM}
           WHERE a.lote_id = l.id AND a.status = 'ativo') AS pesados,
         (SELECT SUM(CAST(ROUND(p.peso_kg * 10) AS INTEGER)) FROM animais a
            JOIN pesagens p ON p.id = ${SQL_ULTIMA_PESAGEM}
           WHERE a.lote_id = l.id AND a.status = 'ativo') AS decimos
    FROM lotes l LEFT JOIN locais lo ON lo.id = l.local_id`;

function item(r) {
  return {
    id: r.id,
    nome: r.nome,
    especie: r.especie,
    objetivo: r.objetivo,
    objetivoRotulo: ROTULO_OBJETIVO[r.objetivo],
    dataFormacao: r.data_formacao,
    localId: r.local_id,
    localNome: r.local_nome,
    responsavel: r.responsavel,
    observacoes: r.observacoes,
    status: r.status,
    animais: r.n,
    pesoMedioKg: r.pesados ? Math.round(r.decimos / r.pesados) / 10 : null,
    animaisPesados: r.pesados,
  };
}

export function listarLotesCompleto(db) {
  const itens = db.prepare(`${SQL_LOTES} ORDER BY l.id`).all().map(item);
  return { total: itens.length, itens };
}

export function opcoesLotes(db) {
  return {
    especies: ESPECIES.map((e) => ({ ...e })),
    objetivos: OBJETIVOS_LOTE.map((o) => ({ ...o })),
    status: STATUS_LOTE.map((s) => ({ ...s })),
    locais: db.prepare("SELECT id, nome, tipo FROM locais WHERE tipo <> 'deposito' AND status = 'ativo' ORDER BY id").all().map((l) => ({ ...l })),
  };
}

export function detalheLote(db, id) {
  const r = db.prepare(`${SQL_LOTES} WHERE l.id = ?`).get(id);
  if (!r) return null;
  const lote = item(r);
  const animais = db
    .prepare(
      `SELECT a.id, a.codigo, a.brinco, a.nome, a.sexo, a.categoria, a.local_id, lo.nome AS local_nome, p.peso_kg, p.data AS data_pesagem
         FROM animais a
         LEFT JOIN locais lo ON lo.id = a.local_id
         LEFT JOIN pesagens p ON p.id = ${SQL_ULTIMA_PESAGEM}
        WHERE a.lote_id = ? AND a.status = 'ativo'
        ORDER BY a.codigo`,
    )
    .all(id);
  const gmds = ultimoGmdPorAnimal(db, animais.map((a) => a.id));
  const linhas = animais.map((a) => ({
    codigo: a.codigo,
    brinco: a.brinco,
    nome: a.nome,
    sexo: a.sexo,
    categoria: a.categoria,
    localId: a.local_id,
    localNome: a.local_nome,
    pesoAtualKg: a.peso_kg,
    dataUltimaPesagem: a.data_pesagem,
    gmdUltimo: gmds[a.id],
  }));
  // GMD médio = média do último GMD dos animais com duas pesagens válidas (spec 7.2).
  const comGmd = linhas.filter((a) => a.gmdUltimo !== null);
  const gmdMedioKgDia = comGmd.length ? Math.round((comGmd.reduce((t, a) => t + a.gmdUltimo, 0) / comGmd.length) * 1000) / 1000 : null;
  const ultimaData = linhas.reduce((m, a) => (a.dataUltimaPesagem && (!m || a.dataUltimaPesagem > m) ? a.dataUltimaPesagem : m), null);
  const lancamentos = db
    .prepare("SELECT id, data_competencia, tipo, categoria, descricao, valor_centavos, origem, status FROM lancamentos WHERE lote_id = ? ORDER BY data_competencia, id")
    .all(id)
    .map((l) => ({ id: l.id, data: l.data_competencia, tipo: l.tipo, categoria: l.categoria, descricao: l.descricao, valorCentavos: l.valor_centavos, origem: l.origem, status: l.status }));
  const produtos = db
    .prepare(
      `SELECT p.id, p.nome, SUM(m.quantidade) AS kg FROM movimentacoes_estoque m JOIN produtos p ON p.id = m.produto_id
        WHERE m.tipo = 'consumo' AND m.lote_id = ? GROUP BY p.id ORDER BY p.id`,
    )
    .all(id)
    .map((p) => ({ produtoId: p.id, nome: p.nome, kg: Math.round(p.kg * 10) / 10 }));
  return {
    lote,
    animais: linhas,
    resumo: {
      animais: lote.animais,
      pesoMedioKg: lote.pesoMedioKg,
      animaisPesados: lote.animaisPesados,
      gmdMedioKgDia,
      animaisComGmd: comGmd.length,
      ultimaPesagem: ultimaData ? { data: ultimaData, animais: linhas.filter((a) => a.dataUltimaPesagem === ultimaData).length } : null,
    },
    lancamentos,
    consumo: { totalKg: Math.round(produtos.reduce((t, p) => t + p.kg, 0) * 10) / 10, produtos },
    // Parte 6: custo dos fornecimentos ao lote (custo médio móvel de cada consumo, D1).
    custoAlimentacao: custoAlimentacaoDoLote(db, id),
    // Parte 7 (spec 13.6): custo consolidado estimado do lote.
    custoConsolidado: custoDoLote(db, id),
    auditoria: lerAuditoria(db, "lote", id, ROTULOS_LOTE),
  };
}

function contexto(db, modo, hoje, atual = null) {
  return {
    modo,
    hoje,
    atual,
    locais: db.prepare("SELECT id, nome, tipo, status FROM locais").all().map((l) => ({ ...l })),
    nomeEmUso: (nome, excetoId) =>
      db
        .prepare("SELECT id, nome FROM lotes")
        .all()
        .find((l) => l.id !== excetoId && chaveNome(l.nome) === chaveNome(nome))?.nome ?? null,
    animaisAtivos: atual ? db.prepare("SELECT COUNT(*) AS n FROM animais WHERE lote_id = ? AND status = 'ativo'").get(atual.id).n : 0,
    ultimaMovimentacao: atual ? ultimaDataDosAtivosDoLote(db, atual.id) : null,
  };
}

const forma = (r) => ({
  id: r.id,
  nome: r.nome,
  especie: r.especie,
  objetivo: r.objetivo,
  dataFormacao: r.data_formacao,
  localId: r.local_id,
  responsavel: r.responsavel,
  observacoes: r.observacoes,
  status: r.status,
});

// Devolve { ok: true, id } ou { ok: false, erros }.
export function criarLote(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarLote(entrada, contexto(db, "criar", hoje));
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO lotes (nome, especie, objetivo, data_formacao, local_id, responsavel, observacoes, status)
         VALUES (:nome, :especie, :objetivo, :data, :local, :resp, :obs, 'ativo')`,
      )
      .run({ nome: v.nome, especie: v.especie, objetivo: v.objetivo, data: v.dataFormacao, local: v.localId, resp: v.responsavel, obs: v.observacoes });
    const id = Number(lastInsertRowid);
    gravarAuditoria(db, { entidade: "lote", acao: "criado", registroId: id, mudancas: mudancasCriacao(CAMPOS, v), agora, usuario });
    return { ok: true, id };
  });
}

// Devolve null (não existe), { ok: true, id, movimentacoes, aviso } ou { ok: false, erros }.
// Com local novo, cada animal ativo do lote que não está nele ganha uma movimentação,
// na mesma transação da edição e da auditoria.
export function editarLote(db, id, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const linha = db.prepare("SELECT * FROM lotes WHERE id = ?").get(id);
  if (!linha) return null;
  const atual = forma(linha);
  const r = validarLote(entrada, contexto(db, "editar", hoje, atual));
  if (!r.ok) return r;
  const v = r.valores;
  const mudancas = mudancasEdicao(CAMPOS, atual, v);
  if (mudancas.length === 0) return { ok: true, id, movimentacoes: 0, aviso: null };
  return emTransacao(db, () => {
    db.prepare(
      `UPDATE lotes SET nome = :nome, objetivo = :objetivo, data_formacao = :data, local_id = :local,
                        responsavel = :resp, observacoes = :obs, status = :status
        WHERE id = :id`,
    ).run({ id, nome: v.nome, objetivo: v.objetivo, data: v.dataFormacao, local: v.localId, resp: v.responsavel, obs: v.observacoes, status: v.status });
    let itens = [];
    if (v.mudaLocal) {
      itens = db
        .prepare("SELECT id, local_id FROM animais WHERE lote_id = ? AND status = 'ativo' AND local_id IS NOT ? ORDER BY codigo")
        .all(id, v.localId)
        .map((a) => ({ animalId: a.id, loteOrigemId: id, localOrigemId: a.local_id, loteDestinoId: id, localDestinoId: v.localId }));
      gravarMovimentacoes(db, itens, { data: v.dataMudancaLocal, motivo: `Lote ${v.nome} mudou de local`, usuario, agora });
    }
    gravarAuditoria(db, { entidade: "lote", acao: "editado", registroId: id, mudancas, agora, usuario });
    return { ok: true, id, movimentacoes: itens.length, aviso: itens.length ? avisoCapacidade(db, [v.localId]) : null };
  });
}
