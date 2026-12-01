// Pesagem manual (Parte 5): individual ou do lote, GMD, aviso de discrepância (D2) e anulação (D3).
// A pesagem nunca é apagada: anulada, sai do GMD, do peso atual e do Dashboard e continua na ficha.
// Toda consulta é parametrizada; o corpo chega conferido por regras.mjs.
import {
  ESPECIES,
  FAIXA_GMD,
  LIMITES_PESAGEM,
  PERIODOS,
  PESO_MAX_KG,
  TIPOS_PESAGEM,
  avisoDiscrepancia,
  dataBR,
  diasEntre,
  gmd,
  intervaloPeriodo,
  lerPeso,
  resumoDoGrupo,
  somarDias,
  validarAnulacao,
  validarPesagem,
} from "./regras.mjs";
import { USUARIO_DEMO, emTransacao, gravarAuditoria } from "./auditoria.mjs";
// Só funções (usadas na hora da consulta): o ciclo animais.mjs <-> pesagens.mjs não pesa.
import { padraoLike, prepararFuncoes } from "./animais.mjs";
import { REGRAS_ALERTA } from "./regras-manejo.mjs";

// Última pesagem VÁLIDA (não anulada) do animal "a": o peso atual em todo lugar.
export const SQL_ULTIMA_PESAGEM = `(SELECT p2.id FROM pesagens p2 WHERE p2.animal_id = a.id AND p2.anulada_em IS NULL ORDER BY p2.data DESC, p2.id DESC LIMIT 1)`;

const ROTULO_TIPO = Object.fromEntries(TIPOS_PESAGEM.map((t) => [t.valor, t.rotulo]));
const NOME_STATUS = { vendido: "vendido", morto: "morto", baixado: "baixado" };
const umaCasa = (n) => Math.round(n * 10) / 10;
const kg = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

const COLUNAS = `p.id, p.animal_id, p.data, p.peso_kg, p.tipo, p.equipamento, p.responsavel, p.observacao, p.origem_dado,
                 p.usuario, p.registrado_em, p.discrepancia_confirmada, p.anulada_em, p.anulada_motivo, p.anulada_por`;

// Linhas do banco (de um animal, em ordem de data e id) -> itens com GMD. O GMD liga cada
// pesagem válida à válida anterior (spec 7.2): a anulada não entra na conta e fica sem GMD.
function comGmd(linhas) {
  let ant = null;
  return linhas.map((p) => {
    const anulada = p.anulada_em !== null;
    const base = ant && !anulada;
    const item = {
      id: p.id,
      data: p.data,
      pesoKg: p.peso_kg,
      tipo: p.tipo,
      tipoRotulo: ROTULO_TIPO[p.tipo] ?? p.tipo,
      diasDesdeAnterior: base ? diasEntre(ant.data, p.data) : null,
      ganhoKg: base ? umaCasa(p.peso_kg - ant.peso_kg) : null,
      gmdDesdeAnterior: base ? gmd(ant.peso_kg, ant.data, p.peso_kg, p.data) : null,
      equipamento: p.equipamento,
      responsavel: p.responsavel,
      observacao: p.observacao,
      origemDado: p.origem_dado,
      usuario: p.usuario,
      registradoEm: p.registrado_em,
      discrepanciaConfirmada: p.discrepancia_confirmada === 1,
      anulada,
      anulacao: anulada ? { motivo: p.anulada_motivo, usuario: p.anulada_por, em: p.anulada_em } : null,
    };
    if (!anulada) ant = p;
    return item;
  });
}

// Histórico do animal para a ficha: todas (anuladas marcadas), do mais antigo para o mais novo.
export function historicoPesagens(db, animalId) {
  return comGmd(db.prepare(`SELECT ${COLUNAS} FROM pesagens p WHERE p.animal_id = ? ORDER BY p.data, p.id`).all(animalId));
}

// Último GMD válido de cada animal (para o lote): { animalId: gmd } só de quem tem 2 pesagens válidas.
export function ultimoGmdPorAnimal(db, animalIds) {
  const r = {};
  const ler = db.prepare("SELECT data, peso_kg FROM pesagens WHERE animal_id = ? AND anulada_em IS NULL ORDER BY data DESC, id DESC LIMIT 2");
  for (const id of animalIds) {
    const [atual, anterior] = ler.all(id);
    r[id] = atual && anterior ? gmd(anterior.peso_kg, anterior.data, atual.peso_kg, atual.data) : null;
  }
  return r;
}

export function opcoesPesagens(db, hoje) {
  return {
    hoje,
    tipos: TIPOS_PESAGEM.map((t) => ({ ...t })),
    tipoPadrao: "acompanhamento",
    especies: ESPECIES.map((e) => ({ ...e })),
    periodos: PERIODOS.map((p) => ({ ...p })),
    lotes: db
      .prepare(
        `SELECT l.id, l.nome, l.especie, (SELECT COUNT(*) FROM animais a WHERE a.lote_id = l.id AND a.status = 'ativo') AS animais
           FROM lotes l WHERE l.status = 'ativo' ORDER BY l.id`,
      )
      .all()
      .map((l) => ({ ...l })),
    limites: {
      itens: LIMITES_PESAGEM.itens,
      equipamento: LIMITES_PESAGEM.equipamento,
      responsavel: LIMITES_PESAGEM.responsavel,
      observacao: LIMITES_PESAGEM.observacao,
      motivoAnulacao: LIMITES_PESAGEM.motivoAnulacao,
      pesoMaxKgPorEspecie: { ...PESO_MAX_KG },
      faixaGmd: structuredClone(FAIXA_GMD),
    },
  };
}

export const POR_PAGINA_PADRAO = 20;
export const POR_PAGINA_MAX = 200;

// GET /api/pesagens. filtros = { periodo, especie, lote } já conferidos (validarFiltros).
// Lote = lote atual do animal. Anuladas vêm marcadas e não entram no resumo.
// Paginado NO BANCO: o resumo é uma agregação SQL (nenhuma linha vem para o JS) e a página
// traz só `porPagina` linhas (índice pesagens_data). O GMD de cada linha da página busca a
// pesagem válida anterior do animal pelo índice (animal_id, data) — também fora do período.
export function listarPesagens(db, filtros, hoje, { pagina = 1, porPagina = POR_PAGINA_PADRAO, q = null } = {}) {
  prepararFuncoes(db);
  const periodo = { dias: filtros.periodo, ...intervaloPeriodo(hoje, filtros.periodo) };
  // Busca (q): código, brinco ou nome do animal, sem diferenciar maiúsculas e acentos.
  const busca = `(:q IS NULL OR sem_acento(a.codigo) LIKE :q ESCAPE '\\'
                 OR sem_acento(a.brinco) LIKE :q ESCAPE '\\'
                 OR sem_acento(a.nome) LIKE :q ESCAPE '\\')`;
  const semEspecie = `FROM pesagens p JOIN animais a ON a.id = p.animal_id LEFT JOIN lotes l ON l.id = a.lote_id
       WHERE (:lote IS NULL OR a.lote_id = :lote) AND p.data >= :inicio AND p.data <= :fim AND ${busca}`;
  const onde = `${semEspecie} AND (:especie IS NULL OR a.especie = :especie)`;
  const base = { lote: filtros.lote, inicio: periodo.inicio, fim: periodo.fim, q: q ? padraoLike(q) : null };
  const params = { ...base, especie: filtros.especie };

  const r = db
    .prepare(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(p.anulada_em IS NULL), 0) AS validas,
              COUNT(DISTINCT CASE WHEN p.anulada_em IS NULL THEN p.animal_id END) AS animais,
              COALESCE(SUM(CASE WHEN p.anulada_em IS NULL THEN CAST(ROUND(p.peso_kg * 10) AS INTEGER) END), 0) AS decimos
         ${onde}`,
    )
    .get(params);

  // Abas da tela: quantas pesagens (anuladas inclusive, como a lista) de cada espécie com os
  // outros filtros.
  const porEspecie = Object.fromEntries(ESPECIES.map((e) => [e.valor, 0]));
  for (const x of db.prepare(`SELECT a.especie, COUNT(*) AS n ${semEspecie} GROUP BY a.especie`).all(base)) porEspecie[x.especie] = x.n;

  // GMD médio do período: média do GMD de cada pesagem válida do período que tem uma válida
  // anterior do mesmo animal com intervalo positivo (a mesma conta da coluna GMD).
  const g = db
    .prepare(
      `WITH v AS (
         SELECT p.id, p.animal_id, p.data, p.peso_kg,
                LAG(p.data) OVER w AS data_ant, LAG(p.peso_kg) OVER w AS peso_ant
           FROM pesagens p WHERE p.anulada_em IS NULL
         WINDOW w AS (PARTITION BY p.animal_id ORDER BY p.data, p.id))
       SELECT v.data, v.peso_kg, v.data_ant, v.peso_ant
         FROM v JOIN pesagens p ON p.id = v.id JOIN animais a ON a.id = p.animal_id LEFT JOIN lotes l ON l.id = a.lote_id
        WHERE v.data_ant IS NOT NULL AND (:lote IS NULL OR a.lote_id = :lote) AND p.data >= :inicio AND p.data <= :fim
          AND (:especie IS NULL OR a.especie = :especie) AND ${busca}`,
    )
    .all(params)
    .map((x) => gmd(x.peso_ant, x.data_ant, x.peso_kg, x.data))
    .filter((x) => x !== null);

  // Animais ativos (espécie e lote do filtro) sem pesagem válida há mais de N dias: a mesma
  // regra do alerta (sem pesagem nenhuma conta a data de entrada).
  const limite = somarDias(hoje, -REGRAS_ALERTA.diasSemPesagem);
  const sem = db
    .prepare(
      `SELECT COUNT(*) AS n FROM animais a
        WHERE a.status = 'ativo' AND (:especie IS NULL OR a.especie = :especie) AND (:lote IS NULL OR a.lote_id = :lote)
          AND COALESCE((SELECT MAX(p.data) FROM pesagens p WHERE p.animal_id = a.id AND p.anulada_em IS NULL), a.data_entrada) < :limite`,
    )
    .get({ especie: filtros.especie, lote: filtros.lote, limite });

  const paginas = Math.max(1, Math.ceil(r.total / porPagina));
  const atual = Math.min(Math.max(1, pagina), paginas);
  const linhas = db
    .prepare(
      `SELECT ${COLUNAS}, a.codigo, a.nome, a.brinco, a.raca, a.status AS animal_status, a.especie, a.lote_id, l.nome AS lote_nome
         ${onde}
        ORDER BY p.data DESC, p.id DESC LIMIT :limite OFFSET :desloca`,
    )
    .all({ ...params, limite: porPagina, desloca: (atual - 1) * porPagina });

  const anterior = db.prepare(
    `SELECT ${COLUNAS} FROM pesagens p
      WHERE p.animal_id = ? AND p.anulada_em IS NULL AND (p.data < ? OR (p.data = ? AND p.id < ?))
      ORDER BY p.data DESC, p.id DESC LIMIT 1`,
  );
  const itens = linhas.map((row) => {
    const ant = anterior.get(row.animal_id, row.data, row.data, row.id);
    const p = comGmd(ant ? [ant, row] : [row]).at(-1);
    return {
      ...p,
      // Peso da pesagem válida anterior (a base do GMD); a anulada não tem base.
      pesoAnteriorKg: ant && !p.anulada ? ant.peso_kg : null,
      codigo: row.codigo,
      animalNome: row.nome,
      brinco: row.brinco,
      raca: row.raca,
      animalStatus: row.animal_status,
      especie: row.especie,
      loteId: row.lote_id,
      loteNome: row.lote_nome,
    };
  });

  return {
    filtros: { periodo: filtros.periodo, especie: filtros.especie, lote: filtros.lote, q: q || null },
    periodo,
    total: r.total,
    truncado: false,
    pagina: atual,
    paginas,
    porPagina,
    resumo: {
      pesagens: r.validas,
      animais: r.animais,
      pesoMedioKg: r.validas ? Math.round(r.decimos / r.validas) / 10 : null,
      anuladas: r.total - r.validas,
      gmdMedioKgDia: g.length ? Math.round((g.reduce((x, y) => x + y, 0) / g.length) * 1000) / 1000 : null,
      pesagensComGmd: g.length,
      semPesagem: { dias: REGRAS_ALERTA.diasSemPesagem, animais: sem.n },
    },
    porEspecie,
    itens,
  };
}

// POST /api/pesagens. Tudo ou nada. Devolve:
// { ok: true, pesagens, quantidade } | { ok: false, erros, animais? } | { ok: false, precisaConfirmar: true, avisos }.
export function registrarPesagens(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarPesagem(entrada, { hoje });
  if (!r.ok) return r;
  const v = r.valores;

  const buscar = db.prepare("SELECT id, codigo, especie, status, data_entrada FROM animais WHERE codigo = ?");
  const noDia = db.prepare("SELECT peso_kg FROM pesagens WHERE animal_id = ? AND data = ? AND anulada_em IS NULL");
  const anterior = db.prepare("SELECT data, peso_kg FROM pesagens WHERE animal_id = ? AND data < ? AND anulada_em IS NULL ORDER BY data DESC, id DESC LIMIT 1");
  const seguinte = db.prepare("SELECT data, peso_kg FROM pesagens WHERE animal_id = ? AND data > ? AND anulada_em IS NULL ORDER BY data, id LIMIT 1");

  const porAnimal = {};
  const avisos = {};
  const itens = [];
  for (const it of v.itens) {
    const falha = (msg) => (porAnimal[it.codigo] = msg);
    const a = buscar.get(it.codigo);
    if (!a) {
      falha("Animal não encontrado.");
      continue;
    }
    if (a.status !== "ativo") {
      falha(`Está ${NOME_STATUS[a.status] ?? a.status}; só animal ativo é pesado.`);
      continue;
    }
    if (v.data < a.data_entrada) {
      falha(`Entrou em ${dataBR(a.data_entrada)}; a pesagem não pode ser antes da entrada.`);
      continue;
    }
    const mesmoDia = noDia.get(a.id, v.data);
    if (mesmoDia) {
      falha(`Já tem pesagem em ${dataBR(v.data)} (${kg(mesmoDia.peso_kg)} kg); para corrigir, anule a pesagem errada e lance de novo.`);
      continue;
    }
    const p = lerPeso(it.pesoKg, a.especie);
    if (p.erro) {
      falha(p.erro);
      continue;
    }
    const ant = anterior.get(a.id, v.data);
    const seg = seguinte.get(a.id, v.data);
    const aviso = avisoDiscrepancia(
      a.especie,
      { data: v.data, peso: p.kg },
      ant ? { data: ant.data, peso: ant.peso_kg } : null,
      seg ? { data: seg.data, peso: seg.peso_kg } : null,
    );
    if (aviso) avisos[a.codigo] = aviso;
    itens.push({
      animalId: a.id,
      codigo: a.codigo,
      pesoKg: p.kg,
      gmd: ant ? gmd(ant.peso_kg, ant.data, p.kg, v.data) : null,
      discrepancia: aviso !== null,
    });
  }
  if (Object.keys(porAnimal).length) {
    return { ok: false, erros: { itens: resumoDoGrupo(porAnimal) }, animais: porAnimal };
  }
  // D2: peso fora da faixa só grava depois que a pessoa confirma.
  if (Object.keys(avisos).length && !v.confirmar) return { ok: false, precisaConfirmar: true, avisos };

  const inserir = db.prepare(
    `INSERT INTO pesagens (animal_id, data, peso_kg, tipo, equipamento, responsavel, observacao, origem_dado, usuario, registrado_em, discrepancia_confirmada)
     VALUES (:animal, :data, :peso, :tipo, :equipamento, :responsavel, :observacao, 'manual', :usuario, :agora, :disc)`,
  );
  const gravadas = emTransacao(db, () =>
    itens.map((it) => {
      const { lastInsertRowid } = inserir.run({
        animal: it.animalId,
        data: v.data,
        peso: it.pesoKg,
        tipo: v.tipo,
        equipamento: v.equipamento,
        responsavel: v.responsavel,
        observacao: v.observacao,
        usuario,
        agora,
        disc: it.discrepancia ? 1 : 0,
      });
      return { id: Number(lastInsertRowid), codigo: it.codigo, data: v.data, pesoKg: it.pesoKg, gmdDesdeAnterior: it.gmd, discrepanciaConfirmada: it.discrepancia };
    }),
  );
  return { ok: true, pesagens: gravadas, quantidade: gravadas.length };
}

// POST /api/pesagens/:id/anular (D3). Devolve null (não existe), { ok: true, id, codigo },
// { ok: false, erros } (corpo) ou { ok: false, conflito } (já anulada / animal não ativo).
export function anularPesagem(db, id, entrada, { agora, usuario = USUARIO_DEMO }) {
  const p = db
    .prepare("SELECT p.id, p.data, p.peso_kg, p.anulada_em, a.codigo, a.status FROM pesagens p JOIN animais a ON a.id = p.animal_id WHERE p.id = ?")
    .get(id);
  if (!p) return null;
  const r = validarAnulacao(entrada);
  if (!r.ok) return r;
  if (p.anulada_em !== null) return { ok: false, conflito: "Esta pesagem já foi anulada." };
  if (p.status !== "ativo") {
    return { ok: false, conflito: `${p.codigo} está ${NOME_STATUS[p.status] ?? p.status}: a pesagem faz parte do histórico da saída e não é anulada.` };
  }
  return emTransacao(db, () => {
    const { changes } = db
      .prepare("UPDATE pesagens SET anulada_em = :agora, anulada_motivo = :motivo, anulada_por = :usuario WHERE id = :id AND anulada_em IS NULL")
      .run({ id, agora, motivo: r.valores.motivo, usuario });
    if (changes !== 1) throw new Error(`anular pesagem ${id}: nada foi alterado`);
    gravarAuditoria(db, {
      entidade: "pesagem",
      acao: "anulado",
      registroId: id,
      mudancas: [
        { campo: "anulada", antes: false, depois: true },
        { campo: "motivo", antes: null, depois: r.valores.motivo },
        { campo: "pesagem", antes: `${p.codigo} em ${p.data}: ${p.peso_kg} kg`, depois: null },
      ],
      agora,
      usuario,
    });
    return { ok: true, id, codigo: p.codigo };
  });
}
