// Estoque e alimentação (Parte 6, spec 8 e 9): produtos, entrada por compra, consumo por lote,
// saldo no tempo, custo médio móvel (D1) e custo de alimentação do lote e do animal (D3).
// O saldo nunca é guardado: sai das movimentações. A compra lança UMA despesa (spec 13.4); o
// consumo não lança nada, o custo dele vai para o lote. Toda consulta é parametrizada.
import { categoriasProdutoComExtras } from "./categorias.mjs";
import {
  CATEGORIAS_PRODUTO,
  LIMITES_ESTOQUE,
  ROTULOS_PRODUTO,
  STATUS_PRODUTO,
  UNIDADES,
  dataBR,
  intervaloPeriodo,
  linhaDoTempoEstoque,
  loteNoDia,
  multDiv,
  qtdBR,
  ratear,
  somarDias,
  tituloEstoqueMinimo,
  validarConsumo,
  validarEntradaEstoque,
  validarProduto,
} from "./regras.mjs";
import { USUARIO_DEMO, chaveNome, emTransacao, gravarAuditoria, lerAuditoria, mudancasCriacao, mudancasEdicao } from "./auditoria.mjs";

const ROTULO_CATEGORIA = Object.fromEntries(CATEGORIAS_PRODUTO.map((c) => [c.valor, c.rotulo]));
const CAMPOS = Object.keys(ROTULOS_PRODUTO);
const decimos = (q) => Math.round(q * 10);
const umaCasa = (d) => d / 10;
// Consumo novo: entra depois de tudo o que já existe no mesmo dia (o id real será o maior).
const ID_NOVO = Number.MAX_SAFE_INTEGER;
export const ROTULO_ESTIMADO = "estimado (rateio por cabeça)";

const paraLinha = (m) => ({ id: m.id, data: m.data, tipo: m.tipo, decimos: decimos(m.quantidade), custoCentavos: m.custo_centavos });

function movsDoProduto(db, produtoId) {
  return db.prepare("SELECT id, data, tipo, quantidade, custo_centavos FROM movimentacoes_estoque WHERE produto_id = ?").all(produtoId).map(paraLinha);
}

// Situação de cada produto: saldo, valor em estoque e alerta. Valor em estoque (D1) = total
// comprado − custo já consumido (os custos gravados nos consumos).
function situacoes(db, produtoId = null) {
  const produtos = db.prepare("SELECT * FROM produtos WHERE (:id IS NULL OR id = :id) ORDER BY id").all({ id: produtoId });
  const movs = db
    .prepare("SELECT id, produto_id, data, tipo, quantidade, custo_centavos FROM movimentacoes_estoque WHERE (:id IS NULL OR produto_id = :id)")
    .all({ id: produtoId });
  const porProduto = new Map(produtos.map((p) => [p.id, []]));
  for (const m of movs) porProduto.get(m.produto_id).push(m);
  return produtos.map((p) => {
    const lista = porProduto.get(p.id);
    const t = linhaDoTempoEstoque(lista.map(paraLinha), decimos(p.estoque_minimo));
    const comprado = lista.filter((m) => m.tipo === "entrada").reduce((s, m) => s + m.custo_centavos, 0);
    const consumido = lista.filter((m) => m.tipo === "consumo").reduce((s, m) => s + m.custo_centavos, 0);
    const ativo = p.status === "ativo";
    return {
      p,
      saldoDecimos: t.saldoDecimos,
      valorCentavos: comprado - consumido,
      abaixoMinimo: ativo && t.saldoDecimos < decimos(p.estoque_minimo),
      abaixoDesde: ativo ? t.abaixoDesde : null,
      saldoApos: t.saldoApos,
      movimentacoes: lista.length,
      ultimaMovimentacao: lista.reduce((d, m) => (d === null || m.data > d ? m.data : d), null),
    };
  });
}

function item(s) {
  const { p } = s;
  return {
    id: p.id,
    nome: p.nome,
    categoria: p.categoria,
    categoriaRotulo: (ROTULO_CATEGORIA[p.categoria] ?? p.categoria),
    unidade: p.unidade,
    estoqueMinimo: p.estoque_minimo,
    saldo: umaCasa(s.saldoDecimos),
    valorEstimadoCentavos: s.valorCentavos,
    // Custo médio por unidade (kg, litro ou unidade) do que está em estoque.
    custoMedioCentavos: s.saldoDecimos ? multDiv(s.valorCentavos, 10, s.saldoDecimos) : null,
    abaixoMinimo: s.abaixoMinimo,
    status: p.status,
    observacoes: p.observacoes,
    movimentacoes: s.movimentacoes,
    ultimaMovimentacao: s.ultimaMovimentacao,
  };
}

// Para o Dashboard: produtos com saldo, valor e alerta (abaixoDesde = desde quando está abaixo).
export function resumoEstoque(db) {
  return situacoes(db).map((s) => ({ ...item(s), abaixoDesde: s.abaixoDesde }));
}

// Consumo dos últimos DIAS_CONSUMO dias (até hoje) e cobertura: quantos dias o saldo dura nesse
// ritmo. Só leitura das movimentações; nenhum número existente muda. Sem consumo ou produto
// inativo: consumoMedioDia e coberturaDias null (a tela mostra "—").
export const DIAS_CONSUMO = 30;
function coberturas(db, itens, hoje) {
  const desde = somarDias(hoje, -DIAS_CONSUMO);
  const porProduto = new Map(
    db
      .prepare(
        `SELECT produto_id, SUM(CAST(ROUND(quantidade * 10) AS INTEGER)) AS d
           FROM movimentacoes_estoque WHERE tipo = 'consumo' AND data > ? AND data <= ? GROUP BY produto_id`,
      )
      .all(desde, hoje)
      .map((r) => [r.produto_id, r.d]),
  );
  return itens.map((p) => {
    const d = p.status === "ativo" ? (porProduto.get(p.id) ?? 0) : 0;
    const saldo10 = Math.max(0, decimos(p.saldo));
    return {
      ...p,
      consumoMedioDia: d > 0 ? Math.round(d / DIAS_CONSUMO) / 10 : null,
      coberturaDias: d > 0 ? Math.floor((saldo10 * DIAS_CONSUMO) / d) : null,
    };
  });
}

// GET /api/estoque (com hoje: + consumoMedioDia e coberturaDias de cada produto)
export function listarEstoque(db, hoje = null) {
  const base = situacoes(db).map(item);
  const itens = hoje ? coberturas(db, base, hoje) : base;
  return {
    total: itens.length,
    itens,
    totais: {
      valorEstimadoCentavos: itens.reduce((t, p) => t + p.valorEstimadoCentavos, 0),
      abaixoMinimo: itens.filter((p) => p.abaixoMinimo).length,
    },
  };
}

// Quem estava em cada lote em cada dia (D3), pelo histórico: entrada, transferências e saída.
export function presenca(db) {
  const animais = db.prepare("SELECT id, data_entrada, data_saida, lote_id FROM animais ORDER BY id").all();
  const movs = db.prepare("SELECT animal_id, data, lote_origem_id, lote_destino_id FROM movimentacoes_animal ORDER BY animal_id, data, id").all();
  const porAnimal = new Map();
  for (const m of movs) {
    if (!porAnimal.has(m.animal_id)) porAnimal.set(m.animal_id, []);
    porAnimal.get(m.animal_id).push(m);
  }
  const lista = animais.map((a) => {
    const ms = porAnimal.get(a.id) ?? [];
    // Antes da 1ª transferência o animal estava no lote de origem dela; sem transferência, no atual.
    return { id: a.id, a: { data_entrada: a.data_entrada, data_saida: a.data_saida, lote_inicial: ms.length ? ms[0].lote_origem_id : a.lote_id }, ms };
  });
  const porId = new Map(lista.map((x) => [x.id, x]));
  // Acerto de desempenho: a mesma pergunta (lote, dia) se repete para cada animal e cada consumo;
  // guarda a resposta enquanto este objeto existir (ele é montado de novo a cada leitura do banco).
  const memo = new Map();
  return {
    // Ids em ordem crescente: é a ordem do rateio exato (o primeiro recebe o centavo que sobra).
    animaisNoLote: (loteId, data) => {
      const chave = `${loteId}|${data}`;
      if (!memo.has(chave)) memo.set(chave, Object.freeze(lista.filter((x) => loteNoDia(x.a, x.ms, data) === loteId).map((x) => x.id)));
      return memo.get(chave);
    },
    loteDoAnimal: (animalId, data) => {
      const x = porId.get(animalId);
      return x ? loteNoDia(x.a, x.ms, data) : null;
    },
  };
}

// Regrava o custo dos consumos do produto pelo custo médio móvel (D1). Roda dentro da transação,
// depois de gravar uma movimentação: uma compra ou um consumo com data anterior muda o custo médio
// dos consumos seguintes. Devolve quantos consumos tiveram o custo alterado.
function recalcularCustos(db, produtoId) {
  const movs = movsDoProduto(db, produtoId);
  const t = linhaDoTempoEstoque(movs);
  if (t.falha) throw new Error(`estoque: produto ${produtoId} ficaria sem saldo em ${t.falha.data}`);
  const regravar = db.prepare("UPDATE movimentacoes_estoque SET custo_centavos = ? WHERE id = ?");
  let n = 0;
  for (const m of movs) {
    if (m.tipo !== "consumo" || t.custos.get(m.id) === m.custoCentavos) continue;
    regravar.run(t.custos.get(m.id), m.id);
    n++;
  }
  return n;
}

// Alerta automático de estoque mínimo (spec 18), gravado na tabela alertas. Roda na mesma transação
// da movimentação (ou da edição do produto), depois do recálculo: saldo de hoje abaixo do mínimo e
// nenhum alerta aberto do produto -> cria um "novo"; já aberto -> atualiza o título com o saldo de
// agora; saldo de volta >= mínimo (ou produto inativo) -> o aberto vira "resolvido".
// Devolve "criado", "resolvido" ou null.
function sincronizarAlerta(db, produtoId, hoje) {
  const [s] = situacoes(db, produtoId);
  const abertos = db
    .prepare("SELECT id FROM alertas WHERE tipo = 'estoque_minimo' AND produto_id = ? AND status IN ('novo', 'visto') ORDER BY id")
    .all(produtoId);
  if (s.abaixoMinimo) {
    const titulo = tituloEstoqueMinimo(s.p.nome, umaCasa(s.saldoDecimos), s.p.estoque_minimo, s.p.unidade);
    if (abertos.length === 0) {
      db.prepare("INSERT INTO alertas (tipo, titulo, status, data_prevista, criado_em, produto_id) VALUES ('estoque_minimo', ?, 'novo', NULL, ?, ?)").run(titulo, s.abaixoDesde ?? hoje, produtoId);
      return "criado";
    }
    db.prepare("UPDATE alertas SET titulo = ? WHERE id = ?").run(titulo, abertos[0].id);
    return null;
  }
  if (abertos.length === 0) return null;
  db.prepare("UPDATE alertas SET status = 'resolvido' WHERE tipo = 'estoque_minimo' AND produto_id = ? AND status IN ('novo', 'visto')").run(produtoId);
  return "resolvido";
}

const buscarProduto = (db, id) => db.prepare("SELECT id, nome, unidade, status, categoria FROM produtos WHERE id = ?").get(id) ?? null;

// ---------- Produtos ----------

export function opcoesEstoque(db, hoje) {
  const lotes = db
    .prepare(
      `SELECT l.id, l.nome, l.especie, l.data_formacao, (SELECT COUNT(*) FROM animais a WHERE a.lote_id = l.id AND a.status = 'ativo') AS n
         FROM lotes l WHERE l.status = 'ativo' ORDER BY l.id`,
    )
    .all()
    .map((l) => ({ id: l.id, nome: l.nome, especie: l.especie, dataFormacao: l.data_formacao, animais: l.n }));
  return {
    hoje,
    categorias: categoriasProdutoComExtras(db),
    unidades: UNIDADES.map((u) => ({ ...u })),
    status: STATUS_PRODUTO.map((s) => ({ ...s })),
    produtos: situacoes(db)
      .filter((s) => s.p.status === "ativo")
      .map(item)
      .map((p) => ({ id: p.id, nome: p.nome, categoria: p.categoria, unidade: p.unidade, saldo: p.saldo, custoMedioCentavos: p.custoMedioCentavos })),
    lotes,
    limites: { ...LIMITES_ESTOQUE },
  };
}

// GET /api/estoque/produtos/:id: produto, histórico (mais novo primeiro) e auditoria.
export function detalheProduto(db, id) {
  const [s] = situacoes(db, id);
  if (!s) return null;
  const movimentacoes = db
    .prepare(
      `SELECT m.*, l.nome AS lote_nome, lc.id AS lancamento_id
         FROM movimentacoes_estoque m
         LEFT JOIN lotes l ON l.id = m.lote_id
         LEFT JOIN lancamentos lc ON lc.movimentacao_id = m.id
        WHERE m.produto_id = ?
        ORDER BY m.data DESC, CASE m.tipo WHEN 'entrada' THEN 1 ELSE 0 END, m.id DESC`,
    )
    .all(id)
    .map((m) => ({
      id: m.id,
      data: m.data,
      tipo: m.tipo,
      quantidade: m.quantidade,
      saldoApos: umaCasa(s.saldoApos.get(m.id)),
      custoUnitarioCentavos: m.custo_unitario_centavos,
      custoCentavos: m.custo_centavos,
      loteId: m.lote_id,
      loteNome: m.lote_nome,
      animaisNoLote: m.animais_no_lote,
      fornecedor: m.fornecedor,
      documento: m.documento,
      responsavel: m.responsavel,
      observacao: m.observacao,
      descricao: m.descricao,
      lancamentoId: m.lancamento_id,
      usuario: m.usuario,
      registradoEm: m.registrado_em,
    }));
  return {
    produto: { ...item(s), temMovimentacao: s.movimentacoes > 0 },
    movimentacoes,
    auditoria: lerAuditoria(db, "produto", id, ROTULOS_PRODUTO),
  };
}

const forma = (r) => ({
  id: r.id,
  nome: r.nome,
  categoria: r.categoria,
  unidade: r.unidade,
  estoqueMinimo: r.estoque_minimo,
  observacoes: r.observacoes,
  status: r.status,
});

function contextoProduto(db, modo, atual = null) {
  const s = atual ? situacoes(db, atual.id)[0] : null;
  return {
    categorias: categoriasProdutoComExtras(db),
    modo,
    atual,
    nomeEmUso: (nome, excetoId) =>
      db
        .prepare("SELECT id, nome FROM produtos")
        .all()
        .find((p) => p.id !== excetoId && chaveNome(p.nome) === chaveNome(nome))?.nome ?? null,
    temMovimentacao: s ? s.movimentacoes > 0 : false,
    saldoDecimos: s ? s.saldoDecimos : 0,
  };
}

// Devolve { ok: true, id } ou { ok: false, erros }.
export function criarProduto(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarProduto(entrada, contextoProduto(db, "criar"));
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO produtos (nome, categoria, unidade, estoque_minimo, status, observacoes)
         VALUES (:nome, :categoria, :unidade, :minimo, 'ativo', :obs)`,
      )
      .run({ nome: v.nome, categoria: v.categoria, unidade: v.unidade, minimo: v.estoqueMinimo, obs: v.observacoes });
    const id = Number(lastInsertRowid);
    gravarAuditoria(db, { entidade: "produto", acao: "criado", registroId: id, mudancas: mudancasCriacao(CAMPOS, v), agora, usuario });
    // Produto novo com mínimo > 0 já nasce abaixo do mínimo (saldo zero).
    const alerta = sincronizarAlerta(db, id, hoje);
    return { ok: true, id, alerta };
  });
}

// Devolve null (não existe), { ok: true, id, alterado } ou { ok: false, erros }.
export function editarProduto(db, id, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const linha = db.prepare("SELECT * FROM produtos WHERE id = ?").get(id);
  if (!linha) return null;
  const atual = forma(linha);
  const r = validarProduto(entrada, contextoProduto(db, "editar", atual));
  if (!r.ok) return r;
  const v = r.valores;
  const mudancas = mudancasEdicao(CAMPOS, atual, v);
  if (mudancas.length === 0) return { ok: true, id, alterado: false };
  return emTransacao(db, () => {
    db.prepare(
      `UPDATE produtos SET nome = :nome, categoria = :categoria, unidade = :unidade, estoque_minimo = :minimo,
                           observacoes = :obs, status = :status
        WHERE id = :id`,
    ).run({ id, nome: v.nome, categoria: v.categoria, unidade: v.unidade, minimo: v.estoqueMinimo, obs: v.observacoes, status: v.status });
    gravarAuditoria(db, { entidade: "produto", acao: "editado", registroId: id, mudancas, agora, usuario });
    // Mínimo novo ou produto inativado: o alerta acompanha.
    return { ok: true, id, alterado: true, alerta: sincronizarAlerta(db, id, hoje) };
  });
}

// ---------- Entrada por compra e consumo ----------

const CATEGORIA_DESPESA = (categoria) => (categoria === "medicamento_vacina" ? "Medicamentos e vacinas" : "Ração e insumos");

// POST /api/estoque/entradas: 1 movimentação + 1 despesa (origem compra_estoque), na mesma transação.
// Devolve { ok: true, movimentacaoId, lancamentoId, custoTotalCentavos, recalculados, descricao } ou { ok: false, erros }.
export function registrarEntrada(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarEntradaEstoque(entrada, { hoje, produto: (id) => buscarProduto(db, id) });
  if (!r.ok) return r;
  const v = r.valores;
  const p = buscarProduto(db, v.produtoId);
  const descricao = `Compra de ${qtdBR(umaCasa(v.decimos), p.unidade)} de ${p.nome}${v.fornecedor ? ` (${v.fornecedor})` : ""}`.slice(0, 200);
  return emTransacao(db, () => {
    const m = db
      .prepare(
        `INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, custo_unitario_centavos, custo_centavos, data, lote_id, animais_no_lote,
                                            fornecedor, documento, responsavel, observacao, descricao, usuario, registrado_em)
         VALUES (:produto, 'entrada', :qtd, :unit, :total, :data, NULL, NULL, :fornecedor, :documento, :responsavel, :obs, :descricao, :usuario, :agora)`,
      )
      .run({
        produto: v.produtoId,
        qtd: umaCasa(v.decimos),
        unit: v.custoUnitarioCentavos,
        total: v.custoTotalCentavos,
        data: v.data,
        fornecedor: v.fornecedor,
        documento: v.documento,
        responsavel: v.responsavel,
        obs: v.observacao,
        descricao,
        usuario,
        agora,
      });
    const movimentacaoId = Number(m.lastInsertRowid);
    const l = db
      .prepare(
        `INSERT INTO lancamentos (tipo, categoria, descricao, valor_centavos, data_competencia, origem, movimentacao_id, animal_id, lote_id, entrada_id)
         VALUES ('despesa', :categoria, :descricao, :valor, :data, 'compra_estoque', :mov, NULL, NULL, NULL)`,
      )
      .run({ categoria: CATEGORIA_DESPESA(p.categoria), descricao, valor: v.custoTotalCentavos, data: v.data, mov: movimentacaoId });
    const recalculados = recalcularCustos(db, v.produtoId);
    const alerta = sincronizarAlerta(db, v.produtoId, hoje);
    return { ok: true, movimentacaoId, lancamentoId: Number(l.lastInsertRowid), custoTotalCentavos: v.custoTotalCentavos, recalculados, alerta, descricao };
  });
}

// POST /api/estoque/consumos: baixa o estoque do produto e atribui o custo ao lote, sem lançamento.
// Recusa se o saldo ficar negativo em qualquer dia (inclusive com data passada) e se o lote não
// tinha animais no dia. Devolve { ok: true, movimentacaoId, custoCentavos, animaisNoLote, recalculados, ... }
// ou { ok: false, erros }.
export function registrarConsumo(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarConsumo(entrada, {
    hoje,
    produto: (id) => buscarProduto(db, id),
    lote: (id) => db.prepare("SELECT id, nome, status, data_formacao FROM lotes WHERE id = ?").get(id) ?? null,
  });
  if (!r.ok) return r;
  const v = r.valores;
  const p = buscarProduto(db, v.produtoId);
  const lote = db.prepare("SELECT nome FROM lotes WHERE id = ?").get(v.loteId);
  // Conferência e gravação na mesma transação (BEGIN IMMEDIATE): o saldo não muda no meio.
  return emTransacao(db, () => {
    const animais = presenca(db).animaisNoLote(v.loteId, v.data).length;
    if (animais === 0) return { ok: false, erros: { loteId: `O lote ${lote.nome} não tinha animais em ${dataBR(v.data)}: não há por quem dividir o custo.` } };
    const t = linhaDoTempoEstoque([...movsDoProduto(db, v.produtoId), { id: ID_NOVO, data: v.data, tipo: "consumo", decimos: v.decimos }]);
    if (t.falha) {
      const f = t.falha;
      const msg =
        f.id === ID_NOVO
          ? `Saldo de ${qtdBR(umaCasa(f.saldoDecimos), p.unidade)} em ${dataBR(f.data)}; consumo de ${qtdBR(umaCasa(f.decimos), p.unidade)}.`
          : `Com este consumo, o saldo ficaria negativo em ${dataBR(f.data)}: o consumo de ${qtdBR(umaCasa(f.decimos), p.unidade)} daquele dia teria só ${qtdBR(umaCasa(f.saldoDecimos), p.unidade)}.`;
      return { ok: false, erros: { quantidade: msg } };
    }
    const custo = t.custos.get(ID_NOVO);
    const m = db
      .prepare(
        `INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, custo_unitario_centavos, custo_centavos, data, lote_id, animais_no_lote,
                                            fornecedor, documento, responsavel, observacao, descricao, usuario, registrado_em)
         VALUES (:produto, 'consumo', :qtd, NULL, :custo, :data, :lote, :animais, NULL, NULL, :responsavel, :obs, :descricao, :usuario, :agora)`,
      )
      .run({
        produto: v.produtoId,
        qtd: umaCasa(v.decimos),
        custo,
        data: v.data,
        lote: v.loteId,
        animais,
        responsavel: v.responsavel,
        obs: v.observacao,
        descricao: `Consumo do lote ${lote.nome}`.slice(0, 200),
        usuario,
        agora,
      });
    const movimentacaoId = Number(m.lastInsertRowid);
    const recalculados = recalcularCustos(db, v.produtoId);
    const alerta = sincronizarAlerta(db, v.produtoId, hoje);
    const custoCentavos = db.prepare("SELECT custo_centavos c FROM movimentacoes_estoque WHERE id = ?").get(movimentacaoId).c;
    return { ok: true, movimentacaoId, custoCentavos, animaisNoLote: animais, recalculados, alerta, produtoNome: p.nome, loteNome: lote.nome, quantidade: qtdBR(umaCasa(v.decimos), p.unidade) };
  });
}

// ---------- Custo de alimentação ----------

function somarPorProduto(linhas) {
  const porProduto = new Map();
  for (const m of linhas) {
    const x = porProduto.get(m.produto_id) ?? { produtoId: m.produto_id, nome: m.produto_nome, unidade: m.unidade, decimos: 0, custoCentavos: 0 };
    x.decimos += decimos(m.quantidade);
    x.custoCentavos += m.custo_centavos;
    porProduto.set(m.produto_id, x);
  }
  return [...porProduto.values()]
    .sort((a, b) => a.produtoId - b.produtoId)
    .map(({ decimos: d, ...x }) => ({ produtoId: x.produtoId, nome: x.nome, unidade: x.unidade, quantidade: umaCasa(d), custoCentavos: x.custoCentavos }));
}

const SQL_CONSUMOS = `
  SELECT m.id, m.data, m.produto_id, p.nome AS produto_nome, p.unidade, m.quantidade, m.custo_centavos, m.lote_id,
         l.nome AS lote_nome, l.especie, m.responsavel, m.observacao, m.usuario, m.registrado_em
    FROM movimentacoes_estoque m
    JOIN produtos p ON p.id = m.produto_id
    JOIN lotes l ON l.id = m.lote_id
   WHERE m.tipo = 'consumo'`;

// Detalhe do lote: custo de alimentação de todo o histórico do lote.
export function custoAlimentacaoDoLote(db, loteId) {
  const linhas = db.prepare(`${SQL_CONSUMOS} AND m.lote_id = ? ORDER BY m.data, m.id`).all(loteId);
  return {
    totalCentavos: linhas.reduce((t, m) => t + m.custo_centavos, 0),
    fornecimentos: linhas.length,
    produtos: somarPorProduto(linhas),
  };
}

// GET /api/alimentacao: fornecimentos do período (mais novo primeiro) e custo por lote.
// filtros = { periodo, lote } já validados.
export function listarAlimentacao(db, filtros, hoje) {
  const periodo = { dias: filtros.periodo, ...intervaloPeriodo(hoje, filtros.periodo) };
  const linhas = db
    .prepare(`${SQL_CONSUMOS} AND m.data BETWEEN :inicio AND :fim AND (:lote IS NULL OR m.lote_id = :lote) ORDER BY m.data DESC, m.id DESC`)
    .all({ inicio: periodo.inicio, fim: periodo.fim, lote: filtros.lote });
  const pres = presenca(db);
  const fornecimentos = linhas.map((m) => ({
    id: m.id,
    data: m.data,
    produtoId: m.produto_id,
    produtoNome: m.produto_nome,
    unidade: m.unidade,
    quantidade: m.quantidade,
    custoCentavos: m.custo_centavos,
    loteId: m.lote_id,
    loteNome: m.lote_nome,
    animaisNoLote: pres.animaisNoLote(m.lote_id, m.data).length,
    responsavel: m.responsavel,
    observacao: m.observacao,
    usuario: m.usuario,
    registradoEm: m.registrado_em,
  }));
  const porLote = [...new Set(linhas.map((m) => m.lote_id))]
    .sort((a, b) => a - b)
    .map((loteId) => {
      const doLote = linhas.filter((m) => m.lote_id === loteId);
      return {
        loteId,
        loteNome: doLote[0].lote_nome,
        especie: doLote[0].especie,
        custoCentavos: doLote.reduce((t, m) => t + m.custo_centavos, 0),
        fornecimentos: doLote.length,
        produtos: somarPorProduto(doLote),
      };
    });
  return {
    periodo,
    filtros: { periodo: filtros.periodo, lote: filtros.lote },
    totalCentavos: porLote.reduce((t, l) => t + l.custoCentavos, 0),
    porLote,
    fornecimentos,
  };
}

// D3: parte estimada do animal = soma, em cada consumo do lote em que ele estava naquele dia,
// do custo dividido pelos animais do lote no dia (rateio exato: as partes somam o custo).
/** Todos os consumos, do mais antigo para o mais novo (base do custo de alimentação por animal). */
export function consumosEmOrdem(db) {
  return db.prepare(`${SQL_CONSUMOS} ORDER BY m.data, m.id`).all();
}

// ctx (opcional) = { pres, consumos } já lidos: o relatório de custos passa os mesmos para todos os
// animais em vez de reler o banco a cada um. O resultado é o mesmo.
export function custoAlimentacaoDoAnimal(db, animalId, ctx = {}) {
  const pres = ctx.pres ?? presenca(db);
  const porLote = new Map();
  let total = 0;
  let fornecimentos = 0;
  for (const m of ctx.consumos ?? consumosEmOrdem(db)) {
    if (pres.loteDoAnimal(animalId, m.data) !== m.lote_id) continue;
    const ids = pres.animaisNoLote(m.lote_id, m.data);
    const parte = ratear(m.custo_centavos, ids.length)[ids.indexOf(animalId)];
    total += parte;
    fornecimentos++;
    const x = porLote.get(m.lote_id) ?? { loteId: m.lote_id, loteNome: m.lote_nome, custoCentavos: 0, fornecimentos: 0 };
    x.custoCentavos += parte;
    x.fornecimentos++;
    porLote.set(m.lote_id, x);
  }
  return { estimado: true, rotulo: ROTULO_ESTIMADO, totalCentavos: total, fornecimentos, porLote: [...porLote.values()] };
}
