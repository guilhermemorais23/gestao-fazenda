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
  validarAnulacao,
  validarPesagem,
} from "./regras.mjs";
import { USUARIO_DEMO, emTransacao, gravarAuditoria } from "./auditoria.mjs";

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

const LIMITE_LISTA = 2000;

// GET /api/pesagens. filtros = { periodo, especie, lote } já conferidos (validarFiltros).
// Lote = lote atual do animal. Anuladas vêm marcadas e não entram no resumo.
export function listarPesagens(db, filtros, hoje) {
  const periodo = { dias: filtros.periodo, ...intervaloPeriodo(hoje, filtros.periodo) };
  const linhas = db
    .prepare(
      `SELECT ${COLUNAS}, a.codigo, a.nome, a.especie, a.lote_id, l.nome AS lote_nome
         FROM pesagens p JOIN animais a ON a.id = p.animal_id LEFT JOIN lotes l ON l.id = a.lote_id
        WHERE (:especie IS NULL OR a.especie = :especie) AND (:lote IS NULL OR a.lote_id = :lote) AND p.data <= :fim
        ORDER BY p.animal_id, p.data, p.id`,
    )
    .all({ especie: filtros.especie, lote: filtros.lote, fim: periodo.fim });
  // GMD precisa da pesagem anterior, que pode estar antes do período: calcula por animal e só depois corta.
  const porAnimal = new Map();
  for (const r of linhas) {
    if (!porAnimal.has(r.animal_id)) porAnimal.set(r.animal_id, []);
    porAnimal.get(r.animal_id).push(r);
  }
  const itens = [];
  for (const grupo of porAnimal.values()) {
    comGmd(grupo).forEach((p, i) => {
      const r = grupo[i];
      if (p.data < periodo.inicio) return;
      itens.push({ ...p, codigo: r.codigo, animalNome: r.nome, especie: r.especie, loteId: r.lote_id, loteNome: r.lote_nome });
    });
  }
  itens.sort((x, y) => y.data.localeCompare(x.data) || y.id - x.id);
  const validas = itens.filter((p) => !p.anulada);
  const decimos = validas.reduce((t, p) => t + Math.round(p.pesoKg * 10), 0);
  return {
    filtros: { periodo: filtros.periodo, especie: filtros.especie, lote: filtros.lote },
    periodo,
    total: itens.length,
    truncado: itens.length > LIMITE_LISTA,
    resumo: {
      pesagens: validas.length,
      animais: new Set(validas.map((p) => p.codigo)).size,
      pesoMedioKg: validas.length ? Math.round(decimos / validas.length) / 10 : null,
      anuladas: itens.length - validas.length,
    },
    itens: itens.slice(0, LIMITE_LISTA),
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
