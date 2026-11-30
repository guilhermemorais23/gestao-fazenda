// Venda de animal (Parte 7, spec 12.2 e 15). Tudo numa transação: a venda, os animais (status
// "vendido", a ficha fica), a pesagem de saída (se veio o peso), 1 receita e, se houver frete,
// comissão ou taxas, 1 despesa. Índices únicos no banco garantem que não há receita duplicada.
import { FORMAS_PAGAMENTO, LIMITES_VENDA, MODOS_PRECO, descricaoVenda, validarVenda } from "./regras-financeiro.mjs";
import { SQL_ULTIMA_PESAGEM } from "./pesagens.mjs";
import { USUARIO_DEMO, emTransacao, gravarAuditoria, lerAuditoria } from "./auditoria.mjs";

const ROTULO_MODO = Object.fromEntries(MODOS_PRECO.map((m) => [m.valor, m.rotulo]));

export function opcoesVendas(db, hoje) {
  const animais = db
    .prepare(
      `SELECT a.codigo, a.nome, a.especie, a.lote_id, l.nome AS lote_nome, p.peso_kg, p.data AS data_pesagem
         FROM animais a
         LEFT JOIN lotes l ON l.id = a.lote_id
         LEFT JOIN pesagens p ON p.id = ${SQL_ULTIMA_PESAGEM}
        WHERE a.status = 'ativo'
        ORDER BY a.codigo`,
    )
    .all()
    .map((a) => ({ codigo: a.codigo, nome: a.nome, especie: a.especie, loteId: a.lote_id, loteNome: a.lote_nome, pesoAtualKg: a.peso_kg, dataUltimaPesagem: a.data_pesagem }));
  return {
    hoje,
    animais,
    lotes: db.prepare("SELECT id, nome, especie FROM lotes WHERE status = 'ativo' ORDER BY id").all().map((l) => ({ ...l })),
    modos: MODOS_PRECO.map((m) => ({ ...m })),
    formas: FORMAS_PAGAMENTO.map((f) => ({ ...f })),
    limites: { ...LIMITES_VENDA },
  };
}

function resumo(db, v) {
  const animais = db
    .prepare(
      `SELECT a.codigo, a.nome, a.especie, va.peso_kg, va.valor_centavos, va.despesas_centavos, l.nome AS lote_nome
         FROM venda_animais va JOIN animais a ON a.id = va.animal_id LEFT JOIN lotes l ON l.id = a.lote_id
        WHERE va.venda_id = ? ORDER BY a.codigo`,
    )
    .all(v.id)
    .map((a) => ({ codigo: a.codigo, nome: a.nome, especie: a.especie, loteNome: a.lote_nome, pesoKg: a.peso_kg, valorCentavos: a.valor_centavos, despesasCentavos: a.despesas_centavos }));
  const lancs = db.prepare("SELECT id, tipo, origem, status, valor_centavos FROM lancamentos WHERE venda_id = ? ORDER BY id").all(v.id);
  const receita = lancs.find((l) => l.origem === "venda_animal") ?? null;
  const despesa = lancs.find((l) => l.origem === "despesa_venda") ?? null;
  const pesoTotal = animais.reduce((t, a) => t + Math.round((a.pesoKg ?? 0) * 10), 0) / 10;
  return {
    id: v.id,
    data: v.data,
    comprador: v.comprador,
    documento: v.documento,
    responsavel: v.responsavel,
    observacoes: v.observacoes,
    modoPreco: v.modo_preco,
    modoPrecoRotulo: ROTULO_MODO[v.modo_preco],
    precoUnitarioCentavos: v.preco_unitario_centavos,
    valorTotalCentavos: v.valor_total_centavos,
    despesasCentavos: v.despesas_centavos,
    despesasDescricao: v.despesas_descricao,
    liquidoCentavos: v.valor_total_centavos - v.despesas_centavos,
    recebimento: receita?.status === "pago" ? "recebido" : "pendente",
    quantidade: animais.length,
    pesoTotalKg: pesoTotal || null,
    animais,
    receitaLancamentoId: receita?.id ?? null,
    despesaLancamentoId: despesa?.id ?? null,
    usuario: v.usuario,
    registradoEm: v.registrado_em,
  };
}

// GET /api/vendas: mais nova primeiro, com os totais.
export function listarVendas(db) {
  const vendas = db.prepare("SELECT * FROM vendas ORDER BY data DESC, id DESC").all().map((v) => resumo(db, v));
  return {
    total: vendas.length,
    totais: {
      animais: vendas.reduce((t, v) => t + v.quantidade, 0),
      valorCentavos: vendas.reduce((t, v) => t + v.valorTotalCentavos, 0),
      despesasCentavos: vendas.reduce((t, v) => t + v.despesasCentavos, 0),
      pendenteCentavos: vendas.filter((v) => v.recebimento === "pendente").reduce((t, v) => t + v.valorTotalCentavos, 0),
    },
    vendas,
  };
}

export function detalheVenda(db, id) {
  const v = db.prepare("SELECT * FROM vendas WHERE id = ?").get(id);
  if (!v) return null;
  return { venda: resumo(db, v), auditoria: lerAuditoria(db, "venda", id, { venda: "Venda" }) };
}

function contexto(db, hoje) {
  return {
    hoje,
    animal: (codigo) => {
      const a = db
        .prepare(
          `SELECT a.id, a.codigo, a.especie, a.status, a.data_entrada,
                  (SELECT MAX(p.data) FROM pesagens p WHERE p.animal_id = a.id AND p.anulada_em IS NULL) AS ultima_pesagem,
                  (SELECT MAX(m.data) FROM movimentacoes_animal m WHERE m.animal_id = a.id) AS ultima_mov
             FROM animais a WHERE a.codigo = ?`,
        )
        .get(codigo);
      if (!a) return null;
      return {
        id: a.id,
        codigo: a.codigo,
        especie: a.especie,
        status: a.status,
        dataEntrada: a.data_entrada,
        ultimaPesagem: a.ultima_pesagem,
        ultimaMovimentacao: a.ultima_mov,
        pesagemNoDia: (data) => !!db.prepare("SELECT 1 AS x FROM pesagens WHERE animal_id = ? AND data = ? AND anulada_em IS NULL").get(a.id, data),
      };
    },
  };
}

// POST /api/vendas. Devolve { ok: true, id, receitaId, despesaId, codigos, valorTotalCentavos } ou { ok: false, erros, animais? }.
export function registrarVenda(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarVenda(entrada, contexto(db, hoje));
  if (!r.ok) return r;
  const v = r.valores;
  const descricao = descricaoVenda(v);
  const recebido = v.recebimento === "recebido";
  return emTransacao(db, () => {
    const venda = db
      .prepare(
        `INSERT INTO vendas (data, comprador, documento, responsavel, observacoes, modo_preco, preco_unitario_centavos, valor_total_centavos,
                             despesas_centavos, despesas_descricao, recebimento, usuario, registrado_em)
         VALUES (:data, :comprador, :documento, :responsavel, :obs, :modo, :unit, :total, :despesas, :despDesc, :receb, :usuario, :agora)`,
      )
      .run({
        data: v.data,
        comprador: v.comprador,
        documento: v.documento,
        responsavel: v.responsavel,
        obs: v.observacoes,
        modo: v.modoPreco,
        unit: v.precoUnitarioCentavos,
        total: v.valorTotalCentavos,
        despesas: v.despesasCentavos,
        despDesc: v.despesasDescricao,
        receb: v.recebimento,
        usuario,
        agora,
      });
    const vendaId = Number(venda.lastInsertRowid);
    const insAnimal = db.prepare("INSERT INTO venda_animais (venda_id, animal_id, peso_kg, valor_centavos, despesas_centavos) VALUES (?, ?, ?, ?, ?)");
    const baixa = db.prepare("UPDATE animais SET status = 'vendido', data_saida = ?, motivo_saida = NULL WHERE id = ? AND status = 'ativo'");
    const pesar = db.prepare(
      `INSERT INTO pesagens (animal_id, data, peso_kg, tipo, equipamento, responsavel, observacao, origem_dado, usuario, registrado_em, discrepancia_confirmada)
       VALUES (?, ?, ?, 'saida', NULL, ?, ?, 'manual', ?, ?, 0)`,
    );
    let pesagens = 0;
    for (const a of v.animais) {
      insAnimal.run(vendaId, a.id, a.pesoKg, a.valorCentavos, a.despesasCentavos);
      if (a.pesoKg !== null && !a.pesagemNoDia) {
        pesar.run(a.id, v.data, a.pesoKg, v.responsavel, `Peso de saída da venda ${vendaId}`, usuario, agora);
        pesagens++;
      }
      // Conferido de novo dentro da transação: outra venda não pega o mesmo animal.
      if (baixa.run(v.data, a.id).changes !== 1) throw new Error(`venda: ${a.codigo} não está mais ativo`);
      gravarAuditoria(db, {
        entidade: "animal",
        acao: "editado",
        registroId: a.id,
        mudancas: [
          { campo: "status", antes: "ativo", depois: "vendido" },
          { campo: "dataSaida", antes: null, depois: v.data },
        ],
        agora,
        usuario,
      });
    }
    const lancar = db.prepare(
      `INSERT INTO lancamentos (tipo, categoria, descricao, valor_centavos, data_competencia, origem, movimentacao_id, animal_id, lote_id, entrada_id,
                                status, data_pagamento, forma_pagamento, contraparte, observacao, venda_id, usuario, registrado_em)
       VALUES (:tipo, :categoria, :descricao, :valor, :data, :origem, NULL, :animal, NULL, NULL, :status, :pagamento, :forma, :contraparte, NULL, :venda, :usuario, :agora)`,
    );
    const unico = v.animais.length === 1 ? v.animais[0].id : null;
    const receita = lancar.run({
      tipo: "receita",
      categoria: "Venda de animais",
      descricao,
      valor: v.valorTotalCentavos,
      data: v.data,
      origem: "venda_animal",
      animal: unico,
      status: recebido ? "pago" : "pendente",
      pagamento: recebido ? v.data : null,
      forma: v.formaPagamento,
      contraparte: v.comprador,
      venda: vendaId,
      usuario,
      agora,
    });
    let despesaId = null;
    if (v.despesasCentavos > 0) {
      const d = lancar.run({
        tipo: "despesa",
        categoria: "Despesas da venda",
        descricao: `${v.despesasDescricao} — venda ${vendaId}`.slice(0, 200),
        valor: v.despesasCentavos,
        data: v.data,
        origem: "despesa_venda",
        animal: unico,
        status: "pago",
        pagamento: v.data,
        forma: v.formaPagamento,
        contraparte: null,
        venda: vendaId,
        usuario,
        agora,
      });
      despesaId = Number(d.lastInsertRowid);
    }
    gravarAuditoria(db, {
      entidade: "venda",
      acao: "criado",
      registroId: vendaId,
      mudancas: [{ campo: "venda", antes: null, depois: `${descricao}; ${v.comprador}` }],
      agora,
      usuario,
    });
    return {
      ok: true,
      id: vendaId,
      receitaId: Number(receita.lastInsertRowid),
      despesaId,
      pesagens,
      codigos: v.animais.map((a) => a.codigo),
      valorTotalCentavos: v.valorTotalCentavos,
    };
  });
}
