// Entrada de animal (Parte 5, spec 12.1): compra, nascimento ou transferência de outra fazenda,
// de um ou de vários animais. Tudo ou nada, numa transação. A compra lança UMA despesa no
// financeiro (spec 13.4) e cada animal recebe a sua parte do valor (rateio exato); nascimento e
// transferência não lançam nada. Toda consulta é parametrizada.
import { categoriasAnimalComExtras } from "./categorias.mjs";
import { LIMITES_ENTRADA, PESO_MAX_KG, TIPOS_ENTRADA, ratear, validarEntrada } from "./regras.mjs";
import { USUARIO_DEMO, emTransacao, gravarAuditoria, mudancasCriacao } from "./auditoria.mjs";
import { inserirAnimal, opcoesAnimais } from "./animais.mjs";

const ROTULO_TIPO = Object.fromEntries(TIPOS_ENTRADA.map((t) => [t.valor, t.rotulo]));
const PLURAL = { bovino: "bovinos", ovino: "ovinos", equino: "equinos" };
const SINGULAR = { bovino: "bovino", ovino: "ovino", equino: "equino" };
const CAMPOS_AUDITORIA = ["tipo", "data", "especie", "loteId", "localId", "fornecedor", "responsavel", "documento", "observacoes", "valorTotalCentavos", "quantidade"];

export function opcoesEntradas(db) {
  const base = opcoesAnimais(db);
  return {
    tipos: TIPOS_ENTRADA.map((t) => ({ ...t })),
    especies: base.especies,
    sexos: base.sexos,
    categoriasPorEspecie: base.categoriasPorEspecie,
    lotes: db.prepare("SELECT id, nome, especie, local_id AS localId FROM lotes WHERE status = 'ativo' ORDER BY id").all().map((l) => ({ ...l })),
    locais: base.locais,
    proximoCodigo: base.proximoCodigo,
    limites: { ...LIMITES_ENTRADA, pesoMaxKgPorEspecie: { ...PESO_MAX_KG } },
  };
}

function contexto(db, hoje) {
  return {
    categoriasPorEspecie: categoriasAnimalComExtras(db),
    hoje,
    lotes: db.prepare("SELECT id, nome, especie, status, local_id FROM lotes").all().map((l) => ({ ...l })),
    locais: db.prepare("SELECT id, nome, tipo, status FROM locais").all().map((l) => ({ ...l })),
    brincoEmUso: (brinco) => db.prepare("SELECT codigo FROM animais WHERE brinco = ?").get(brinco)?.codigo ?? null,
  };
}

// POST /api/entradas. Devolve { ok: true, id, codigos, lancamentoId } ou { ok: false, erros, animais? }.
export function criarEntrada(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarEntrada(entrada, contexto(db, hoje));
  if (!r.ok) return r;
  const v = r.valores;
  const n = v.animais.length;
  const custos = v.tipo === "compra" ? ratear(v.valorTotalCentavos, n) : null;

  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO entradas (tipo, data, especie, lote_id, local_id, fornecedor, responsavel, documento, observacoes, valor_total_centavos, usuario, registrado_em)
         VALUES (:tipo, :data, :especie, :lote, :local, :fornecedor, :responsavel, :documento, :obs, :valor, :usuario, :agora)`,
      )
      .run({
        tipo: v.tipo,
        data: v.data,
        especie: v.especie,
        lote: v.loteId,
        local: v.localId,
        fornecedor: v.fornecedor,
        responsavel: v.responsavel,
        documento: v.documento,
        obs: v.observacoes,
        valor: v.valorTotalCentavos,
        usuario,
        agora,
      });
    const id = Number(lastInsertRowid);

    // Compra: a despesa é gravada antes dos animais (eles apontam para ela); a descrição
    // ganha a faixa de códigos depois que eles existem.
    let lancamentoId = null;
    if (v.tipo === "compra") {
      const l = db
        .prepare(
          `INSERT INTO lancamentos (tipo, categoria, descricao, valor_centavos, data_competencia, origem, movimentacao_id, animal_id, lote_id, entrada_id)
           VALUES ('despesa', 'Compra de animais', :descricao, :valor, :data, 'compra_animais', NULL, NULL, :lote, :entrada)`,
        )
        .run({ descricao: `Compra de ${n} ${n === 1 ? SINGULAR[v.especie] : PLURAL[v.especie]}`, valor: v.valorTotalCentavos, data: v.data, lote: v.loteId, entrada: id });
      lancamentoId = Number(l.lastInsertRowid);
    }

    const codigos = v.animais.map((a, i) => {
      const corpo = {
        brinco: a.brinco,
        nome: a.nome,
        especie: v.especie,
        raca: v.raca,
        sexo: a.sexo,
        categoria: a.categoria,
        nascimento: a.nascimento,
        nascimentoEstimado: false,
        origem: v.tipo,
        dataEntrada: v.data,
        pesoEntradaKg: a.pesoKg,
        loteId: v.loteId,
        localId: v.localId,
        observacoes: null,
      };
      return inserirAnimal(db, corpo, {
        entradaId: id,
        compraLancamentoId: lancamentoId,
        custoAquisicaoCentavos: custos ? custos[i] : null,
        agora,
        usuario,
      }).codigo;
    });

    if (lancamentoId !== null) {
      const faixa = n === 1 ? codigos[0] : `${codigos[0]} a ${codigos.at(-1)}`;
      const de = v.fornecedor ? ` de ${v.fornecedor}` : "";
      db.prepare("UPDATE lancamentos SET descricao = ? WHERE id = ?").run(
        `Compra de ${n} ${n === 1 ? SINGULAR[v.especie] : PLURAL[v.especie]} (${faixa})${de}`.slice(0, 200),
        lancamentoId,
      );
    }
    gravarAuditoria(db, {
      entidade: "entrada",
      acao: "criado",
      registroId: id,
      mudancas: mudancasCriacao(CAMPOS_AUDITORIA, { ...v, quantidade: n }),
      agora,
      usuario,
    });
    return { ok: true, id, codigos, lancamentoId };
  });
}

// GET /api/entradas/:id: resumo com os animais criados e a despesa (se compra).
export function detalheEntrada(db, id) {
  const e = db
    .prepare(
      `SELECT e.*, l.nome AS lote_nome, lo.nome AS local_nome FROM entradas e
         LEFT JOIN lotes l ON l.id = e.lote_id LEFT JOIN locais lo ON lo.id = e.local_id WHERE e.id = ?`,
    )
    .get(id);
  if (!e) return null;
  const lanc = db.prepare("SELECT id, descricao, categoria, valor_centavos, data_competencia FROM lancamentos WHERE entrada_id = ?").get(id);
  const animais = db
    .prepare(
      `SELECT a.codigo, a.brinco, a.nome, a.sexo, a.categoria, a.nascimento, a.status, a.custo_aquisicao_centavos,
              (SELECT p.peso_kg FROM pesagens p WHERE p.animal_id = a.id AND p.tipo = 'entrada' AND p.data = a.data_entrada AND p.anulada_em IS NULL
                ORDER BY p.id LIMIT 1) AS peso_entrada
         FROM animais a WHERE a.entrada_id = ? ORDER BY a.id`,
    )
    .all(id)
    .map((a) => ({
      codigo: a.codigo,
      brinco: a.brinco,
      nome: a.nome,
      sexo: a.sexo,
      categoria: a.categoria,
      nascimento: a.nascimento,
      status: a.status,
      custoAquisicaoCentavos: a.custo_aquisicao_centavos,
      pesoEntradaKg: a.peso_entrada,
    }));
  return {
    id: e.id,
    tipo: e.tipo,
    tipoRotulo: ROTULO_TIPO[e.tipo],
    data: e.data,
    especie: e.especie,
    loteId: e.lote_id,
    loteNome: e.lote_nome,
    localId: e.local_id,
    localNome: e.local_nome,
    fornecedor: e.fornecedor,
    responsavel: e.responsavel,
    documento: e.documento,
    observacoes: e.observacoes,
    valorTotalCentavos: e.valor_total_centavos,
    quantidade: animais.length,
    usuario: e.usuario,
    registradoEm: e.registrado_em,
    lancamento: lanc
      ? { id: lanc.id, descricao: lanc.descricao, categoria: lanc.categoria, valorCentavos: lanc.valor_centavos, dataCompetencia: lanc.data_competencia }
      : null,
    animais,
  };
}
