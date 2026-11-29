// Auditoria (spec 21) e transação, usadas por animais, lotes e locais.
// A tabela só cresce: quem, o quê, quando, qual registro e o antes/depois do que mudou.

export const USUARIO_DEMO = "demo"; // até existir login (Parte 8)

export function gravarAuditoria(db, { entidade, acao, registroId, mudancas, agora, usuario }) {
  db.prepare("INSERT INTO auditoria (data_hora, usuario, acao, entidade, registro_id, mudancas) VALUES (?, ?, ?, ?, ?, ?)").run(
    agora,
    usuario,
    acao,
    entidade,
    registroId,
    JSON.stringify(mudancas),
  );
}

// Do mais novo para o mais antigo. rotulos = { campo: "Rótulo" }.
export function lerAuditoria(db, entidade, registroId, rotulos) {
  return db
    .prepare("SELECT data_hora, acao, usuario, mudancas FROM auditoria WHERE entidade = ? AND registro_id = ? ORDER BY id DESC")
    .all(entidade, registroId)
    .map((r) => ({
      dataHora: r.data_hora,
      acao: r.acao,
      usuario: r.usuario,
      mudancas: JSON.parse(r.mudancas).map((m) => ({ campo: m.campo, rotulo: rotulos[m.campo] ?? m.campo, antes: m.antes, depois: m.depois })),
    }));
}

// Mudanças de um cadastro novo (só o que foi preenchido) ou de uma edição (só o que mudou).
export function mudancasCriacao(campos, v) {
  return campos.filter((k) => v[k] !== null && v[k] !== undefined).map((campo) => ({ campo, antes: null, depois: v[campo] }));
}
export function mudancasEdicao(campos, atual, v) {
  return campos.filter((k) => v[k] !== atual[k]).map((campo) => ({ campo, antes: atual[campo], depois: v[campo] }));
}

// Tudo ou nada: qualquer erro desfaz o que já foi gravado.
export function emTransacao(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (err) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw err;
  }
}

// Comparação de nomes sem maiúsculas, acentos e espaços nas pontas ("recria BOVINOS " = "Recria bovinos").
export const chaveNome = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
