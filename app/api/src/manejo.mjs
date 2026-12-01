// Sanidade e reprodução (Parte 8). Registro com auditoria, na mesma transação do alerta do próximo
// manejo / da previsão de parto. Nada é apagado: o manejo errado é anulado com motivo.
import { emTransacao, gravarAuditoria, lerAuditoria } from "./auditoria.mjs";
import { presenca } from "./estoque.mjs";
import { dataBR } from "./regras.mjs";
import {
  LIMITES_MANEJO,
  LIMITES_REPRODUCAO,
  RESULTADOS_REPRODUCAO,
  TIPOS_MANEJO,
  TIPOS_REPRODUCAO,
  UNIDADES_DOSE,
  validarAnulacaoManejo,
  validarManejo,
  validarReproducao,
} from "./regras-manejo.mjs";

const rotulo = (lista, v) => lista.find((x) => x.valor === v)?.rotulo ?? v;

export function animalPorCodigo(db, codigo) {
  const a = db.prepare("SELECT id, codigo, especie, sexo, status, data_entrada, data_saida, lote_id FROM animais WHERE codigo = ?").get(codigo);
  return a ? { id: a.id, codigo: a.codigo, especie: a.especie, sexo: a.sexo, status: a.status, dataEntrada: a.data_entrada, dataSaida: a.data_saida, loteId: a.lote_id } : null;
}

// ---------- Sanidade ----------

const SQL_MANEJO = `
  SELECT e.*, a.codigo AS animal_codigo, a.especie AS animal_especie, a.raca AS animal_raca, l.nome AS lote_nome,
         (SELECT al.id FROM alertas al WHERE al.evento_sanitario_id = e.id ORDER BY al.id LIMIT 1) AS alerta_id,
         (SELECT al.status FROM alertas al WHERE al.evento_sanitario_id = e.id ORDER BY al.id LIMIT 1) AS alerta_status
    FROM eventos_sanitarios e
    LEFT JOIN animais a ON a.id = e.animal_id
    LEFT JOIN lotes l ON l.id = e.lote_id`;

function itemManejo(e) {
  return {
    id: e.id,
    data: e.data,
    tipo: e.tipo,
    tipoRotulo: rotulo(TIPOS_MANEJO, e.tipo),
    produto: e.produto,
    dose: e.dose,
    unidadeDose: e.unidade_dose,
    animalCodigo: e.animal_codigo,
    // Espécie e raça do animal: só para o avatar da lista de sanidade (null quando o alvo é lote).
    animalEspecie: e.animal_especie ?? null,
    animalRaca: e.animal_raca ?? null,
    loteId: e.lote_id,
    loteNome: e.lote_nome,
    animaisNoLote: e.animais_no_lote,
    alvo: e.animal_codigo ?? `Lote ${e.lote_nome} (${e.animais_no_lote} ${e.animais_no_lote === 1 ? "animal" : "animais"})`,
    responsavel: e.responsavel,
    veterinario: e.veterinario,
    custoCentavos: e.custo_centavos,
    proximaData: e.proxima_data,
    observacao: e.observacao,
    usuario: e.usuario,
    registradoEm: e.registrado_em,
    anulado: e.anulado_em !== null,
    anuladoEm: e.anulado_em,
    anuladoMotivo: e.anulado_motivo,
    anuladoPor: e.anulado_por,
    alerta: e.alerta_id ? { id: e.alerta_id, status: e.alerta_status } : null,
  };
}

export function opcoesManejo(db, hoje) {
  return {
    hoje,
    tipos: TIPOS_MANEJO,
    unidades: UNIDADES_DOSE,
    lotes: db.prepare("SELECT id, nome, especie FROM lotes WHERE status = 'ativo' ORDER BY nome").all().map((l) => ({ id: l.id, nome: l.nome, especie: l.especie })),
    limites: LIMITES_MANEJO,
    nota: "O custo do manejo entra no custo do animal/lote e não lança despesa: a compra do produto já entra pelo Estoque ou pelo Financeiro.",
  };
}

/** filtros = { tipo, animalId, loteId } (já conferidos). Do mais novo para o mais antigo. */
export function listarManejos(db, filtros = {}, hoje) {
  const onde = [];
  const p = {};
  if (filtros.tipo) {
    onde.push("e.tipo = :tipo");
    p.tipo = filtros.tipo;
  }
  if (filtros.animalId) {
    // Os do animal e os dos lotes em que ele estava no dia.
    onde.push("(e.animal_id = :animal OR e.lote_id IS NOT NULL)");
    p.animal = filtros.animalId;
  }
  let itens = db
    .prepare(`${SQL_MANEJO} ${onde.length ? `WHERE ${onde.join(" AND ")}` : ""} ORDER BY e.data DESC, e.id DESC`)
    .all(p)
    .map(itemManejo);
  if (filtros.animalId) {
    const pres = presenca(db);
    itens = itens.filter((e) => e.animalCodigo !== null || pres.loteDoAnimal(filtros.animalId, e.data) === e.loteId);
  }
  const validos = itens.filter((e) => !e.anulado);
  const proximos = validos
    .filter((e) => e.proximaData && e.proximaData >= hoje)
    .sort((a, b) => (a.proximaData < b.proximaData ? -1 : 1))
    .map((e) => ({ id: e.id, data: e.proximaData, tipoRotulo: e.tipoRotulo, produto: e.produto, alvo: e.alvo }));
  return {
    resumo: {
      registros: validos.length,
      vacinacoes: validos.filter((e) => e.tipo === "vacinacao").length,
      custoCentavos: validos.reduce((s, e) => s + e.custoCentavos, 0),
      proximos: proximos.length,
    },
    proximos,
    manejos: itens,
  };
}

export function detalheManejo(db, id) {
  const e = db.prepare(`${SQL_MANEJO} WHERE e.id = ?`).get(id);
  if (!e) return null;
  return { manejo: itemManejo(e), auditoria: lerAuditoria(db, "manejo", id, ROTULOS_MANEJO) };
}

const ROTULOS_MANEJO = { tipo: "Tipo", data: "Data", produto: "Produto", dose: "Dose", alvo: "Animal/lote", custoCentavos: "Custo (centavos)", proximaData: "Próxima data", anulado: "Anulado", motivo: "Motivo" };
const TIPO_ALERTA_MANEJO = { vacinacao: "vacina", vermifugacao: "vermifugacao" };

function ctxManejo(db, hoje) {
  let pres = null;
  return {
    hoje,
    animal: (c) => animalPorCodigo(db, c),
    lote: (id) => {
      const l = db.prepare("SELECT id, nome, status FROM lotes WHERE id = ?").get(id);
      if (!l) return null;
      return { ...l, animaisNoDia: (data) => (pres ??= presenca(db)).animaisNoLote(l.id, data).length };
    },
  };
}

export function registrarManejo(db, entrada, { hoje, agora, usuario }) {
  const r = validarManejo(entrada, ctxManejo(db, hoje));
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO eventos_sanitarios (data, tipo, produto, dose, unidade_dose, animal_id, lote_id, animais_no_lote, responsavel, veterinario,
                                         custo_centavos, proxima_data, observacao, usuario, registrado_em)
         VALUES (:data, :tipo, :produto, :dose, :unidade, :animal, :lote, :n, :responsavel, :veterinario, :custo, :proxima, :observacao, :usuario, :agora)`,
      )
      .run({
        data: v.data,
        tipo: v.tipo,
        produto: v.produto,
        dose: v.dose,
        unidade: v.unidadeDose,
        animal: v.animalId,
        lote: v.loteId,
        n: v.animaisNoLote,
        responsavel: v.responsavel,
        veterinario: v.veterinario,
        custo: v.custoCentavos,
        proxima: v.proximaData,
        observacao: v.observacao,
        usuario,
        agora,
      });
    const id = Number(lastInsertRowid);
    const item = itemManejo(db.prepare(`${SQL_MANEJO} WHERE e.id = ?`).get(id));
    if (v.proximaData) {
      const nome = item.produto ? `${item.tipoRotulo}: ${item.produto}` : item.tipoRotulo;
      db.prepare(
        `INSERT INTO alertas (tipo, titulo, status, data_prevista, criado_em, animal_id, lote_id, evento_sanitario_id)
         VALUES (?, ?, 'novo', ?, ?, ?, ?, ?)`,
      ).run(TIPO_ALERTA_MANEJO[v.tipo] ?? "manejo", `${nome} — ${item.alvo}`.slice(0, 200), v.proximaData, hoje, v.animalId, v.loteId, id);
    }
    gravarAuditoria(db, {
      entidade: "manejo",
      acao: "criado",
      registroId: id,
      mudancas: [
        { campo: "tipo", antes: null, depois: item.tipoRotulo },
        { campo: "data", antes: null, depois: v.data },
        { campo: "alvo", antes: null, depois: item.alvo },
        ...(v.produto ? [{ campo: "produto", antes: null, depois: v.produto }] : []),
        ...(v.custoCentavos ? [{ campo: "custoCentavos", antes: null, depois: v.custoCentavos }] : []),
        ...(v.proximaData ? [{ campo: "proximaData", antes: null, depois: v.proximaData }] : []),
      ],
      agora,
      usuario,
    });
    return { ok: true, id };
  });
}

export function anularManejo(db, id, entrada, { agora, usuario }) {
  const e = db.prepare("SELECT id, data, tipo, anulado_em FROM eventos_sanitarios WHERE id = ?").get(id);
  if (!e) return null;
  const r = validarAnulacaoManejo(entrada);
  if (!r.ok) return r;
  if (e.anulado_em !== null) return { ok: false, conflito: "Este manejo já foi anulado." };
  return emTransacao(db, () => {
    const { changes } = db.prepare("UPDATE eventos_sanitarios SET anulado_em = ?, anulado_motivo = ?, anulado_por = ? WHERE id = ? AND anulado_em IS NULL").run(agora, r.valores.motivo, usuario, id);
    if (changes !== 1) throw new Error(`anular manejo ${id}: nada foi alterado`);
    // O alerta do próximo manejo deixa de valer.
    db.prepare("UPDATE alertas SET status = 'resolvido', atualizado_em = ?, atualizado_por = ? WHERE evento_sanitario_id = ? AND status <> 'resolvido'").run(agora, usuario, id);
    gravarAuditoria(db, {
      entidade: "manejo",
      acao: "anulado",
      registroId: id,
      mudancas: [
        { campo: "anulado", antes: false, depois: true },
        { campo: "motivo", antes: null, depois: r.valores.motivo },
      ],
      agora,
      usuario,
    });
    return { ok: true, id };
  });
}

// ---------- Reprodução ----------

const SQL_REPRODUCAO = `
  SELECT r.*, f.codigo AS femea_codigo, f.nome AS femea_nome, f.brinco AS femea_brinco, f.raca AS femea_raca, f.especie, m.codigo AS macho_codigo, fi.codigo AS filhote_codigo
    FROM eventos_reprodutivos r
    JOIN animais f ON f.id = r.femea_id
    LEFT JOIN animais m ON m.id = r.macho_id
    LEFT JOIN animais fi ON fi.id = r.filhote_id`;

function itemReproducao(r) {
  return {
    id: r.id,
    data: r.data,
    tipo: r.tipo,
    tipoRotulo: rotulo(TIPOS_REPRODUCAO, r.tipo),
    femeaCodigo: r.femea_codigo,
    femeaNome: r.femea_nome,
    femeaBrinco: r.femea_brinco,
    femeaRaca: r.femea_raca,
    especie: r.especie,
    machoCodigo: r.macho_codigo,
    resultado: r.resultado,
    resultadoRotulo: r.resultado ? rotulo(RESULTADOS_REPRODUCAO, r.resultado) : null,
    previsaoParto: r.previsao_parto,
    filhoteCodigo: r.filhote_codigo,
    responsavel: r.responsavel,
    observacao: r.observacao,
    usuario: r.usuario,
    registradoEm: r.registrado_em,
  };
}

export function opcoesReproducao(db, hoje) {
  const animais = db.prepare("SELECT codigo, nome, especie, sexo FROM animais WHERE status = 'ativo' ORDER BY codigo").all();
  return {
    hoje,
    tipos: TIPOS_REPRODUCAO,
    resultados: RESULTADOS_REPRODUCAO,
    femeas: animais.filter((a) => a.sexo === "F").map((a) => ({ codigo: a.codigo, nome: a.nome, especie: a.especie })),
    machos: animais.filter((a) => a.sexo === "M").map((a) => ({ codigo: a.codigo, nome: a.nome, especie: a.especie })),
    limites: LIMITES_REPRODUCAO,
    nota: "Só registro: a previsão de parto é a informada pelo profissional. O sistema não calcula protocolo nem índice reprodutivo.",
  };
}

export function listarReproducao(db, { femeaId = null, animalId = null } = {}, hoje) {
  const onde = femeaId ? "WHERE r.femea_id = :id" : animalId ? "WHERE r.femea_id = :id OR r.macho_id = :id OR r.filhote_id = :id" : "";
  const itens = db
    .prepare(`${SQL_REPRODUCAO} ${onde} ORDER BY r.data DESC, r.id DESC`)
    .all(femeaId || animalId ? { id: femeaId ?? animalId } : {})
    .map(itemReproducao);
  // Prenhez em andamento: última previsão de parto futura de cada fêmea, sem parto registrado depois.
  const partos = new Map();
  for (const e of [...itens].reverse()) {
    if (e.previsaoParto && e.previsaoParto >= hoje) partos.set(e.femeaCodigo, e);
    if (e.tipo === "parto") partos.delete(e.femeaCodigo);
  }
  const previstos = [...partos.values()].sort((a, b) => (a.previsaoParto < b.previsaoParto ? -1 : 1)).map((e) => ({ femeaCodigo: e.femeaCodigo, previsaoParto: e.previsaoParto, eventoId: e.id }));
  return { resumo: { eventos: itens.length, prenhezes: previstos.length }, previstos, eventos: itens };
}

const ROTULOS_REPRODUCAO = { tipo: "Tipo", data: "Data", femea: "Fêmea", macho: "Reprodutor", resultado: "Resultado", previsaoParto: "Previsão de parto", filhote: "Filhote" };

export function registrarReproducao(db, entrada, { hoje, agora, usuario }) {
  const r = validarReproducao(entrada, { hoje, animal: (c) => animalPorCodigo(db, c) });
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO eventos_reprodutivos (femea_id, macho_id, tipo, data, resultado, previsao_parto, filhote_id, responsavel, observacao, usuario, registrado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(v.femeaId, v.machoId, v.tipo, v.data, v.resultado, v.previsaoParto, v.filhoteId, v.responsavel, v.observacao, usuario, agora);
    const id = Number(lastInsertRowid);
    const e = itemReproducao(db.prepare(`${SQL_REPRODUCAO} WHERE r.id = ?`).get(id));
    if (v.previsaoParto) {
      db.prepare("INSERT INTO alertas (tipo, titulo, status, data_prevista, criado_em, animal_id, evento_reprodutivo_id) VALUES ('parto', ?, 'novo', ?, ?, ?, ?)").run(
        `Previsão de parto da ${e.femeaCodigo} (${dataBR(v.previsaoParto)})`,
        v.previsaoParto,
        hoje,
        v.femeaId,
        id,
      );
    }
    // Parto registrado: o alerta de parto aberto da fêmea está resolvido.
    if (v.tipo === "parto") {
      db.prepare("UPDATE alertas SET status = 'resolvido', atualizado_em = ?, atualizado_por = ? WHERE tipo = 'parto' AND animal_id = ? AND status <> 'resolvido'").run(agora, usuario, v.femeaId);
    }
    gravarAuditoria(db, {
      entidade: "reproducao",
      acao: "criado",
      registroId: id,
      mudancas: [
        { campo: "tipo", antes: null, depois: e.tipoRotulo },
        { campo: "data", antes: null, depois: v.data },
        { campo: "femea", antes: null, depois: e.femeaCodigo },
        ...(e.machoCodigo ? [{ campo: "macho", antes: null, depois: e.machoCodigo }] : []),
        ...(e.resultadoRotulo ? [{ campo: "resultado", antes: null, depois: e.resultadoRotulo }] : []),
        ...(v.previsaoParto ? [{ campo: "previsaoParto", antes: null, depois: v.previsaoParto }] : []),
        ...(e.filhoteCodigo ? [{ campo: "filhote", antes: null, depois: e.filhoteCodigo }] : []),
      ],
      agora,
      usuario,
    });
    return { ok: true, id };
  });
}
