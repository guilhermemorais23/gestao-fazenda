// Transferência de animais entre lotes e locais (Parte 4), com histórico.
// Cada movimentação grava uma linha em movimentacoes_animal e troca o lote/local do animal
// na mesma transação: o lote/local atual é sempre o destino da última movimentação.
import { dataBR, validarTransferencia } from "./regras.mjs";
import { USUARIO_DEMO, emTransacao } from "./auditoria.mjs";

const PLURAL_ESPECIE = { bovino: "bovinos", ovino: "ovinos", equino: "equinos" };
const NOME_STATUS = { vendido: "vendido", morto: "morto", baixado: "baixado" };

// Histórico do animal, do mais antigo para o mais novo, no formato da ficha.
export function movimentacoesDoAnimal(db, animalId) {
  return db
    .prepare(
      `SELECT m.data, m.motivo, m.usuario,
              m.lote_origem_id, lo.nome AS lote_origem, m.local_origem_id, so.nome AS local_origem,
              m.lote_destino_id, ld.nome AS lote_destino, m.local_destino_id, sd.nome AS local_destino
         FROM movimentacoes_animal m
         LEFT JOIN lotes lo ON lo.id = m.lote_origem_id
         LEFT JOIN locais so ON so.id = m.local_origem_id
         LEFT JOIN lotes ld ON ld.id = m.lote_destino_id
         LEFT JOIN locais sd ON sd.id = m.local_destino_id
        WHERE m.animal_id = ?
        ORDER BY m.data, m.id`,
    )
    .all(animalId)
    .map((m) => {
      const partes = [];
      if (m.lote_origem_id !== m.lote_destino_id) partes.push(`lote ${m.lote_origem ?? "sem lote"} → ${m.lote_destino ?? "sem lote"}`);
      if (m.local_origem_id !== m.local_destino_id) partes.push(`${m.local_origem ?? "sem local"} → ${m.local_destino}`);
      return {
        data: m.data,
        tipo: "transferencia",
        texto: `Transferência: ${partes.join("; ")}${m.motivo ? ` (${m.motivo})` : ""}`,
        loteNome: m.lote_destino,
        localNome: m.local_destino,
        valorCentavos: null,
        origem: { loteId: m.lote_origem_id, loteNome: m.lote_origem, localId: m.local_origem_id, localNome: m.local_origem },
        destino: { loteId: m.lote_destino_id, loteNome: m.lote_destino, localId: m.local_destino_id, localNome: m.local_destino },
        motivo: m.motivo,
        usuario: m.usuario,
      };
    });
}

// A data mais recente da vida do animal que limita uma movimentação nova: a entrada ou a
// última movimentação (a nova pode ser no mesmo dia, nunca antes).
const SQL_ULTIMA = `MAX(a.data_entrada, COALESCE((SELECT MAX(m.data) FROM movimentacoes_animal m WHERE m.animal_id = a.id), a.data_entrada))`;

export function ultimaDataDosAtivosDoLote(db, loteId) {
  const r = db
    .prepare(`SELECT a.codigo, ${SQL_ULTIMA} AS d FROM animais a WHERE a.lote_id = ? AND a.status = 'ativo' ORDER BY d DESC, a.codigo LIMIT 1`)
    .get(loteId);
  return r ? { data: r.d, codigo: r.codigo } : null;
}

// Grava as movimentações (já conferidas). Deve rodar dentro de uma transação.
// itens = [{ animalId, loteOrigemId, localOrigemId, loteDestinoId, localDestinoId }].
export function gravarMovimentacoes(db, itens, { data, motivo, usuario, agora }) {
  const inserir = db.prepare(
    `INSERT INTO movimentacoes_animal (animal_id, data, lote_origem_id, local_origem_id, lote_destino_id, local_destino_id, motivo, usuario, registrado_em)
     VALUES (:animal, :data, :loteOrigem, :localOrigem, :loteDestino, :localDestino, :motivo, :usuario, :agora)`,
  );
  const trocar = db.prepare("UPDATE animais SET lote_id = :lote, local_id = :local WHERE id = :id AND status = 'ativo'");
  for (const it of itens) {
    inserir.run({
      animal: it.animalId,
      data,
      loteOrigem: it.loteOrigemId,
      localOrigem: it.localOrigemId,
      loteDestino: it.loteDestinoId,
      localDestino: it.localDestinoId,
      motivo,
      usuario,
      agora,
    });
    const { changes } = trocar.run({ id: it.animalId, lote: it.loteDestinoId, local: it.localDestinoId });
    if (changes !== 1) throw new Error(`movimentação: animal ${it.animalId} não pôde ser atualizado`);
  }
}

// D3: capacidade só avisa. Devolve "Acima da capacidade: Baia 1: 2/1" (vários separados por "; ") ou null.
export function avisoCapacidade(db, localIds) {
  const acima = [...new Set(localIds)]
    .sort((x, y) => x - y)
    .map((id) =>
      db
        .prepare(
          `SELECT lo.nome, lo.capacidade, (SELECT COUNT(*) FROM animais a WHERE a.local_id = lo.id AND a.status = 'ativo') AS n
             FROM locais lo WHERE lo.id = ?`,
        )
        .get(id),
    )
    .filter((l) => l && l.capacidade !== null && l.n > l.capacidade)
    .map((l) => `${l.nome}: ${l.n}/${l.capacidade}`);
  return acima.length ? `Acima da capacidade: ${acima.join("; ")}` : null;
}

// POST /api/movimentacoes. Tudo ou nada: se um animal não puder ir, nada é gravado.
// Devolve { ok: true, movimentacoes, animais, aviso } ou { ok: false, erros, animais? }.
export function transferir(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarTransferencia(entrada, { hoje });
  if (!r.ok) return r;
  const v = r.valores;
  const erros = {};

  let lote = null;
  if (v.loteDestinoId !== null) {
    lote = db.prepare("SELECT id, nome, especie, status, local_id, data_formacao FROM lotes WHERE id = ?").get(v.loteDestinoId) ?? null;
    if (!lote) erros.loteDestinoId = "Esse lote não existe.";
    else if (lote.status === "encerrado") erros.loteDestinoId = `O lote ${lote.nome} está encerrado e não recebe animais.`;
    else if (v.data < lote.data_formacao) erros.data = `O lote ${lote.nome} foi formado em ${dataBR(lote.data_formacao)}; a transferência precisa ser nessa data ou depois.`;
  }
  const localId = v.localDestinoId ?? lote?.local_id ?? null;
  if (v.localDestinoId !== null || (lote && !erros.loteDestinoId)) {
    const local = localId === null ? null : db.prepare("SELECT id, nome, tipo, status FROM locais WHERE id = ?").get(localId);
    const campo = v.localDestinoId !== null ? "localDestinoId" : "loteDestinoId";
    if (!local) erros[campo] = localId === null ? `O lote ${lote.nome} não tem local: escolha o local de destino.` : "Esse local não existe.";
    else if (local.tipo === "deposito") erros[campo] = "O galpão/depósito não recebe animais: escolha pasto, piquete, curral, confinamento ou baia.";
    else if (local.status === "inativo") erros[campo] = `O local ${local.nome} está inativo.`;
  }
  if (Object.keys(erros).length) return { ok: false, erros };

  // Cada animal, na ordem pedida.
  const buscar = db.prepare(
    `SELECT a.id, a.codigo, a.especie, a.status, a.data_entrada, a.lote_id, a.local_id, l.nome AS lote_nome, lo.nome AS local_nome, ${SQL_ULTIMA} AS ultima,
            (SELECT MAX(m.data) FROM movimentacoes_animal m WHERE m.animal_id = a.id) AS ultima_mov
       FROM animais a LEFT JOIN lotes l ON l.id = a.lote_id LEFT JOIN locais lo ON lo.id = a.local_id
      WHERE a.codigo = ?`,
  );
  const porAnimal = {};
  const itens = [];
  for (const codigo of v.codigos) {
    const a = buscar.get(codigo);
    const falha = (msg) => (porAnimal[codigo] = msg);
    if (!a) {
      falha("Animal não encontrado.");
      continue;
    }
    if (a.status !== "ativo") {
      falha(`Está ${NOME_STATUS[a.status] ?? a.status}; só animal ativo é transferido.`);
      continue;
    }
    if (lote && lote.especie !== a.especie) {
      falha(`É ${a.especie}; o lote ${lote.nome} é de ${PLURAL_ESPECIE[lote.especie]}.`);
      continue;
    }
    const loteDestinoId = v.semLote ? null : (lote?.id ?? a.lote_id);
    const localDestinoId = localId ?? a.local_id;
    if (loteDestinoId === a.lote_id && localDestinoId === a.local_id) {
      falha(`Já está ${a.lote_nome ? `no lote ${a.lote_nome}` : "sem lote"} e no local ${a.local_nome}.`);
      continue;
    }
    if (v.data < a.data_entrada) {
      falha(`Entrou em ${dataBR(a.data_entrada)}; a transferência não pode ser antes da entrada.`);
      continue;
    }
    if (v.data < a.ultima) {
      falha(`Tem transferência em ${dataBR(a.ultima_mov)}; a nova precisa ser nessa data ou depois.`);
      continue;
    }
    itens.push({ animalId: a.id, codigo, loteOrigemId: a.lote_id, localOrigemId: a.local_id, loteDestinoId, localDestinoId });
  }
  const falhas = Object.keys(porAnimal);
  if (falhas.length) {
    const resumo = falhas.slice(0, 3).map((c) => `${c}: ${porAnimal[c]}`).join(" ");
    return {
      ok: false,
      erros: { animais: falhas.length > 3 ? `${resumo} (e mais ${falhas.length - 3})` : resumo },
      animais: porAnimal,
    };
  }

  emTransacao(db, () => gravarMovimentacoes(db, itens, { data: v.data, motivo: v.motivo, usuario, agora }));
  return {
    ok: true,
    movimentacoes: itens.length,
    animais: itens.map((it) => it.codigo),
    aviso: avisoCapacidade(db, itens.map((it) => it.localDestinoId)),
  };
}
