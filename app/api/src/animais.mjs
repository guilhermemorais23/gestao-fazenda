// Animais (Parte 3): lista, opções do formulário, ficha, cadastro e edição com auditoria.
// Toda consulta é parametrizada; filtros e corpo chegam validados por regras.mjs.
import {
  CATEGORIAS,
  ESPECIES,
  LIMITES,
  ORIGENS,
  ORIGENS_CADASTRO,
  ROTULOS_CAMPOS,
  SEXOS,
  STATUS_ANIMAL,
  CAMPOS_EDITAVEIS,
  diasEntre,
  gmd,
  hojeLocal,
  validarAnimal,
} from "./regras.mjs";

export const USUARIO_DEMO = "demo"; // até existir login (Parte 8)

const PREFIXO = { bovino: "BOI", ovino: "OVI", equino: "EQU" };
const RE_CODIGO = /^[A-Z]{3}-\d{3,6}$/;
const umaCasa = (n) => Math.round(n * 10) / 10;
const kg = (n) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`;
const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Busca sem diferenciar maiúsculas e acentos: "trovao" acha "Trovão".
export const semAcento = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const comFuncoes = new WeakSet();
function prepararFuncoes(db) {
  if (comFuncoes.has(db)) return;
  db.function("sem_acento", { deterministic: true }, (t) => (typeof t === "string" ? semAcento(t) : null));
  comFuncoes.add(db);
}
// % e _ do usuário viram texto (ESCAPE '\').
const padraoLike = (q) => `%${semAcento(q).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export function idsDeLotesELocais(db) {
  return {
    lotes: db.prepare("SELECT id FROM lotes").all().map((r) => r.id),
    locais: db.prepare("SELECT id FROM locais").all().map((r) => r.id),
  };
}

// ---------- Lista ----------

// Colunas da ordenação vêm só desta tabela (nunca do usuário). Sem peso vai sempre para o fim.
const ORDEM_SQL = {
  codigo: (d) => `a.codigo ${d}`,
  entrada: (d) => `a.data_entrada ${d}, a.codigo`,
  peso: (d) => `(p.peso_kg IS NULL), p.peso_kg ${d}, a.codigo`,
};
const DIR_SQL = { asc: "ASC", desc: "DESC" };

export function listarAnimais(db, f) {
  prepararFuncoes(db);
  const itens = db
    .prepare(
      `SELECT a.codigo, a.brinco, a.nome, a.especie, a.raca, a.sexo, a.categoria, a.lote_id, l.nome AS lote_nome,
              a.local_id, lo.nome AS local_nome, a.status, a.data_entrada, p.peso_kg, p.data AS data_pesagem
         FROM animais a
         LEFT JOIN lotes l ON l.id = a.lote_id
         LEFT JOIN locais lo ON lo.id = a.local_id
         LEFT JOIN pesagens p ON p.id = (SELECT p2.id FROM pesagens p2 WHERE p2.animal_id = a.id ORDER BY p2.data DESC, p2.id DESC LIMIT 1)
        WHERE (:status IS NULL OR a.status = :status)
          AND (:especie IS NULL OR a.especie = :especie)
          AND (:sexo IS NULL OR a.sexo = :sexo)
          AND (:categoria IS NULL OR a.categoria = :categoria)
          AND (:semLote = 0 OR a.lote_id IS NULL)
          AND (:lote IS NULL OR a.lote_id = :lote)
          AND (:local IS NULL OR a.local_id = :local)
          AND (:q IS NULL OR sem_acento(a.codigo) LIKE :q ESCAPE '\\'
                          OR sem_acento(a.brinco) LIKE :q ESCAPE '\\'
                          OR sem_acento(a.nome) LIKE :q ESCAPE '\\')
        ORDER BY ${ORDEM_SQL[f.ordem](DIR_SQL[f.dir])}`,
    )
    .all({
      status: f.status,
      especie: f.especie,
      sexo: f.sexo,
      categoria: f.categoria,
      semLote: f.semLote ? 1 : 0,
      lote: f.lote,
      local: f.local,
      q: f.q === null ? null : padraoLike(f.q),
    })
    .map((r) => ({
      codigo: r.codigo,
      brinco: r.brinco,
      nome: r.nome,
      especie: r.especie,
      raca: r.raca,
      sexo: r.sexo,
      categoria: r.categoria,
      loteId: r.lote_id,
      loteNome: r.lote_nome,
      localId: r.local_id,
      localNome: r.local_nome,
      status: r.status,
      dataEntrada: r.data_entrada,
      pesoAtualKg: r.peso_kg,
      dataUltimaPesagem: r.data_pesagem,
    }));
  return { total: itens.length, itens };
}

// ---------- Opções do formulário ----------

function proximoCodigo(db, especie) {
  const prefixo = PREFIXO[especie];
  const n = db
    .prepare("SELECT MAX(CAST(substr(codigo, 5) AS INTEGER)) AS n FROM animais WHERE codigo LIKE ? || '-%'")
    .get(prefixo).n;
  return `${prefixo}-${String((n ?? 0) + 1).padStart(3, "0")}`;
}

export function opcoesAnimais(db) {
  return {
    especies: ESPECIES.map((e) => ({ ...e })),
    sexos: SEXOS.map((s) => ({ ...s })),
    categoriasPorEspecie: CATEGORIAS,
    origens: ORIGENS_CADASTRO.map((valor) => ({ valor, rotulo: ORIGENS[valor] })),
    status: STATUS_ANIMAL.map((s) => ({ ...s })),
    lotes: db.prepare("SELECT id, nome, especie FROM lotes ORDER BY id").all().map((l) => ({ ...l })),
    locais: db.prepare("SELECT id, nome, tipo FROM locais WHERE tipo <> 'deposito' ORDER BY id").all().map((l) => ({ ...l })),
    proximoCodigo: Object.fromEntries(Object.keys(PREFIXO).map((e) => [e, proximoCodigo(db, e)])),
    limites: { ...LIMITES },
  };
}

// ---------- Ficha ----------

function buscarLinha(db, codigo) {
  if (typeof codigo !== "string" || !RE_CODIGO.test(codigo)) return null;
  return (
    db
      .prepare(
        `SELECT a.*, l.nome AS lote_nome, lo.nome AS local_nome, lo.tipo AS local_tipo,
                p.codigo AS pai_codigo, p.nome AS pai_nome, m.codigo AS mae_codigo, m.nome AS mae_nome
           FROM animais a
           LEFT JOIN lotes l ON l.id = a.lote_id
           LEFT JOIN locais lo ON lo.id = a.local_id
           LEFT JOIN animais p ON p.id = a.pai_id
           LEFT JOIN animais m ON m.id = a.mae_id
          WHERE a.codigo = ?`,
      )
      .get(codigo) ?? null
  );
}

// Meses completos entre duas datas "AAAA-MM-DD".
export function idadeMeses(nascimento, ate) {
  if (!nascimento || ate < nascimento) return null;
  const [y1, m1, d1] = nascimento.split("-").map(Number);
  const [y2, m2, d2] = ate.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}

function lerAuditoria(db, animalId) {
  return db
    .prepare("SELECT data_hora, acao, usuario, mudancas FROM auditoria WHERE entidade = 'animal' AND registro_id = ? ORDER BY id DESC")
    .all(animalId)
    .map((r) => ({
      dataHora: r.data_hora,
      acao: r.acao,
      usuario: r.usuario,
      mudancas: JSON.parse(r.mudancas).map((m) => ({ campo: m.campo, rotulo: ROTULOS_CAMPOS[m.campo] ?? m.campo, antes: m.antes, depois: m.depois })),
    }));
}

const TEXTO_SAIDA = { vendido: "Venda", morto: "Morte", baixado: "Baixa" };
const TIPO_SAIDA = { vendido: "venda", morto: "morte", baixado: "baixa" };

export function fichaAnimal(db, codigo, hoje) {
  const a = buscarLinha(db, codigo);
  if (!a) return null;

  const filhos = db
    .prepare("SELECT codigo, nome, sexo, nascimento FROM animais WHERE pai_id = :id OR mae_id = :id ORDER BY nascimento, codigo")
    .all({ id: a.id })
    .map((f) => ({ codigo: f.codigo, nome: f.nome, sexo: f.sexo, nascimento: f.nascimento }));

  const brutas = db.prepare("SELECT id, data, peso_kg, tipo FROM pesagens WHERE animal_id = ? ORDER BY data, id").all(a.id);
  const pesagens = brutas.map((p, i) => {
    const ant = brutas[i - 1];
    return {
      data: p.data,
      pesoKg: p.peso_kg,
      tipo: p.tipo,
      diasDesdeAnterior: ant ? diasEntre(ant.data, p.data) : null,
      ganhoKg: ant ? umaCasa(p.peso_kg - ant.peso_kg) : null,
      // Spec 7.2: só com duas pesagens válidas e intervalo positivo.
      gmdDesdeAnterior: ant ? gmd(ant.peso_kg, ant.data, p.peso_kg, p.data) : null,
    };
  });
  const ultima = pesagens.at(-1) ?? null;

  // Custo de aquisição: a despesa da compra dividida pelos animais da mesma compra.
  let custoAquisicaoCentavos = null;
  if (a.compra_lancamento_id) {
    const c = db
      .prepare(
        "SELECT l.valor_centavos AS valor, (SELECT COUNT(*) FROM animais x WHERE x.compra_lancamento_id = l.id) AS n FROM lancamentos l WHERE l.id = ?",
      )
      .get(a.compra_lancamento_id);
    if (c && c.n > 0) custoAquisicaoCentavos = Math.round(c.valor / c.n);
  }
  const venda =
    a.status === "vendido"
      ? db.prepare("SELECT valor_centavos FROM lancamentos WHERE animal_id = ? AND origem = 'venda_animal'").get(a.id)
      : undefined;

  const ondeEntrou = [a.lote_nome ? `lote ${a.lote_nome}` : "sem lote", a.local_nome].filter(Boolean).join(", ");
  const movimentacoes = [
    {
      data: a.data_entrada,
      tipo: "entrada",
      texto: `Entrada (${ORIGENS[a.origem_entrada]}): ${ondeEntrou}`,
      loteNome: a.lote_nome,
      localNome: a.local_nome,
      valorCentavos: custoAquisicaoCentavos,
    },
  ];
  if (a.data_saida) {
    const valor = venda?.valor_centavos ?? null;
    movimentacoes.push({
      data: a.data_saida,
      tipo: "saida",
      texto: `${TEXTO_SAIDA[a.status]}${a.motivo_saida ? `: ${a.motivo_saida}` : ""}${valor !== null ? ` (${reais(valor)})` : ""}`,
      loteNome: a.lote_nome,
      localNome: a.local_nome,
      valorCentavos: valor,
    });
  }

  const auditoria = lerAuditoria(db, a.id);

  // Linha do tempo (spec 5.4), do mais novo para o mais antigo; no mesmo dia:
  // alteração, saída, pesagem (mais nova primeiro), entrada.
  const eventos = [
    { data: a.data_entrada, ordem: 3, seq: 0, tipo: "entrada", texto: movimentacoes[0].texto },
    ...pesagens.map((p, i) => ({
      data: p.data,
      ordem: 2,
      seq: i,
      tipo: "pesagem",
      texto:
        `Pesagem: ${kg(p.pesoKg)}` +
        (p.gmdDesdeAnterior !== null
          ? ` (GMD ${p.gmdDesdeAnterior.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg/dia)`
          : p.tipo === "entrada"
            ? " (peso de entrada)"
            : ""),
    })),
  ];
  if (a.data_saida) eventos.push({ data: a.data_saida, ordem: 1, seq: 0, tipo: TIPO_SAIDA[a.status], texto: movimentacoes[1].texto });
  auditoria.forEach((r, i) =>
    eventos.push({
      data: hojeLocal(new Date(r.dataHora)),
      ordem: 0,
      seq: auditoria.length - i,
      tipo: "alteracao",
      texto: r.acao === "criado" ? "Cadastro criado" : `Cadastro alterado: ${r.mudancas.map((m) => m.rotulo).join(", ")}`,
    }),
  );
  eventos.sort((x, y) => y.data.localeCompare(x.data) || x.ordem - y.ordem || y.seq - x.seq);

  return {
    animal: {
      codigo: a.codigo,
      brinco: a.brinco,
      nome: a.nome,
      especie: a.especie,
      raca: a.raca,
      sexo: a.sexo,
      categoria: a.categoria,
      nascimento: a.nascimento,
      nascimentoEstimado: a.nascimento_estimado === 1,
      idadeMeses: idadeMeses(a.nascimento, a.data_saida ?? hoje),
      origem: a.origem_entrada,
      origemRotulo: ORIGENS[a.origem_entrada],
      dataEntrada: a.data_entrada,
      loteId: a.lote_id,
      loteNome: a.lote_nome,
      localId: a.local_id,
      localNome: a.local_nome,
      localTipo: a.local_tipo,
      status: a.status,
      dataSaida: a.data_saida,
      motivoSaida: a.motivo_saida,
      observacoes: a.observacoes,
      pai: a.pai_codigo ? { codigo: a.pai_codigo, nome: a.pai_nome } : null,
      mae: a.mae_codigo ? { codigo: a.mae_codigo, nome: a.mae_nome } : null,
      filhos,
    },
    pesagens,
    pesoAtualKg: ultima?.pesoKg ?? null,
    gmdUltimo: ultima?.gmdDesdeAnterior ?? null,
    custoAquisicaoCentavos,
    movimentacoes,
    linhaDoTempo: eventos.map(({ data, tipo, texto }) => ({ data, tipo, texto })),
    auditoria,
  };
}

// ---------- Cadastro e edição ----------

function contexto(db, modo, hoje, atual = null) {
  return {
    modo,
    hoje,
    atual,
    lotes: db.prepare("SELECT id, nome, especie FROM lotes").all().map((l) => ({ ...l })),
    locais: db.prepare("SELECT id, nome, tipo FROM locais").all().map((l) => ({ ...l })),
    brincoEmUso: (brinco, excetoId) =>
      db.prepare("SELECT codigo FROM animais WHERE brinco = ? AND (? IS NULL OR id <> ?)").get(brinco, excetoId, excetoId)?.codigo ?? null,
    buscarAnimal: (codigo) => {
      const r = db.prepare("SELECT id, codigo, especie, sexo, nascimento FROM animais WHERE codigo = ?").get(codigo);
      return r ? { ...r } : null;
    },
    filhos: atual
      ? db
          .prepare("SELECT codigo, nascimento, CASE WHEN pai_id = :id THEN 'pai' ELSE 'mae' END AS papel FROM animais WHERE pai_id = :id OR mae_id = :id")
          .all({ id: atual.id })
          .map((f) => ({ ...f }))
      : [],
    ultimaPesagem: atual ? db.prepare("SELECT MAX(data) AS d FROM pesagens WHERE animal_id = ?").get(atual.id).d : null,
  };
}

// Linha do banco -> forma do corpo JSON (a mesma que a validação e a auditoria usam).
function formaDoCorpo(a) {
  return {
    id: a.id,
    codigo: a.codigo,
    especie: a.especie,
    origem: a.origem_entrada,
    dataEntrada: a.data_entrada,
    loteId: a.lote_id,
    localId: a.local_id,
    brinco: a.brinco,
    nome: a.nome,
    raca: a.raca,
    sexo: a.sexo,
    categoria: a.categoria,
    nascimento: a.nascimento,
    nascimentoEstimado: a.nascimento_estimado === 1,
    paiCodigo: a.pai_codigo,
    maeCodigo: a.mae_codigo,
    observacoes: a.observacoes,
    status: a.status,
    dataSaida: a.data_saida,
    motivoSaida: a.motivo_saida,
  };
}

const ORDEM_AUDITORIA = Object.keys(ROTULOS_CAMPOS);

function gravarAuditoria(db, { acao, animalId, mudancas, agora, usuario }) {
  db.prepare("INSERT INTO auditoria (data_hora, usuario, acao, entidade, registro_id, mudancas) VALUES (?, ?, ?, 'animal', ?, ?)").run(
    agora,
    usuario,
    acao,
    animalId,
    JSON.stringify(mudancas),
  );
}

function emTransacao(db, fn) {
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

// Devolve { ok: true, codigo } ou { ok: false, erros }.
export function criarAnimal(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarAnimal(entrada, contexto(db, "criar", hoje));
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const codigo = proximoCodigo(db, v.especie);
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO animais (codigo, brinco, nome, especie, raca, sexo, categoria, nascimento, nascimento_estimado,
                              data_entrada, origem_entrada, status, data_saida, motivo_saida, lote_id, local_id,
                              pai_id, mae_id, observacoes, compra_lancamento_id)
         VALUES (:codigo, :brinco, :nome, :especie, :raca, :sexo, :categoria, :nascimento, :estimado,
                 :entrada, :origem, 'ativo', NULL, NULL, :lote, :local, :pai, :mae, :obs, NULL)`,
      )
      .run({
        codigo,
        brinco: v.brinco,
        nome: v.nome,
        especie: v.especie,
        raca: v.raca,
        sexo: v.sexo,
        categoria: v.categoria,
        nascimento: v.nascimento,
        estimado: v.nascimentoEstimado ? 1 : 0,
        entrada: v.dataEntrada,
        origem: v.origem,
        lote: v.loteId,
        local: v.localId,
        pai: r.pai?.id ?? null,
        mae: r.mae?.id ?? null,
        obs: v.observacoes,
      });
    const id = Number(lastInsertRowid);
    // Peso de entrada é uma pesagem de verdade (spec 7 e 29), no dia da entrada.
    if (v.pesoEntradaKg !== null) {
      db.prepare("INSERT INTO pesagens (animal_id, data, peso_kg, tipo) VALUES (?, ?, ?, 'entrada')").run(id, v.dataEntrada, v.pesoEntradaKg);
    }
    const mudancas = ORDEM_AUDITORIA.filter((k) => v[k] !== null && v[k] !== undefined).map((campo) => ({ campo, antes: null, depois: v[campo] }));
    gravarAuditoria(db, { acao: "criado", animalId: id, mudancas, agora, usuario });
    return { ok: true, codigo };
  });
}

// Devolve null (não existe), { ok: true, codigo, alterado } ou { ok: false, erros }.
export function editarAnimal(db, codigo, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const linha = buscarLinha(db, codigo);
  if (!linha) return null;
  const atual = formaDoCorpo(linha);
  const r = validarAnimal(entrada, contexto(db, "editar", hoje, atual));
  if (!r.ok) return r;
  const v = r.valores;
  // Só os campos que mudaram de verdade entram na auditoria (D3).
  const mudancas = CAMPOS_EDITAVEIS.filter((k) => v[k] !== atual[k]).map((campo) => ({ campo, antes: atual[campo], depois: v[campo] }));
  if (mudancas.length === 0) return { ok: true, codigo: atual.codigo, alterado: false };
  const paiId = v.paiCodigo === atual.paiCodigo ? linha.pai_id : (r.pai?.id ?? null);
  const maeId = v.maeCodigo === atual.maeCodigo ? linha.mae_id : (r.mae?.id ?? null);
  return emTransacao(db, () => {
    db.prepare(
      `UPDATE animais SET brinco = :brinco, nome = :nome, raca = :raca, sexo = :sexo, categoria = :categoria,
                          nascimento = :nascimento, nascimento_estimado = :estimado, pai_id = :pai, mae_id = :mae,
                          observacoes = :obs, status = :status, data_saida = :saida, motivo_saida = :motivo
        WHERE id = :id`,
    ).run({
      id: atual.id,
      brinco: v.brinco,
      nome: v.nome,
      raca: v.raca,
      sexo: v.sexo,
      categoria: v.categoria,
      nascimento: v.nascimento,
      estimado: v.nascimentoEstimado ? 1 : 0,
      pai: paiId,
      mae: maeId,
      obs: v.observacoes,
      status: v.status,
      saida: v.dataSaida,
      motivo: v.motivoSaida,
    });
    gravarAuditoria(db, { acao: "editado", animalId: atual.id, mudancas, agora, usuario });
    return { ok: true, codigo: atual.codigo, alterado: true };
  });
}

