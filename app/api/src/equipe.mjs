// Equipe, atividades e ponto simplificado (Parte 8, spec 16). Funcionário nunca é apagado.
import { emTransacao, gravarAuditoria, lerAuditoria, mudancasCriacao, mudancasEdicao } from "./auditoria.mjs";
import { somarDias } from "./regras.mjs";
import { animalPorCodigo } from "./manejo.mjs";
import {
  LIMITES_FUNCIONARIO,
  LIMITES_TAREFA,
  PERFIS_FUNCIONARIO,
  ROTULOS_FUNCIONARIO,
  TIPOS_TAREFA,
  minutosTrabalhados,
  validarFuncionario,
  validarPonto,
  validarTarefa,
} from "./regras-manejo.mjs";

const rotulo = (lista, v) => lista.find((x) => x.valor === v)?.rotulo ?? v;
const CAMPOS_FUNC = Object.keys(ROTULOS_FUNCIONARIO);

const linhaFunc = (f) => ({
  id: f.id,
  nome: f.nome,
  funcao: f.funcao,
  telefone: f.telefone,
  email: f.email,
  perfil: f.perfil,
  perfilRotulo: rotulo(PERFIS_FUNCIONARIO, f.perfil),
  status: f.status,
  admissao: f.admissao,
  observacoes: f.observacoes,
});

const funcionarioPorId = (db, id) => {
  const f = db.prepare("SELECT * FROM funcionarios WHERE id = ?").get(id);
  return f ? linhaFunc(f) : null;
};

// Ponto da semana (7 dias até hoje): horas por funcionário.
function pontoDoPeriodo(db, inicio, fim, funcionarioId = null) {
  return db
    .prepare(
      `SELECT p.id, p.funcionario_id, p.data, p.entrada, p.saida, p.observacao, f.nome
         FROM ponto p JOIN funcionarios f ON f.id = p.funcionario_id
        WHERE p.data BETWEEN :inicio AND :fim ${funcionarioId ? "AND p.funcionario_id = :f" : ""}
        ORDER BY p.data DESC, f.nome`,
    )
    .all(funcionarioId ? { inicio, fim, f: funcionarioId } : { inicio, fim })
    .map((p) => ({ id: p.id, funcionarioId: p.funcionario_id, nome: p.nome, data: p.data, entrada: p.entrada, saida: p.saida, minutos: minutosTrabalhados(p.entrada, p.saida), observacao: p.observacao }));
}

export function listarEquipe(db, hoje) {
  const funcionarios = db.prepare("SELECT * FROM funcionarios ORDER BY status, nome").all().map(linhaFunc);
  const inicio = somarDias(hoje, -6);
  const ponto = pontoDoPeriodo(db, inicio, hoje);
  const pendentes = db.prepare("SELECT responsavel_id AS id, COUNT(*) AS n FROM tarefas WHERE status = 'pendente' GROUP BY responsavel_id").all();
  const porFunc = new Map(pendentes.map((p) => [p.id, p.n]));
  return {
    hoje,
    periodoPonto: { inicio, fim: hoje },
    funcionarios: funcionarios.map((f) => {
      const meus = ponto.filter((p) => p.funcionarioId === f.id);
      const hojeReg = meus.find((p) => p.data === hoje) ?? null;
      return {
        ...f,
        atividadesPendentes: porFunc.get(f.id) ?? 0,
        minutosSemana: meus.reduce((s, p) => s + (p.minutos ?? 0), 0),
        diasSemana: meus.length,
        pontoHoje: hojeReg ? { entrada: hojeReg.entrada, saida: hojeReg.saida } : null,
      };
    }),
    perfis: PERFIS_FUNCIONARIO,
    limites: LIMITES_FUNCIONARIO,
    nota: "Ponto demonstrativo: horas = saída − entrada, sem intervalo, banco de horas ou regra trabalhista.",
  };
}

export function detalheFuncionario(db, id, hoje) {
  const f = funcionarioPorId(db, id);
  if (!f) return null;
  const inicio = somarDias(hoje, -30);
  const ponto = pontoDoPeriodo(db, inicio, hoje, id);
  return {
    funcionario: f,
    usuario: db.prepare("SELECT login, perfil FROM usuarios WHERE funcionario_id = ?").get(id) ?? null,
    ponto: { inicio, fim: hoje, registros: ponto, minutos: ponto.reduce((s, p) => s + (p.minutos ?? 0), 0) },
    atividades: listarTarefas(db, { responsavelId: id }, hoje).atividades,
    auditoria: lerAuditoria(db, "funcionario", id, ROTULOS_FUNCIONARIO),
  };
}

export function criarFuncionario(db, entrada, { hoje, agora, usuario }) {
  const r = validarFuncionario(entrada, { modo: "criar", hoje });
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare("INSERT INTO funcionarios (nome, funcao, telefone, email, perfil, status, admissao, observacoes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(v.nome, v.funcao, v.telefone, v.email, v.perfil, v.status, v.admissao, v.observacoes);
    const id = Number(lastInsertRowid);
    gravarAuditoria(db, { entidade: "funcionario", acao: "criado", registroId: id, mudancas: mudancasCriacao(CAMPOS_FUNC, v), agora, usuario });
    return { ok: true, id };
  });
}

export function editarFuncionario(db, id, entrada, { hoje, agora, usuario }) {
  const atual = funcionarioPorId(db, id);
  if (!atual) return null;
  const forma = Object.fromEntries(CAMPOS_FUNC.map((k) => [k, atual[k]]));
  const r = validarFuncionario(entrada, { modo: "editar", hoje, atual: forma });
  if (!r.ok) return r;
  const v = r.valores;
  const mudancas = mudancasEdicao(CAMPOS_FUNC, forma, v);
  if (mudancas.length === 0) return { ok: true, id, alterado: false };
  return emTransacao(db, () => {
    db.prepare("UPDATE funcionarios SET nome = ?, funcao = ?, telefone = ?, email = ?, perfil = ?, status = ?, admissao = ?, observacoes = ? WHERE id = ?").run(
      v.nome,
      v.funcao,
      v.telefone,
      v.email,
      v.perfil,
      v.status,
      v.admissao,
      v.observacoes,
      id,
    );
    gravarAuditoria(db, { entidade: "funcionario", acao: "editado", registroId: id, mudancas, agora, usuario });
    return { ok: true, id, alterado: true };
  });
}

// ---------- Atividades ----------

const SQL_TAREFA = `
  SELECT t.*, f.nome AS responsavel_nome, a.codigo AS animal_codigo, l.nome AS lote_nome, lc.nome AS local_nome
    FROM tarefas t
    LEFT JOIN funcionarios f ON f.id = t.responsavel_id
    LEFT JOIN animais a ON a.id = t.animal_id
    LEFT JOIN lotes l ON l.id = t.lote_id
    LEFT JOIN locais lc ON lc.id = t.local_id`;

const itemTarefa = (t, hoje) => ({
  id: t.id,
  titulo: t.titulo,
  tipo: t.tipo,
  tipoRotulo: rotulo(TIPOS_TAREFA, t.tipo),
  data: t.data,
  hora: t.hora,
  responsavelId: t.responsavel_id,
  responsavelNome: t.responsavel_nome,
  animalCodigo: t.animal_codigo,
  loteId: t.lote_id,
  loteNome: t.lote_nome,
  localId: t.local_id,
  localNome: t.local_nome,
  descricao: t.descricao,
  status: t.status,
  atrasada: t.status === "pendente" && t.data < hoje,
  concluidaEm: t.concluida_em,
  concluidaPor: t.concluida_por,
});

export function listarTarefas(db, { status = null, responsavelId = null } = {}, hoje) {
  const onde = [];
  const p = {};
  if (status) {
    onde.push("t.status = :status");
    p.status = status;
  }
  if (responsavelId) {
    onde.push("t.responsavel_id = :resp");
    p.resp = responsavelId;
  }
  const itens = db
    .prepare(`${SQL_TAREFA} ${onde.length ? `WHERE ${onde.join(" AND ")}` : ""} ORDER BY t.status DESC, CASE WHEN t.status = 'pendente' THEN t.data END, t.data DESC, t.hora, t.id`)
    .all(p)
    .map((t) => itemTarefa(t, hoje));
  return {
    hoje,
    resumo: {
      pendentes: itens.filter((t) => t.status === "pendente").length,
      atrasadas: itens.filter((t) => t.atrasada).length,
      hoje: itens.filter((t) => t.status === "pendente" && t.data === hoje).length,
      concluidas: itens.filter((t) => t.status === "concluida").length,
    },
    atividades: itens,
  };
}

export function opcoesTarefas(db, hoje) {
  return {
    hoje,
    tipos: TIPOS_TAREFA,
    funcionarios: db.prepare("SELECT id, nome, funcao FROM funcionarios WHERE status = 'ativo' ORDER BY nome").all().map((f) => ({ id: f.id, nome: f.nome, funcao: f.funcao })),
    lotes: db.prepare("SELECT id, nome FROM lotes WHERE status = 'ativo' ORDER BY nome").all().map((l) => ({ id: l.id, nome: l.nome })),
    locais: db.prepare("SELECT id, nome FROM locais WHERE status = 'ativo' ORDER BY nome").all().map((l) => ({ id: l.id, nome: l.nome })),
    limites: LIMITES_TAREFA,
  };
}

const ROTULOS_TAREFA = { titulo: "Título", tipo: "Tipo", data: "Data", hora: "Hora", responsavel: "Responsável", status: "Status", alvo: "Animal/lote/local" };

export function criarTarefa(db, entrada, { hoje, agora, usuario }) {
  const r = validarTarefa(entrada, {
    hoje,
    funcionario: (id) => funcionarioPorId(db, id),
    animal: (c) => animalPorCodigo(db, c),
    lote: (id) => db.prepare("SELECT id, nome, status FROM lotes WHERE id = ?").get(id) ?? null,
    local: (id) => db.prepare("SELECT id, nome, status FROM locais WHERE id = ?").get(id) ?? null,
  });
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO tarefas (titulo, tipo, data, hora, responsavel_id, animal_id, lote_id, local_id, descricao, status, usuario, registrado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendente', ?, ?)`,
      )
      .run(v.titulo, v.tipo, v.data, v.hora, v.responsavelId, v.animalId, v.loteId, v.localId, v.descricao, usuario, agora);
    const id = Number(lastInsertRowid);
    const t = itemTarefa(db.prepare(`${SQL_TAREFA} WHERE t.id = ?`).get(id), hoje);
    gravarAuditoria(db, {
      entidade: "tarefa",
      acao: "criado",
      registroId: id,
      mudancas: [
        { campo: "titulo", antes: null, depois: t.titulo },
        { campo: "tipo", antes: null, depois: t.tipoRotulo },
        { campo: "data", antes: null, depois: t.data },
        { campo: "responsavel", antes: null, depois: t.responsavelNome },
      ],
      agora,
      usuario,
    });
    return { ok: true, id };
  });
}

/** Concluir (ou reabrir) a atividade. O alerta de atividade atrasada se resolve junto. */
export function mudarStatusTarefa(db, id, entrada, { hoje, agora, usuario }) {
  const t = db.prepare("SELECT id, status, data FROM tarefas WHERE id = ?").get(id);
  if (!t) return null;
  const aceitos = new Set(["status"]);
  const extras = Object.keys(entrada).filter((k) => !aceitos.has(k));
  if (extras.length) return { ok: false, erros: { [extras[0].slice(0, 40)]: "Campo não reconhecido." } };
  if (!["pendente", "concluida"].includes(entrada.status)) return { ok: false, erros: { status: "Status inválido: pendente ou concluida." } };
  if (entrada.status === t.status) return { ok: false, erros: { status: entrada.status === "concluida" ? "A atividade já está concluída." : "A atividade já está pendente." } };
  return emTransacao(db, () => {
    const concluir = entrada.status === "concluida";
    db.prepare("UPDATE tarefas SET status = ?, concluida_em = ?, concluida_por = ? WHERE id = ?").run(entrada.status, concluir ? agora : null, concluir ? usuario : null, id);
    if (concluir) db.prepare("UPDATE alertas SET status = 'resolvido', atualizado_em = ?, atualizado_por = ? WHERE tarefa_id = ? AND status <> 'resolvido'").run(agora, usuario, id);
    gravarAuditoria(db, { entidade: "tarefa", acao: "editado", registroId: id, mudancas: [{ campo: "status", antes: t.status, depois: entrada.status }], agora, usuario });
    return { ok: true, id, atrasada: !concluir && t.data < hoje };
  });
}

export function detalheTarefa(db, id, hoje) {
  const t = db.prepare(`${SQL_TAREFA} WHERE t.id = ?`).get(id);
  return t ? { atividade: itemTarefa(t, hoje), auditoria: lerAuditoria(db, "tarefa", id, ROTULOS_TAREFA) } : null;
}

// ---------- Ponto ----------

/** proprio = id do funcionário do usuário logado (registra só o próprio ponto) ou null (admin). */
export function registrarPonto(db, entrada, { hoje, agora, usuario, proprio = null }) {
  const r = validarPonto(entrada, {
    hoje,
    proprio,
    funcionario: (id) => funcionarioPorId(db, id),
    registro: (f, data) => db.prepare("SELECT id, entrada, saida FROM ponto WHERE funcionario_id = ? AND data = ?").get(f, data) ?? null,
  });
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    let id = v.atualId;
    let antes = null;
    if (id) {
      antes = db.prepare("SELECT entrada, saida FROM ponto WHERE id = ?").get(id);
      db.prepare("UPDATE ponto SET entrada = ?, saida = ?, observacao = COALESCE(?, observacao), usuario = ? WHERE id = ?").run(v.entrada, v.saida, v.observacao, usuario, id);
    } else {
      id = Number(db.prepare("INSERT INTO ponto (funcionario_id, data, entrada, saida, observacao, usuario) VALUES (?, ?, ?, ?, ?, ?)").run(v.funcionarioId, v.data, v.entrada, v.saida, v.observacao, usuario).lastInsertRowid);
    }
    const mudancas = [
      { campo: "entrada", antes: antes?.entrada ?? null, depois: v.entrada },
      { campo: "saida", antes: antes?.saida ?? null, depois: v.saida },
    ].filter((m) => m.antes !== m.depois);
    if (mudancas.length) gravarAuditoria(db, { entidade: "ponto", acao: antes ? "editado" : "criado", registroId: id, mudancas: [{ campo: "dia", antes: null, depois: `${v.funcionarioId}:${v.data}` }, ...mudancas], agora, usuario });
    return { ok: true, id, minutos: minutosTrabalhados(v.entrada, v.saida) };
  });
}
