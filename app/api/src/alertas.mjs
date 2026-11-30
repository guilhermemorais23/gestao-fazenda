// Alertas (Parte 8, spec 18): lista com status novo → visto → resolvido.
// Os calculados (atividade atrasada, despesa acima do limite, animal sem pesagem) são sincronizados
// ao abrir a lista (D3), nunca dentro do Dashboard. Cada um tem chave única: não abre duas vezes.
import { emTransacao, gravarAuditoria } from "./auditoria.mjs";
import { dataBR, diasEntre, somarDias } from "./regras.mjs";
import { REGRAS_ALERTA, STATUS_ALERTA, TIPOS_ALERTA, validarStatusAlerta } from "./regras-manejo.mjs";

const rotulo = (lista, v) => lista.find((x) => x.valor === v)?.rotulo ?? v;
const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function sincronizarAlertas(db, hoje) {
  return emTransacao(db, () => {
    let novos = 0;
    const inserir = db.prepare(
      `INSERT OR IGNORE INTO alertas (tipo, titulo, status, data_prevista, criado_em, animal_id, lote_id, tarefa_id, chave)
       VALUES (:tipo, :titulo, 'novo', :prevista, :hoje, :animal, :lote, :tarefa, :chave)`,
    );
    // Atividade pendente com data passada.
    for (const t of db
      .prepare("SELECT t.id, t.titulo, t.data, t.lote_id, t.animal_id, f.nome FROM tarefas t LEFT JOIN funcionarios f ON f.id = t.responsavel_id WHERE t.status = 'pendente' AND t.data < ?")
      .all(hoje)) {
      novos += inserir.run({
        tipo: "atividade",
        titulo: `Atividade atrasada: ${t.titulo}${t.nome ? ` (${t.nome})` : ""}`.slice(0, 200),
        prevista: t.data,
        hoje,
        animal: t.animal_id,
        lote: t.lote_id,
        tarefa: t.id,
        chave: `atividade:${t.id}`,
      }).changes;
    }
    // Despesas do mês (competência, sem canceladas) acima do limite demonstrativo.
    const mes = hoje.slice(0, 7);
    const despesas = db
      .prepare("SELECT COALESCE(SUM(valor_centavos), 0) AS v FROM lancamentos WHERE tipo = 'despesa' AND status <> 'cancelado' AND substr(data_competencia, 1, 7) = ?")
      .get(mes).v;
    if (despesas > REGRAS_ALERTA.limiteDespesaMesCentavos) {
      novos += inserir.run({
        tipo: "despesa_limite",
        titulo: `Despesas de ${mes.slice(5, 7)}/${mes.slice(0, 4)} passaram do limite de ${reais(REGRAS_ALERTA.limiteDespesaMesCentavos)}`,
        prevista: null,
        hoje,
        animal: null,
        lote: null,
        tarefa: null,
        chave: `despesa_limite:${mes}`,
      }).changes;
    }
    // Animal ativo sem pesagem válida há mais de N dias, sem alerta aberto dele.
    const limite = somarDias(hoje, -REGRAS_ALERTA.diasSemPesagem);
    for (const a of db
      .prepare(
        `SELECT a.id, a.codigo, a.data_entrada, (SELECT MAX(p.data) FROM pesagens p WHERE p.animal_id = a.id AND p.anulada_em IS NULL) AS ultima
           FROM animais a
          WHERE a.status = 'ativo'
            AND NOT EXISTS (SELECT 1 FROM alertas al WHERE al.tipo = 'sem_pesagem' AND al.animal_id = a.id AND al.status <> 'resolvido')`,
      )
      .all()) {
      if ((a.ultima ?? a.data_entrada) < limite) {
        novos += inserir.run({
          tipo: "sem_pesagem",
          titulo: `${a.codigo} sem pesagem há mais de ${REGRAS_ALERTA.diasSemPesagem} dias`,
          prevista: null,
          hoje,
          animal: a.id,
          lote: null,
          tarefa: null,
          chave: `sem_pesagem:${a.id}:${a.ultima ?? "nunca"}`,
        }).changes;
      }
    }
    // Pesou de novo, vendeu ou morreu: o alerta de pesagem aberto se resolve.
    const resolvidos = db
      .prepare(
        `UPDATE alertas SET status = 'resolvido', atualizado_em = :hoje, atualizado_por = 'sistema'
          WHERE tipo = 'sem_pesagem' AND status <> 'resolvido' AND animal_id IN (
                SELECT a.id FROM animais a
                 WHERE a.status <> 'ativo'
                    OR (SELECT MAX(p.data) FROM pesagens p WHERE p.animal_id = a.id AND p.anulada_em IS NULL) >= :limite)`,
      )
      .run({ hoje, limite }).changes;
    return { novos, resolvidos };
  });
}

function link(a) {
  if (a.tipo === "estoque_minimo" && a.produto_id) return { href: `/estoque/produtos/${a.produto_id}`, rotulo: "Abrir o produto" };
  if (a.tarefa_id) return { href: "/manejo/atividades", rotulo: "Abrir as atividades" };
  if (a.evento_sanitario_id) return { href: `/manejo/sanidade/${a.evento_sanitario_id}`, rotulo: "Abrir o manejo" };
  if (a.tipo === "parto" || a.evento_reprodutivo_id) return { href: "/manejo/reproducao", rotulo: "Abrir a reprodução" };
  if (a.tipo === "despesa_limite") return { href: "/financeiro?periodo=30&tipo=despesa", rotulo: "Abrir as despesas" };
  if (a.animal_codigo) return { href: `/animais/${encodeURIComponent(a.animal_codigo)}`, rotulo: `Abrir ${a.animal_codigo}` };
  if (a.lote_id) return { href: `/lotes/${a.lote_id}`, rotulo: "Abrir o lote" };
  return null;
}

const SQL = `
  SELECT al.*, l.nome AS lote_nome, an.codigo AS animal_codigo, p.nome AS produto_nome
    FROM alertas al
    LEFT JOIN lotes l ON l.id = al.lote_id
    LEFT JOIN animais an ON an.id = al.animal_id
    LEFT JOIN produtos p ON p.id = al.produto_id`;

const item = (a, hoje) => ({
  id: a.id,
  tipo: a.tipo,
  tipoRotulo: rotulo(TIPOS_ALERTA, a.tipo),
  titulo: a.titulo,
  status: a.status,
  dataPrevista: a.data_prevista,
  diasParaPrazo: a.data_prevista ? diasEntre(hoje, a.data_prevista) : null,
  criadoEm: a.criado_em,
  loteNome: a.lote_nome,
  animalCodigo: a.animal_codigo,
  produtoNome: a.produto_nome,
  automatico: a.tipo === "estoque_minimo",
  atualizadoEm: a.atualizado_em,
  atualizadoPor: a.atualizado_por,
  link: link(a),
});

/** filtros = { status: "abertos"|"todos"|novo|visto|resolvido, tipo }. Sincroniza antes de listar. */
export function listarAlertas(db, filtros, hoje, { sincronizar = true, permitido = () => true } = {}) {
  if (sincronizar) sincronizarAlertas(db, hoje);
  const todos = db.prepare(`${SQL} ORDER BY CASE al.status WHEN 'novo' THEN 0 WHEN 'visto' THEN 1 ELSE 2 END, al.data_prevista IS NULL, al.data_prevista, al.id DESC`).all().map((a) => item(a, hoje)).filter(permitido);
  const contagem = Object.fromEntries(STATUS_ALERTA.map((s) => [s.valor, todos.filter((a) => a.status === s.valor).length]));
  const alertas = todos.filter(
    (a) => (filtros.status === "todos" || (filtros.status === "abertos" ? a.status !== "resolvido" : a.status === filtros.status)) && (!filtros.tipo || a.tipo === filtros.tipo),
  );
  return { hoje, filtros, contagem, tipos: TIPOS_ALERTA, status: STATUS_ALERTA, regras: REGRAS_ALERTA, alertas };
}

export function mudarStatusAlerta(db, id, entrada, { hoje, agora, usuario }) {
  const a = db.prepare("SELECT id, tipo, status, titulo FROM alertas WHERE id = ?").get(id);
  if (!a) return null;
  const r = validarStatusAlerta(entrada, a);
  if (!r.ok) return r;
  return emTransacao(db, () => {
    db.prepare("UPDATE alertas SET status = ?, atualizado_em = ?, atualizado_por = ? WHERE id = ?").run(r.valores.status, agora, usuario, id);
    gravarAuditoria(db, { entidade: "alerta", acao: "editado", registroId: id, mudancas: [{ campo: "status", antes: a.status, depois: r.valores.status }], agora, usuario });
    return { ok: true, id, alerta: item(db.prepare(`${SQL} WHERE al.id = ?`).get(id), hoje) };
  });
}

export const tituloPrazo = (a) => (a.dataPrevista ? `${a.titulo} · ${dataBR(a.dataPrevista)}` : a.titulo);
