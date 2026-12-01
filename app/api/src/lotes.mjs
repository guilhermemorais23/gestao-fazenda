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

// GMD médio do lote = média do último GMD válido dos animais ativos com duas pesagens (spec 7.2).
function gmdMedio(gmds) {
  const v = Object.values(gmds).filter((g) => g !== null);
  return { gmdMedioKgDia: v.length ? Math.round((v.reduce((t, g) => t + g, 0) / v.length) * 1000) / 1000 : null, animaisComGmd: v.length };
}

// Lista: além dos dados do lote, o GMD médio e o custo consolidado estimado (custoDoLote, o
// mesmo do detalhe e do Financeiro). O perfil Campo recebe o custo como null (semDinheiro).
export function listarLotesCompleto(db) {
  const ativos = db.prepare("SELECT id FROM animais WHERE lote_id = ? AND status = 'ativo'");
  const itens = db
    .prepare(`${SQL_LOTES} ORDER BY l.id`)
    .all()
    .map((r) => {
      const l = item(r);
      const g = gmdMedio(ultimoGmdPorAnimal(db, ativos.all(l.id).map((a) => a.id)));
      return { ...l, ...g, custoTotalCentavos: custoDoLote(db, l.id).totalCentavos };
    });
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
  const { gmdMedioKgDia, animaisComGmd } = gmdMedio(gmds);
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
      animaisComGmd,
      ultimaPesagem: ultimaData ? { data: ultimaData, animais: linhas.filter((a) => a.dataUltimaPesagem === ultimaData).length } : null,
    },
    lancamentos,
    consumo: { totalKg: Math.round(produtos.reduce((t, p) => t + p.kg, 0) * 10) / 10, produtos },
    // Parte 6: custo dos fornecimentos ao lote (custo médio móvel de cada consumo, D1).
    custoAlimentacao: custoAlimentacaoDoLote(db, id),
    // Parte 7 (spec 13.6): custo consolidado estimado do lote.
    custoConsolidado: custoDoLote(db, id),
    pesagens: pesagensDoLote(db, id),
    movimentacoes: movimentacoesDoLote(db, id),
    auditoria: lerAuditoria(db, "lote", id, ROTULOS_LOTE),
  };
}

// Pesagens válidas dos animais que estão hoje no lote, por dia: quantos foram pesados e o peso
// médio daquele dia (para o gráfico de linha e a tabela da ficha do lote).
function pesagensDoLote(db, id) {
  return db
    .prepare(
      `SELECT p.data, COUNT(*) AS n, SUM(CAST(ROUND(p.peso_kg * 10) AS INTEGER)) AS decimos
         FROM pesagens p JOIN animais a ON a.id = p.animal_id
        WHERE a.lote_id = ? AND a.status = 'ativo' AND p.anulada_em IS NULL
        GROUP BY p.data ORDER BY p.data`,
    )
    .all(id)
    .map((r) => ({ data: r.data, animais: r.n, pesoMedioKg: Math.round(r.decimos / r.n) / 10 }));
}

const MAX_CODIGOS = 12;

// Movimentações do lote, da mais nova para a mais antiga: entradas na fazenda direto no lote,
// transferências (entrou, saiu ou o lote mudou de local, D2) agrupadas por data/origem/destino,
// e saídas do rebanho (venda, morte, baixa) dos animais que estavam no lote.
function movimentacoesDoLote(db, id) {
  const lista = (s) => {
    const codigos = s ? s.split(",").sort() : [];
    return { codigos: codigos.slice(0, MAX_CODIGOS), maisCodigos: Math.max(0, codigos.length - MAX_CODIGOS) };
  };
  const entradas = db
    .prepare(
      `SELECT e.id, e.tipo, e.data, COUNT(a.id) AS n, GROUP_CONCAT(a.codigo) AS codigos
         FROM entradas e LEFT JOIN animais a ON a.entrada_id = e.id
        WHERE e.lote_id = ? GROUP BY e.id`,
    )
    .all(id)
    .map((e) => ({ tipo: "entrada", data: e.data, entradaId: e.id, entradaTipo: e.tipo, animais: e.n, ...lista(e.codigos), origem: null, destino: null, motivo: null, usuario: null }));
  const transferencias = db
    .prepare(
      `SELECT m.data, m.lote_origem_id, lo.nome AS lote_origem, m.local_origem_id, so.nome AS local_origem,
              m.lote_destino_id, ld.nome AS lote_destino, m.local_destino_id, sd.nome AS local_destino,
              m.motivo, m.usuario, COUNT(*) AS n, GROUP_CONCAT(a.codigo) AS codigos, MAX(m.id) AS ultimo
         FROM movimentacoes_animal m
         JOIN animais a ON a.id = m.animal_id
         LEFT JOIN lotes lo ON lo.id = m.lote_origem_id
         LEFT JOIN locais so ON so.id = m.local_origem_id
         LEFT JOIN lotes ld ON ld.id = m.lote_destino_id
         LEFT JOIN locais sd ON sd.id = m.local_destino_id
        WHERE m.lote_origem_id = ? OR m.lote_destino_id = ?
        GROUP BY m.data, m.lote_origem_id, m.local_origem_id, m.lote_destino_id, m.local_destino_id, m.motivo, m.usuario, m.registrado_em`,
    )
    .all(id, id)
    .sort((x, y) => y.ultimo - x.ultimo)
    .map((m) => ({
      tipo: m.lote_origem_id === m.lote_destino_id ? "local" : m.lote_destino_id === id ? "chegada" : "partida",
      data: m.data,
      animais: m.n,
      ...lista(m.codigos),
      origem: { loteId: m.lote_origem_id, loteNome: m.lote_origem, localId: m.local_origem_id, localNome: m.local_origem },
      destino: { loteId: m.lote_destino_id, loteNome: m.lote_destino, localId: m.local_destino_id, localNome: m.local_destino },
      motivo: m.motivo,
      usuario: m.usuario,
    }));
  const saidas = db
    .prepare(
      `SELECT a.status, a.data_saida, COUNT(*) AS n, GROUP_CONCAT(a.codigo) AS codigos
         FROM animais a WHERE a.lote_id = ? AND a.status <> 'ativo' AND a.data_saida IS NOT NULL
        GROUP BY a.status, a.data_saida`,
    )
    .all(id)
    .map((a) => ({ tipo: "saida", data: a.data_saida, statusSaida: a.status, animais: a.n, ...lista(a.codigos), origem: null, destino: null, motivo: null, usuario: null }));
  // Mais nova primeiro; no mesmo dia, saída > transferência (já da mais nova) > entrada.
  const peso = { saida: 0, entrada: 2 };
  return [...saidas, ...transferencias, ...entradas].sort((x, y) => (x.data === y.data ? (peso[x.tipo] ?? 1) - (peso[y.tipo] ?? 1) : x.data < y.data ? 1 : -1));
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
