// Compras e fornecedores (Parte 7, spec 14). As compras já nascem nas telas próprias: entrada de
// animal (Parte 5) e entrada de estoque (Parte 6), cada uma com UMA despesa. Aqui elas aparecem
// juntas, com o fornecedor. O fornecedor das compras é texto; o cadastro liga pelo nome.
import { categoriasFornecedorComExtras } from "./categorias.mjs";
import { intervaloPeriodo } from "./regras.mjs";
import { CATEGORIAS_FORNECEDOR, LIMITES_FORNECEDOR, ROTULOS_FORNECEDOR, STATUS_LANCAMENTO, validarFornecedor } from "./regras-financeiro.mjs";
import { USUARIO_DEMO, chaveNome, emTransacao, gravarAuditoria, lerAuditoria, mudancasCriacao, mudancasEdicao } from "./auditoria.mjs";

const ROTULO_CATEGORIA = Object.fromEntries(CATEGORIAS_FORNECEDOR.map((c) => [c.valor, c.rotulo]));
const ROTULO_STATUS = Object.fromEntries(STATUS_LANCAMENTO.map((s) => [s.valor, s.rotulo]));
const CAMPOS = Object.keys(ROTULOS_FORNECEDOR);

// Todas as compras (mais nova primeiro): animais e estoque, com a despesa de cada uma.
function todasAsCompras(db) {
  const animais = db
    .prepare(
      `SELECT e.id, e.data, e.especie, e.fornecedor, e.documento, e.valor_total_centavos AS valor,
              (SELECT COUNT(*) FROM animais a WHERE a.entrada_id = e.id) AS n, lo.nome AS lote_nome,
              l.id AS lancamento_id, l.status
         FROM entradas e
         LEFT JOIN lotes lo ON lo.id = e.lote_id
         LEFT JOIN lancamentos l ON l.entrada_id = e.id
        WHERE e.tipo = 'compra'`,
    )
    .all()
    .map((e) => ({
      tipo: "animais",
      id: `animais-${e.id}`,
      data: e.data,
      descricao: `${e.n === 1 ? "1 animal" : `${e.n} animais`} (${e.especie === "bovino" ? "bovinos" : e.especie === "ovino" ? "ovinos" : "equinos"})${e.lote_nome ? ` para o lote ${e.lote_nome}` : ""}`,
      fornecedor: e.fornecedor,
      documento: e.documento,
      valorCentavos: e.valor,
      lancamentoId: e.lancamento_id,
      status: e.status,
      statusRotulo: e.status ? ROTULO_STATUS[e.status] : null,
      href: `/entradas/${e.id}`,
    }));
  const estoque = db
    .prepare(
      `SELECT m.id, m.data, m.quantidade, m.custo_centavos AS valor, m.fornecedor, m.documento, p.id AS produto_id, p.nome, p.unidade,
              l.id AS lancamento_id, l.status
         FROM movimentacoes_estoque m
         JOIN produtos p ON p.id = m.produto_id
         LEFT JOIN lancamentos l ON l.movimentacao_id = m.id
        WHERE m.tipo = 'entrada'`,
    )
    .all()
    .map((m) => ({
      tipo: "estoque",
      id: `estoque-${m.id}`,
      data: m.data,
      descricao: `${(Math.round(m.quantidade * 10) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${m.unidade === "kg" ? "kg" : m.quantidade === 1 ? m.unidade : `${m.unidade}s`} de ${m.nome}`,
      fornecedor: m.fornecedor,
      documento: m.documento,
      valorCentavos: m.valor,
      lancamentoId: m.lancamento_id,
      status: m.status,
      statusRotulo: m.status ? ROTULO_STATUS[m.status] : null,
      href: `/estoque/produtos/${m.produto_id}`,
    }));
  return [...animais, ...estoque].sort((a, b) => b.data.localeCompare(a.data) || a.id.localeCompare(b.id));
}

function mapaFornecedores(db) {
  return new Map(db.prepare("SELECT id, nome FROM fornecedores").all().map((f) => [chaveNome(f.nome), f.id]));
}

// GET /api/compras?periodo=30|90|365|todos
export function listarCompras(db, periodo, hoje) {
  const p = periodo === "todos" ? { inicio: "0000-01-01", fim: "9999-12-31" } : intervaloPeriodo(hoje, periodo);
  const mapa = mapaFornecedores(db);
  const compras = todasAsCompras(db)
    .filter((c) => c.data >= p.inicio && c.data <= p.fim)
    .map((c) => ({ ...c, fornecedorId: c.fornecedor ? (mapa.get(chaveNome(c.fornecedor)) ?? null) : null }));
  const porFornecedor = new Map();
  for (const c of compras) {
    const k = c.fornecedor ?? "Sem fornecedor informado";
    const x = porFornecedor.get(k) ?? { fornecedor: k, fornecedorId: c.fornecedorId, compras: 0, valorCentavos: 0 };
    x.compras++;
    x.valorCentavos += c.valorCentavos;
    porFornecedor.set(k, x);
  }
  return {
    periodo: { dias: periodo === "todos" ? null : periodo, ...p, todos: periodo === "todos" },
    totais: {
      compras: compras.length,
      valorCentavos: compras.reduce((t, c) => t + c.valorCentavos, 0),
      animaisCentavos: compras.filter((c) => c.tipo === "animais").reduce((t, c) => t + c.valorCentavos, 0),
      estoqueCentavos: compras.filter((c) => c.tipo === "estoque").reduce((t, c) => t + c.valorCentavos, 0),
    },
    porFornecedor: [...porFornecedor.values()].sort((a, b) => b.valorCentavos - a.valorCentavos || a.fornecedor.localeCompare(b.fornecedor)),
    compras,
    fornecedores: listarFornecedores(db).itens,
  };
}

// ---------- Fornecedores ----------

const formaFornecedor = (f) => ({
  id: f.id,
  nome: f.nome,
  documento: f.documento,
  contato: f.contato,
  telefone: f.telefone,
  email: f.email,
  categoria: f.categoria,
  observacoes: f.observacoes,
  status: f.status,
});

export function listarFornecedores(db) {
  const compras = todasAsCompras(db);
  const itens = db
    .prepare("SELECT * FROM fornecedores ORDER BY status, nome")
    .all()
    .map((f) => {
      const chave = chaveNome(f.nome);
      const minhas = compras.filter((c) => c.fornecedor && chaveNome(c.fornecedor) === chave);
      return {
        ...formaFornecedor(f),
        categoriaRotulo: (ROTULO_CATEGORIA[f.categoria] ?? f.categoria),
        compras: minhas.length,
        comprasCentavos: minhas.reduce((t, c) => t + c.valorCentavos, 0),
        ultimaCompra: minhas[0]?.data ?? null,
      };
    });
  return { total: itens.length, itens };
}

export function opcoesFornecedores(db) {
  return { categorias: categoriasFornecedorComExtras(db), limites: { ...LIMITES_FORNECEDOR } };
}

export function detalheFornecedor(db, id) {
  const f = db.prepare("SELECT * FROM fornecedores WHERE id = ?").get(id);
  if (!f) return null;
  const chave = chaveNome(f.nome);
  const compras = todasAsCompras(db).filter((c) => c.fornecedor && chaveNome(c.fornecedor) === chave);
  // Outros lançamentos com o mesmo nome na contraparte (diesel, visita veterinária...).
  const lancamentos = db
    .prepare("SELECT id, tipo, categoria, descricao, valor_centavos, data_competencia, status, origem, contraparte FROM lancamentos WHERE contraparte IS NOT NULL ORDER BY data_competencia DESC, id DESC")
    .all()
    .filter((l) => chaveNome(l.contraparte) === chave)
    .map((l) => ({ id: l.id, tipo: l.tipo, categoria: l.categoria, descricao: l.descricao, valorCentavos: l.valor_centavos, data: l.data_competencia, status: l.status, statusRotulo: ROTULO_STATUS[l.status], origem: l.origem }));
  return {
    fornecedor: { ...formaFornecedor(f), categoriaRotulo: (ROTULO_CATEGORIA[f.categoria] ?? f.categoria) },
    compras,
    lancamentos,
    totais: {
      comprasCentavos: compras.reduce((t, c) => t + c.valorCentavos, 0),
      lancamentosCentavos: lancamentos.filter((l) => l.status !== "cancelado" && l.tipo === "despesa").reduce((t, l) => t + l.valorCentavos, 0),
    },
    auditoria: lerAuditoria(db, "fornecedor", id, ROTULOS_FORNECEDOR),
  };
}

function contexto(db, modo, atual = null) {
  return {
    categorias: categoriasFornecedorComExtras(db),
    modo,
    atual,
    nomeEmUso: (nome, excetoId) =>
      db
        .prepare("SELECT id, nome FROM fornecedores")
        .all()
        .find((f) => f.id !== excetoId && chaveNome(f.nome) === chaveNome(nome))?.nome ?? null,
  };
}

export function criarFornecedor(db, entrada, { agora, usuario = USUARIO_DEMO }) {
  const r = validarFornecedor(entrada, contexto(db, "criar"));
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO fornecedores (nome, documento, contato, telefone, email, categoria, observacoes, status)
         VALUES (:nome, :documento, :contato, :telefone, :email, :categoria, :observacoes, 'ativo')`,
      )
      .run({ nome: v.nome, documento: v.documento, contato: v.contato, telefone: v.telefone, email: v.email, categoria: v.categoria, observacoes: v.observacoes });
    const id = Number(lastInsertRowid);
    gravarAuditoria(db, { entidade: "fornecedor", acao: "criado", registroId: id, mudancas: mudancasCriacao(CAMPOS, v), agora, usuario });
    return { ok: true, id };
  });
}

export function editarFornecedor(db, id, entrada, { agora, usuario = USUARIO_DEMO }) {
  const f = db.prepare("SELECT * FROM fornecedores WHERE id = ?").get(id);
  if (!f) return null;
  const atual = formaFornecedor(f);
  const r = validarFornecedor(entrada, contexto(db, "editar", atual));
  if (!r.ok) return r;
  const v = r.valores;
  const mudancas = mudancasEdicao(CAMPOS, atual, v);
  if (mudancas.length === 0) return { ok: true, id, alterado: false };
  return emTransacao(db, () => {
    db.prepare(
      `UPDATE fornecedores SET nome = :nome, documento = :documento, contato = :contato, telefone = :telefone, email = :email,
                               categoria = :categoria, observacoes = :observacoes, status = :status WHERE id = :id`,
    ).run({ id, nome: v.nome, documento: v.documento, contato: v.contato, telefone: v.telefone, email: v.email, categoria: v.categoria, observacoes: v.observacoes, status: v.status });
    gravarAuditoria(db, { entidade: "fornecedor", acao: "editado", registroId: id, mudancas, agora, usuario });
    return { ok: true, id, alterado: true };
  });
}
