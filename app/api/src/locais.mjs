// Locais (Parte 4): lista com ocupação, detalhe, cadastro e edição com auditoria.
// O local nunca é apagado; com animais ativos (ou lote ativo) não pode ser desativado.
import { ROTULOS_LOCAL, STATUS_LOCAL, TIPOS_LOCAL, validarLocal } from "./regras.mjs";
import { USUARIO_DEMO, chaveNome, emTransacao, gravarAuditoria, lerAuditoria, mudancasCriacao, mudancasEdicao } from "./auditoria.mjs";

const TIPO = Object.fromEntries(TIPOS_LOCAL.map((t) => [t.valor, t]));
const CAMPOS = Object.keys(ROTULOS_LOCAL);

const SQL_LOCAIS = `
  SELECT lo.*, (SELECT COUNT(*) FROM animais a WHERE a.local_id = lo.id AND a.status = 'ativo') AS n
    FROM locais lo`;

function lotesAtivosPorLocal(db) {
  const mapa = new Map();
  for (const l of db.prepare("SELECT id, nome, local_id FROM lotes WHERE status = 'ativo' AND local_id IS NOT NULL ORDER BY id").all()) {
    if (!mapa.has(l.local_id)) mapa.set(l.local_id, []);
    mapa.get(l.local_id).push({ id: l.id, nome: l.nome });
  }
  return mapa;
}

function item(r, lotes) {
  return {
    id: r.id,
    nome: r.nome,
    tipo: r.tipo,
    tipoRotulo: TIPO[r.tipo].rotulo,
    recebeAnimal: TIPO[r.tipo].recebeAnimal,
    capacidade: r.capacidade,
    areaHa: r.area_ha,
    status: r.status,
    observacoes: r.observacoes,
    animais: r.n,
    lotes: lotes.get(r.id) ?? [],
    acimaDaCapacidade: r.capacidade !== null && r.n > r.capacidade,
  };
}

export function listarLocais(db) {
  const lotes = lotesAtivosPorLocal(db);
  const itens = db.prepare(`${SQL_LOCAIS} ORDER BY lo.id`).all().map((r) => item(r, lotes));
  return {
    total: itens.length,
    itens,
    tipos: TIPOS_LOCAL.map((t) => ({ ...t })),
    status: STATUS_LOCAL.map((s) => ({ ...s })),
  };
}

export function detalheLocal(db, id) {
  const r = db.prepare(`${SQL_LOCAIS} WHERE lo.id = ?`).get(id);
  if (!r) return null;
  return { local: item(r, lotesAtivosPorLocal(db)), auditoria: lerAuditoria(db, "local", id, ROTULOS_LOCAL) };
}

function contexto(db, modo, atual = null) {
  return {
    modo,
    atual,
    nomeEmUso: (nome, excetoId) =>
      db
        .prepare("SELECT id, nome FROM locais")
        .all()
        .find((l) => l.id !== excetoId && chaveNome(l.nome) === chaveNome(nome))?.nome ?? null,
    animaisAtivos: atual ? db.prepare("SELECT COUNT(*) AS n FROM animais WHERE local_id = ? AND status = 'ativo'").get(atual.id).n : 0,
    lotesAtivos: atual ? db.prepare("SELECT nome FROM lotes WHERE local_id = ? AND status = 'ativo' ORDER BY id").all(atual.id).map((l) => l.nome) : [],
  };
}

const forma = (r) => ({
  id: r.id,
  nome: r.nome,
  tipo: r.tipo,
  capacidade: r.capacidade,
  areaHa: r.area_ha,
  status: r.status,
  observacoes: r.observacoes,
});

const parametros = (v) => ({ nome: v.nome, tipo: v.tipo, cap: v.capacidade, area: v.areaHa, status: v.status, obs: v.observacoes });

// Devolve { ok: true, id } ou { ok: false, erros }.
export function criarLocal(db, entrada, { agora, usuario = USUARIO_DEMO }) {
  const r = validarLocal(entrada, contexto(db, "criar"));
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare("INSERT INTO locais (nome, tipo, capacidade, area_ha, status, observacoes) VALUES (:nome, :tipo, :cap, :area, :status, :obs)")
      .run(parametros(v));
    const id = Number(lastInsertRowid);
    gravarAuditoria(db, { entidade: "local", acao: "criado", registroId: id, mudancas: mudancasCriacao(CAMPOS, v), agora, usuario });
    return { ok: true, id };
  });
}

// Devolve null (não existe), { ok: true, id } ou { ok: false, erros }.
export function editarLocal(db, id, entrada, { agora, usuario = USUARIO_DEMO }) {
  const linha = db.prepare("SELECT * FROM locais WHERE id = ?").get(id);
  if (!linha) return null;
  const atual = forma(linha);
  const r = validarLocal(entrada, contexto(db, "editar", atual));
  if (!r.ok) return r;
  const v = r.valores;
  const mudancas = mudancasEdicao(CAMPOS, atual, v);
  if (mudancas.length === 0) return { ok: true, id };
  return emTransacao(db, () => {
    db.prepare("UPDATE locais SET nome = :nome, tipo = :tipo, capacidade = :cap, area_ha = :area, status = :status, observacoes = :obs WHERE id = :id").run({
      id,
      ...parametros(v),
    });
    gravarAuditoria(db, { entidade: "local", acao: "editado", registroId: id, mudancas, agora, usuario });
    return { ok: true, id };
  });
}
