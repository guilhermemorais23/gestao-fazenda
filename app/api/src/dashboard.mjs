// Consultas do Dashboard "Visão geral" e de /api/filtros.
// Toda consulta é parametrizada; os filtros chegam aqui já validados (regras.mjs).
import { ESPECIES, PERIODOS, PERIODO_PADRAO, intervaloPeriodo, janelaDeMeses, somarDias, diasEntre } from "./regras.mjs";
import { SQL_ULTIMA_PESAGEM } from "./pesagens.mjs";
import { resumoEstoque } from "./estoque.mjs";

const umaCasa = (n) => Math.round(n * 10) / 10;
const ROTULO_RESULTADO = "Resultado simplificado (receitas − despesas)";

// Mesmo trecho em todas as consultas de animal: (:especie IS NULL OR ...) evita montar SQL com texto.
const FILTRO_ANIMAL = "(:especie IS NULL OR a.especie = :especie) AND (:lote IS NULL OR a.lote_id = :lote)";

export function listarLotes(db) {
  return db.prepare("SELECT id, nome, especie FROM lotes ORDER BY id").all().map((l) => ({ ...l }));
}

export function montarFiltros(db) {
  return {
    periodos: PERIODOS.map((p) => ({ valor: p.valor, rotulo: p.rotulo, padrao: p.valor === PERIODO_PADRAO })),
    especies: ESPECIES.map((e) => ({ ...e })),
    lotes: listarLotes(db),
  };
}

function cardsDeRebanho(db, pa) {
  const porEspecie = Object.fromEntries(
    db
      .prepare(`SELECT a.especie, COUNT(*) AS n FROM animais a WHERE a.status = 'ativo' AND ${FILTRO_ANIMAL} GROUP BY a.especie`)
      .all(pa)
      .map((r) => [r.especie, r.n]),
  );
  const confinamento = db
    .prepare(
      `SELECT COUNT(*) AS n
         FROM animais a
         LEFT JOIN locais la ON la.id = a.local_id
         LEFT JOIN lotes  l  ON l.id  = a.lote_id
         LEFT JOIN locais ll ON ll.id = l.local_id
        WHERE a.status = 'ativo' AND ${FILTRO_ANIMAL}
          AND (la.tipo = 'confinamento' OR ll.tipo = 'confinamento')`,
    )
    .get(pa).n;
  // Peso em décimos de kg inteiros: a soma fica exata.
  const peso = db
    .prepare(
      `SELECT COUNT(*) AS n, SUM(CAST(ROUND(p.peso_kg * 10) AS INTEGER)) AS decimos
         FROM animais a
         JOIN pesagens p ON p.id = ${SQL_ULTIMA_PESAGEM}
        WHERE a.status = 'ativo' AND ${FILTRO_ANIMAL}`,
    )
    .get(pa);
  const especies = {
    bovinos: porEspecie.bovino ?? 0,
    ovinos: porEspecie.ovino ?? 0,
    equinos: porEspecie.equino ?? 0,
  };
  return {
    total: especies.bovinos + especies.ovinos + especies.equinos,
    especies,
    confinamento,
    pesoMedioKg: peso.n ? Math.round(peso.decimos / peso.n) / 10 : null,
    animaisPesados: peso.n,
  };
}

// Saldo e valor vêm de estoque.mjs (D1: valor em estoque = total comprado − custo consumido).
function estoque(db) {
  return resumoEstoque(db).map((p) => ({
    id: p.id,
    nome: p.nome,
    unidade: p.unidade,
    saldoKg: p.saldo,
    minimoKg: p.estoqueMinimo,
    valorEstimadoCentavos: p.valorEstimadoCentavos,
    abaixoMinimo: p.abaixoMinimo,
  }));
}

function inicioDaSemana(iso) {
  const diaSemana = new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = domingo
  return somarDias(iso, -((diaSemana + 6) % 7)); // segunda-feira
}

// Barras do financeiro: semanas (seg–dom) em 30 dias, meses em 90/365; a 1ª e a última
// são cortadas no início/fim do período, então as barras somam exatamente o card.
function barrasFinanceiras(db, periodo, agrupamento) {
  const barras = [];
  const porChave = new Map();
  for (let d = periodo.inicio; d <= periodo.fim; d = somarDias(d, 1)) {
    const chave = agrupamento === "semana" ? inicioDaSemana(d) : d.slice(0, 7);
    let barra = porChave.get(chave);
    if (!barra) {
      barra = { inicio: d, fim: d, receitasCentavos: 0, despesasCentavos: 0 };
      porChave.set(chave, barra);
      barras.push(barra);
    }
    barra.fim = d;
  }
  const porDia = db
    .prepare(
      `SELECT data_competencia AS data, tipo, SUM(valor_centavos) AS total
         FROM lancamentos WHERE data_competencia BETWEEN :inicio AND :fim AND status <> 'cancelado'
        GROUP BY data_competencia, tipo`,
    )
    .all({ inicio: periodo.inicio, fim: periodo.fim });
  for (const r of porDia) {
    const barra = porChave.get(agrupamento === "semana" ? inicioDaSemana(r.data) : r.data.slice(0, 7));
    if (r.tipo === "receita") barra.receitasCentavos += r.total;
    else barra.despesasCentavos += r.total;
  }
  return barras;
}

// Mês com poucas pesagens dá média enganosa (ex.: 1 equino puxando a média para cima).
const MINIMO_PESAGENS = 3;

// O gráfico mostra sempre os últimos 6 meses de calendário, qualquer que seja o filtro Período:
// com 30 dias haveria só 1 ou 2 meses e nenhuma linha de evolução.
const MESES_DO_GRAFICO = 6;

// Uma série por grupo de manejo: cada lote (ordem do id) e, para ativos sem lote, uma por
// espécie (hoje só equinos). Misturar grupos parece perda de peso quando muda quem foi pesado no mês.
function pesoPorGrupo(db, pa, hoje) {
  const janela = janelaDeMeses(hoje, MESES_DO_GRAFICO);
  const linhas = db
    .prepare(
      `SELECT a.lote_id, a.especie, substr(p.data, 1, 7) AS mes, COUNT(*) AS n,
              SUM(CAST(ROUND(p.peso_kg * 10) AS INTEGER)) AS decimos
         FROM pesagens p JOIN animais a ON a.id = p.animal_id
        WHERE a.status = 'ativo' AND ${FILTRO_ANIMAL} AND p.data BETWEEN :inicio AND :fim AND p.anulada_em IS NULL
        GROUP BY a.lote_id, CASE WHEN a.lote_id IS NULL THEN a.especie END, mes
       HAVING COUNT(*) >= :minimo
        ORDER BY mes`,
    )
    .all({ ...pa, inicio: janela.primeiroDia, fim: janela.ultimoDia, minimo: MINIMO_PESAGENS });
  const grupos = [
    ...listarLotes(db).map((l) => ({ chave: `lote-${l.id}`, rotulo: l.nome, especie: l.especie, loteId: l.id })),
    ...ESPECIES.map((e) => ({ chave: `sem-lote-${e.valor}`, rotulo: `${e.rotulo} (sem lote)`, especie: e.valor, loteId: null })),
  ];
  const chaveDaLinha = (r) => (r.lote_id === null ? `sem-lote-${r.especie}` : `lote-${r.lote_id}`);
  const series = grupos
    .map((g) => ({
      ...g,
      pontos: linhas
        .filter((r) => chaveDaLinha(r) === g.chave)
        .map((r) => ({ mes: r.mes, pesoMedioKg: Math.round(r.decimos / r.n) / 10, pesagens: r.n })),
    }))
    .filter((s) => s.pontos.length > 0);
  return {
    agrupamento: "mes",
    minimoPesagens: MINIMO_PESAGENS,
    janela: { meses: janela.meses, inicio: janela.inicio, fim: janela.fim },
    independeDoPeriodo: true,
    series,
  };
}

// Só os abertos (novo/visto). O de estoque mínimo é automático (estoque.mjs): abre quando o saldo
// cai abaixo do mínimo e é resolvido quando volta, na mesma transação da movimentação.
function alertas(db, hoje) {
  return db
    .prepare(
      `SELECT al.id, al.tipo, al.titulo, al.status, al.data_prevista, al.criado_em,
              l.nome AS lote_nome, an.codigo AS animal_codigo, p.nome AS produto_nome
         FROM alertas al
         LEFT JOIN lotes l ON l.id = al.lote_id
         LEFT JOIN animais an ON an.id = al.animal_id
         LEFT JOIN produtos p ON p.id = al.produto_id
        WHERE al.status IN ('novo', 'visto')
        ORDER BY al.data_prevista IS NOT NULL, al.data_prevista, al.id`,
    )
    .all()
    .map((r) => ({
      id: r.id,
      tipo: r.tipo,
      titulo: r.titulo,
      status: r.status,
      dataPrevista: r.data_prevista,
      diasParaPrazo: r.data_prevista ? diasEntre(hoje, r.data_prevista) : null,
      criadoEm: r.criado_em,
      loteNome: r.lote_nome,
      animalCodigo: r.animal_codigo,
      produtoNome: r.produto_nome,
    }));
}

const PLURAL = { bovino: "bovinos", ovino: "ovinos", equino: "equinos" };
// Na linha de estoque a coluna "codigo" leva a unidade do produto.
const unidadeTexto = (unidade, q) => (unidade === "kg" || q === 1 ? unidade : `${unidade}s`);

// Últimas 8 atividades. Eventos de animal respeitam espécie/lote; estoque e lançamentos
// manuais (não cancelados) são da fazenda toda. Lançamentos automáticos (compra/venda) não entram de novo:
// já aparecem como a entrada/venda do animal ou a entrada de estoque, com o valor junto.
function atividades(db, pa, hoje) {
  const linhas = db
    .prepare(
      `SELECT * FROM (
         SELECT a.data_entrada AS data, 'entrada_animal' AS tipo, 2 AS prioridade, MIN(a.id) AS chave,
                a.especie, a.lote_id, COUNT(*) AS quantidade, MIN(a.codigo) AS codigo,
                a.origem_entrada AS detalhe, MAX(lc.valor_centavos) AS valor, NULL AS peso_decimos
           FROM animais a LEFT JOIN lancamentos lc ON lc.id = a.compra_lancamento_id
          WHERE ${FILTRO_ANIMAL} AND a.data_entrada <= :hoje
          GROUP BY a.data_entrada, a.especie, a.lote_id, a.origem_entrada
         UNION ALL
         SELECT v.data, 'venda_animal', 1, MIN(a.id), a.especie, a.lote_id, COUNT(*), MIN(a.codigo),
                NULL, SUM(va.valor_centavos), NULL
           FROM vendas v
           JOIN venda_animais va ON va.venda_id = v.id
           JOIN animais a ON a.id = va.animal_id
          WHERE ${FILTRO_ANIMAL} AND v.data <= :hoje
          GROUP BY v.id, a.especie, a.lote_id
         UNION ALL
         SELECT p.data, 'pesagem', 3, MIN(a.id), a.especie, a.lote_id, COUNT(*), MIN(a.codigo),
                NULL, NULL, SUM(CAST(ROUND(p.peso_kg * 10) AS INTEGER))
           FROM pesagens p JOIN animais a ON a.id = p.animal_id
          WHERE ${FILTRO_ANIMAL} AND p.data <= :hoje AND p.anulada_em IS NULL
          GROUP BY p.data, a.especie, a.lote_id
         UNION ALL
         SELECT m.data, CASE m.tipo WHEN 'entrada' THEN 'estoque_entrada' ELSE 'estoque_consumo' END,
                CASE m.tipo WHEN 'entrada' THEN 4 ELSE 5 END, m.id, NULL, m.lote_id, m.quantidade, pr.unidade,
                pr.nome, le.valor_centavos, NULL
           FROM movimentacoes_estoque m
           JOIN produtos pr ON pr.id = m.produto_id
           LEFT JOIN lancamentos le ON le.movimentacao_id = m.id
          WHERE m.data <= :hoje
         UNION ALL
         SELECT l.data_competencia, l.tipo, 6, l.id, NULL, l.lote_id, NULL, NULL,
                l.descricao, l.valor_centavos, NULL
           FROM lancamentos l
          WHERE l.origem = 'manual' AND l.status <> 'cancelado' AND l.data_competencia <= :hoje
       ) AS x
       ORDER BY data DESC, prioridade, chave DESC
       LIMIT 8`,
    )
    .all({ ...pa, hoje });
  const nomesLote = new Map(listarLotes(db).map((l) => [l.id, l.nome]));

  return linhas.map((r) => {
    let descricao;
    let animalCodigo = null;
    if (r.tipo === "entrada_animal") {
      animalCodigo = r.quantidade === 1 ? r.codigo : null;
      descricao =
        (r.quantidade === 1 ? `Entrada do ${r.codigo}` : `Entrada de ${r.quantidade} ${PLURAL[r.especie]}`) +
        (r.detalhe === "compra" ? " (compra)" : "");
    } else if (r.tipo === "venda_animal") {
      // Parte 7: uma venda pode ter vários animais (agrupados por espécie e lote).
      animalCodigo = r.quantidade === 1 ? r.codigo : null;
      descricao = r.quantidade === 1 ? `Venda do ${r.codigo}` : `Venda de ${r.quantidade} ${PLURAL[r.especie]}`;
    } else if (r.tipo === "pesagem") {
      animalCodigo = r.quantidade === 1 ? r.codigo : null;
      descricao = r.quantidade === 1 ? `Pesagem do ${r.codigo}` : `Pesagem de ${r.quantidade} ${PLURAL[r.especie]}`;
    } else if (r.tipo === "estoque_entrada") {
      descricao = `Entrada de ${umaCasa(r.quantidade)} ${unidadeTexto(r.codigo, r.quantidade)} de ${r.detalhe}`;
    } else if (r.tipo === "estoque_consumo") {
      descricao = `Consumo de ${umaCasa(r.quantidade)} ${unidadeTexto(r.codigo, r.quantidade)} de ${r.detalhe}`;
    } else {
      descricao = r.detalhe;
    }
    return {
      data: r.data,
      tipo: r.tipo,
      descricao,
      especie: r.especie,
      loteId: r.lote_id,
      loteNome: r.lote_id ? nomesLote.get(r.lote_id) : null,
      animalCodigo,
      quantidade: r.quantidade === null ? null : umaCasa(r.quantidade),
      pesoMedioKg: r.peso_decimos === null ? null : Math.round(r.peso_decimos / r.quantidade) / 10,
      valorCentavos: r.valor,
    };
  });
}

// ---------- Topo da Visão geral (KPIs com variação contra o período anterior) ----------

// Variação em %, 1 casa; null sem base (anterior 0 ou sem dado). Base negativa usa o módulo.
export function variacaoPct(atual, anterior) {
  if (atual === null || anterior === null || anterior === 0) return null;
  return umaCasa(((atual - anterior) / Math.abs(anterior)) * 100);
}

// Ativo numa data: já tinha entrado e ainda não tinha saído (a saída tira o animal no próprio dia).
const ATIVO_EM = "a.data_entrada <= :data AND (a.data_saida IS NULL OR a.data_saida > :data)";

function rebanhoEm(db, pa, data) {
  return db.prepare(`SELECT COUNT(*) AS n FROM animais a WHERE ${ATIVO_EM} AND ${FILTRO_ANIMAL}`).get({ ...pa, data }).n;
}

// Peso médio numa data: última pesagem válida até a data de cada animal ativo nela.
function pesoMedioEm(db, pa, data) {
  const r = db
    .prepare(
      `SELECT COUNT(*) AS n, SUM(CAST(ROUND(p.peso_kg * 10) AS INTEGER)) AS decimos
         FROM animais a
         JOIN pesagens p ON p.id = (SELECT p2.id FROM pesagens p2 WHERE p2.animal_id = a.id AND p2.anulada_em IS NULL
                                       AND p2.data <= :data ORDER BY p2.data DESC, p2.id DESC LIMIT 1)
        WHERE ${ATIVO_EM} AND ${FILTRO_ANIMAL}`,
    )
    .get({ ...pa, data });
  return r.n ? Math.round(r.decimos / r.n) / 10 : null;
}

// Saldo em kg (só produtos em kg, D2) somando as movimentações até a data.
function estoqueKgEm(db, data) {
  const r = db
    .prepare(
      `SELECT COALESCE(SUM(CASE m.tipo WHEN 'entrada' THEN m.quantidade ELSE -m.quantidade END), 0) AS saldo
         FROM movimentacoes_estoque m JOIN produtos p ON p.id = m.produto_id
        WHERE p.unidade = 'kg' AND m.data <= :data`,
    )
    .get({ data });
  return umaCasa(r.saldo);
}

function totaisFinanceiros(db, inicio, fim) {
  return db
    .prepare(
      `SELECT COALESCE(SUM(CASE tipo WHEN 'receita' THEN valor_centavos END), 0) AS receitas,
              COALESCE(SUM(CASE tipo WHEN 'despesa' THEN valor_centavos END), 0) AS despesas
         FROM lancamentos WHERE data_competencia BETWEEN :inicio AND :fim AND status <> 'cancelado'`,
    )
    .get({ inicio, fim });
}

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

// Semanal e mensal cobrem o período inteiro (somam os totais). Se um mês se repete (365 dias
// pega dezembro de dois anos), todos os rótulos levam o ano: "dez/25".
function seriesFinanceiras(db, periodo) {
  const semanal = barrasFinanceiras(db, periodo, "semana").map((b, i) => ({
    rotulo: `Sem ${i + 1}`,
    receitasCentavos: b.receitasCentavos,
    despesasCentavos: b.despesasCentavos,
  }));
  const meses = barrasFinanceiras(db, periodo, "mes");
  const nomes = meses.map((b) => MESES_CURTOS[Number(b.inicio.slice(5, 7)) - 1]);
  const repete = new Set(nomes).size !== nomes.length;
  const mensal = meses.map((b, i) => ({
    rotulo: repete ? `${nomes[i]}/${b.inicio.slice(2, 4)}` : nomes[i],
    receitasCentavos: b.receitasCentavos,
    despesasCentavos: b.despesasCentavos,
  }));
  return { semanal, mensal };
}

// O período anterior tem a mesma duração e termina na véspera do início do atual.
// Fica fora de montarDashboard: parte2-igual.test.mjs congela o objeto dele por hash.
export function montarTopo(db, filtros, hoje) {
  const periodo = { dias: filtros.periodo, ...intervaloPeriodo(hoje, filtros.periodo) };
  const pa = { especie: filtros.especie, lote: filtros.lote };
  const fimAnt = somarDias(periodo.inicio, -1);
  const iniAnt = somarDias(fimAnt, -(periodo.dias - 1));
  const rebanho = rebanhoEm(db, pa, periodo.fim);
  const estoqueKg = estoqueKgEm(db, periodo.fim);
  const atual = totaisFinanceiros(db, periodo.inicio, periodo.fim);
  const anterior = totaisFinanceiros(db, iniAnt, fimAnt);
  const resultado = atual.receitas - atual.despesas;
  const series = seriesFinanceiras(db, periodo);
  return {
    rebanho: { atual: rebanho, variacaoPct: variacaoPct(rebanho, rebanhoEm(db, pa, fimAnt)) },
    estoqueKg: { atual: estoqueKg, variacaoPct: variacaoPct(estoqueKg, estoqueKgEm(db, fimAnt)) },
    financeiro: { resultadoCentavos: resultado, variacaoPct: variacaoPct(resultado, anterior.receitas - anterior.despesas) },
    tarefas: { pendentes: db.prepare("SELECT COUNT(*) AS n FROM tarefas WHERE status = 'pendente'").get().n },
    pesoMedio: { variacaoPct: variacaoPct(pesoMedioEm(db, pa, periodo.fim), pesoMedioEm(db, pa, fimAnt)) },
    financeiroSemanal: series.semanal,
    financeiroMensal: series.mensal,
    receitasTotalCentavos: atual.receitas,
    despesasTotalCentavos: atual.despesas,
  };
}

// filtros = { periodo, especie, lote } já validados; hoje = "AAAA-MM-DD".
export function montarDashboard(db, filtros, hoje) {
  const periodo = { dias: filtros.periodo, ...intervaloPeriodo(hoje, filtros.periodo) };
  const pa = { especie: filtros.especie, lote: filtros.lote };
  // Financeiro e estoque são sempre da fazenda toda; avisamos quando há filtro de animal.
  const fazendaToda = filtros.especie !== null || filtros.lote !== null;

  const fazenda = db.prepare("SELECT nome, municipio, uf, area_ha, ficticio, data_referencia FROM fazenda WHERE id = 1").get();
  const rebanho = cardsDeRebanho(db, pa);
  const produtos = estoque(db);
  // Card de ração: soma só o que é em kg (D2: sem conversão de litro ou unidade).
  const saldoKg = umaCasa(produtos.filter((p) => p.unidade === "kg").reduce((s, p) => s + p.saldoKg, 0));
  const totais = totaisFinanceiros(db, periodo.inicio, periodo.fim);
  const resultado = totais.receitas - totais.despesas;
  const agrupamento = filtros.periodo === 30 ? "semana" : "mes";

  return {
    ficticio: fazenda ? fazenda.ficticio === 1 : true,
    fazenda: fazenda ? { nome: fazenda.nome, municipio: fazenda.municipio, uf: fazenda.uf, areaHa: fazenda.area_ha } : null,
    dataReferencia: fazenda?.data_referencia ?? null,
    hoje,
    periodo,
    filtros: { periodo: filtros.periodo, especie: filtros.especie, lote: filtros.lote },
    semResultado: rebanho.total === 0,
    cards: {
      animaisAtivos: { total: rebanho.total },
      especies: rebanho.especies,
      confinamento: { total: rebanho.confinamento },
      pesoMedio: { kg: rebanho.pesoMedioKg, animaisPesados: rebanho.animaisPesados },
      estoque: {
        saldoKg,
        valorEstimadoCentavos: produtos.reduce((s, p) => s + p.valorEstimadoCentavos, 0),
        produtos,
        fazendaToda,
      },
      despesas: { valorCentavos: totais.despesas, fazendaToda },
      receitas: { valorCentavos: totais.receitas, fazendaToda },
      resultado: { valorCentavos: resultado, negativo: resultado < 0, rotulo: ROTULO_RESULTADO, fazendaToda },
    },
    blocos: {
      rebanho: ESPECIES.map((e) => ({ especie: e.valor, rotulo: e.rotulo, quantidade: rebanho.especies[PLURAL[e.valor]] })),
      peso: pesoPorGrupo(db, pa, hoje),
      financeiro: { agrupamento, fazendaToda, barras: barrasFinanceiras(db, periodo, agrupamento) },
      estoqueCritico: produtos
        .filter((p) => p.abaixoMinimo)
        .map((p) => ({ id: p.id, nome: p.nome, unidade: p.unidade, saldoKg: p.saldoKg, minimoKg: p.minimoKg, faltaKg: umaCasa(p.minimoKg - p.saldoKg) })),
      alertas: alertas(db, hoje),
      atividades: atividades(db, pa, hoje),
    },
  };
}
