// Relatórios (Parte 8, spec 19): 8 relatórios na tela e em CSV. Só leitura.
// CSV com ";" e vírgula decimal (Excel em português), UTF-8 com BOM, e proteção contra fórmula:
// célula que começa com = + - @ (ou tab/CR) ganha um apóstrofo na frente.
import { contextoDeCustos, custoDoAnimal, custosPorLote } from "./custos.mjs";
import { CATEGORIAS, ESPECIES, dataBR, somarDias } from "./regras.mjs";
import { TIPOS_MANEJO } from "./regras-manejo.mjs";

export const RELATORIOS = [
  { chave: "inventario", titulo: "Inventário de animais", descricao: "Todos os animais por espécie, lote e status, com o último peso.", periodo: false, dinheiro: false },
  { chave: "pesagens", titulo: "Pesagens", descricao: "Pesagens do período (as anuladas aparecem marcadas).", periodo: true, dinheiro: false },
  { chave: "movimentacoes", titulo: "Movimentações de animais", descricao: "Transferências de lote e local do período.", periodo: true, dinheiro: false },
  { chave: "estoque", titulo: "Entradas e saídas de estoque", descricao: "Compras e consumos de ração e insumos do período.", periodo: true, dinheiro: false },
  { chave: "consumo", titulo: "Consumo de ração por lote", descricao: "Quantidade e custo atribuído a cada lote no período.", periodo: true, dinheiro: false },
  { chave: "manejos", titulo: "Manejos sanitários", descricao: "Vacinas, vermifugações, tratamentos e exames do período.", periodo: true, dinheiro: false },
  { chave: "financeiro", titulo: "Receitas e despesas", descricao: "Lançamentos do período (cancelados fora das somas).", periodo: true, dinheiro: true },
  { chave: "custos", titulo: "Custo estimado por animal e lote", descricao: "Aquisição + alimentação + sanidade + outros (estimado).", periodo: false, dinheiro: true },
];
export const PERIODOS_RELATORIO = [30, 90, 365, "todos"];
const NOME_ESPECIE = Object.fromEntries(ESPECIES.map((e) => [e.valor, e.rotulo]));
const NOME_CATEGORIA = Object.fromEntries(Object.values(CATEGORIAS).flat().map((c) => [c.valor, c.rotulo]));
const NOME_MANEJO = Object.fromEntries(TIPOS_MANEJO.map((t) => [t.valor, t.rotulo]));
const STATUS_LANC = { previsto: "Previsto", pendente: "Pendente", pago: "Pago/recebido", cancelado: "Cancelado" };

export function validarRelatorio(chave, q) {
  const r = RELATORIOS.find((x) => x.chave === chave);
  if (!r) return { ok: false, naoEncontrado: true };
  let periodo = 90;
  if (q.periodo !== undefined && q.periodo !== "") {
    const p = q.periodo === "todos" ? "todos" : Number(q.periodo);
    if (!PERIODOS_RELATORIO.includes(p)) return { ok: false, erro: "Período inválido: use 30, 90, 365 ou todos." };
    periodo = p;
  }
  return { ok: true, relatorio: r, periodo };
}

const col = (chave, rotulo, tipo = "texto") => ({ chave, rotulo, tipo });
const inicioDe = (periodo, hoje) => (periodo === "todos" ? "0000-01-01" : somarDias(hoje, -(periodo - 1)));

const GERADORES = {
  inventario(db) {
    const linhas = db
      .prepare(
        `SELECT a.codigo, a.nome, a.especie, a.categoria, a.sexo, a.raca, a.status, l.nome AS lote, lc.nome AS local,
                (SELECT p.peso_kg FROM pesagens p WHERE p.animal_id = a.id AND p.anulada_em IS NULL ORDER BY p.data DESC, p.id DESC LIMIT 1) AS peso,
                (SELECT p.data FROM pesagens p WHERE p.animal_id = a.id AND p.anulada_em IS NULL ORDER BY p.data DESC, p.id DESC LIMIT 1) AS data_peso
           FROM animais a LEFT JOIN lotes l ON l.id = a.lote_id LEFT JOIN locais lc ON lc.id = a.local_id
          ORDER BY a.status, a.especie, a.codigo`,
      )
      .all()
      .map((a) => ({ ...a, especie: NOME_ESPECIE[a.especie], categoria: NOME_CATEGORIA[a.categoria] ?? a.categoria, status: a.status === "ativo" ? "Ativo" : a.status === "vendido" ? "Vendido" : a.status === "morto" ? "Morto" : a.status }));
    const ativos = linhas.filter((a) => a.status === "Ativo").length;
    return {
      colunas: [col("codigo", "Código"), col("nome", "Nome"), col("especie", "Espécie"), col("categoria", "Categoria"), col("sexo", "Sexo"), col("raca", "Raça"), col("lote", "Lote"), col("local", "Local"), col("status", "Status"), col("peso", "Último peso (kg)", "numero"), col("data_peso", "Data do peso", "data")],
      linhas,
      resumo: [`${linhas.length} animais`, `${ativos} ativos`],
    };
  },
  pesagens(db, inicio, hoje) {
    const linhas = db
      .prepare(
        `SELECT p.data, a.codigo, a.especie, p.peso_kg AS peso, p.tipo, p.responsavel, CASE WHEN p.anulada_em IS NULL THEN 'Não' ELSE 'Sim' END AS anulada
           FROM pesagens p JOIN animais a ON a.id = p.animal_id WHERE p.data BETWEEN ? AND ? ORDER BY p.data DESC, a.codigo`,
      )
      .all(inicio, hoje)
      .map((p) => ({ ...p, especie: NOME_ESPECIE[p.especie] }));
    return {
      colunas: [col("data", "Data", "data"), col("codigo", "Animal"), col("especie", "Espécie"), col("peso", "Peso (kg)", "numero"), col("tipo", "Tipo"), col("responsavel", "Responsável"), col("anulada", "Anulada")],
      linhas,
      resumo: [`${linhas.filter((p) => p.anulada === "Não").length} pesagens válidas`],
    };
  },
  movimentacoes(db, inicio, hoje) {
    const linhas = db
      .prepare(
        `SELECT m.data, a.codigo, lo.nome AS lote_origem, ld.nome AS lote_destino, co.nome AS local_origem, cd.nome AS local_destino, m.motivo
           FROM movimentacoes_animal m JOIN animais a ON a.id = m.animal_id
           LEFT JOIN lotes lo ON lo.id = m.lote_origem_id LEFT JOIN lotes ld ON ld.id = m.lote_destino_id
           LEFT JOIN locais co ON co.id = m.local_origem_id LEFT JOIN locais cd ON cd.id = m.local_destino_id
          WHERE m.data BETWEEN ? AND ? ORDER BY m.data DESC, a.codigo`,
      )
      .all(inicio, hoje);
    return {
      colunas: [col("data", "Data", "data"), col("codigo", "Animal"), col("lote_origem", "Lote de origem"), col("lote_destino", "Lote de destino"), col("local_origem", "Local de origem"), col("local_destino", "Local de destino"), col("motivo", "Motivo")],
      linhas,
      resumo: [`${linhas.length} movimentações`],
    };
  },
  estoque(db, inicio, hoje) {
    const linhas = db
      .prepare(
        `SELECT m.data, p.nome AS produto, CASE m.tipo WHEN 'entrada' THEN 'Entrada' ELSE 'Consumo' END AS tipo, m.quantidade, p.unidade, m.custo_centavos AS custo,
                l.nome AS lote, m.fornecedor
           FROM movimentacoes_estoque m JOIN produtos p ON p.id = m.produto_id LEFT JOIN lotes l ON l.id = m.lote_id
          WHERE m.data BETWEEN ? AND ? ORDER BY m.data DESC, m.id DESC`,
      )
      .all(inicio, hoje);
    return {
      colunas: [col("data", "Data", "data"), col("produto", "Produto"), col("tipo", "Tipo"), col("quantidade", "Quantidade", "numero"), col("unidade", "Unidade"), col("custo", "Valor/custo (R$)", "moeda"), col("lote", "Lote"), col("fornecedor", "Fornecedor")],
      linhas,
      resumo: [`${linhas.filter((m) => m.tipo === "Entrada").length} entradas`, `${linhas.filter((m) => m.tipo === "Consumo").length} consumos`],
    };
  },
  consumo(db, inicio, hoje) {
    const linhas = db
      .prepare(
        `SELECT l.nome AS lote, p.nome AS produto, p.unidade, SUM(m.quantidade) AS quantidade, SUM(m.custo_centavos) AS custo, COUNT(*) AS fornecimentos
           FROM movimentacoes_estoque m JOIN produtos p ON p.id = m.produto_id JOIN lotes l ON l.id = m.lote_id
          WHERE m.tipo = 'consumo' AND m.data BETWEEN ? AND ? GROUP BY l.id, p.id ORDER BY l.nome, p.nome`,
      )
      .all(inicio, hoje)
      .map((r) => ({ ...r, quantidade: Math.round(r.quantidade * 10) / 10 }));
    return {
      colunas: [col("lote", "Lote"), col("produto", "Produto"), col("quantidade", "Quantidade", "numero"), col("unidade", "Unidade"), col("fornecimentos", "Fornecimentos", "numero"), col("custo", "Custo atribuído (R$)", "moeda")],
      linhas,
      resumo: [`Custo atribuído: ${(linhas.reduce((s, r) => s + r.custo, 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`],
    };
  },
  manejos(db, inicio, hoje) {
    const linhas = db
      .prepare(
        `SELECT e.data, e.tipo, e.produto, COALESCE(a.codigo, 'Lote ' || l.nome) AS alvo, e.animais_no_lote AS animais, e.responsavel, e.veterinario,
                e.custo_centavos AS custo, e.proxima_data, CASE WHEN e.anulado_em IS NULL THEN 'Não' ELSE 'Sim' END AS anulado
           FROM eventos_sanitarios e LEFT JOIN animais a ON a.id = e.animal_id LEFT JOIN lotes l ON l.id = e.lote_id
          WHERE e.data BETWEEN ? AND ? ORDER BY e.data DESC, e.id DESC`,
      )
      .all(inicio, hoje)
      .map((e) => ({ ...e, tipo: NOME_MANEJO[e.tipo] ?? e.tipo, animais: e.animais ?? 1 }));
    return {
      colunas: [col("data", "Data", "data"), col("tipo", "Tipo"), col("produto", "Produto/procedimento"), col("alvo", "Animal/lote"), col("animais", "Animais", "numero"), col("responsavel", "Responsável"), col("veterinario", "Veterinário"), col("custo", "Custo (R$)", "moeda"), col("proxima_data", "Próxima data", "data"), col("anulado", "Anulado")],
      linhas,
      resumo: [`${linhas.filter((e) => e.anulado === "Não").length} manejos válidos`],
    };
  },
  financeiro(db, inicio, hoje) {
    const linhas = db
      .prepare(
        `SELECT data_competencia AS data, CASE tipo WHEN 'receita' THEN 'Receita' ELSE 'Despesa' END AS tipo, categoria, descricao, valor_centavos AS valor, status, contraparte
           FROM lancamentos WHERE data_competencia BETWEEN ? AND ? ORDER BY data_competencia DESC, id DESC`,
      )
      .all(inicio, hoje)
      .map((l) => ({ ...l, status: STATUS_LANC[l.status] ?? l.status }));
    const validos = linhas.filter((l) => l.status !== "Cancelado");
    const soma = (t) => validos.filter((l) => l.tipo === t).reduce((s, l) => s + l.valor, 0);
    const r$ = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    return {
      colunas: [col("data", "Competência", "data"), col("tipo", "Tipo"), col("categoria", "Categoria"), col("descricao", "Descrição"), col("contraparte", "Fornecedor/cliente"), col("valor", "Valor (R$)", "moeda"), col("status", "Status")],
      linhas,
      resumo: [`Receitas ${r$(soma("Receita"))}`, `Despesas ${r$(soma("Despesa"))}`, `Resultado ${r$(soma("Receita") - soma("Despesa"))}`],
    };
  },
  custos(db) {
    const lotes = custosPorLote(db).map((l) => ({
      nivel: "Lote",
      nome: l.loteNome,
      lote: l.loteNome,
      aquisicao: l.aquisicaoCentavos,
      alimentacao: l.alimentacaoCentavos,
      sanidade: l.sanidadeCentavos,
      outros: l.outrosCentavos,
      total: l.totalCentavos,
    }));
    const ctx = contextoDeCustos(db);
    const animais = db
      .prepare("SELECT a.id, a.codigo, l.nome AS lote FROM animais a LEFT JOIN lotes l ON l.id = a.lote_id WHERE a.status = 'ativo' ORDER BY a.codigo")
      .all()
      .map((a) => {
        const c = custoDoAnimal(db, a.id, ctx);
        return { nivel: "Animal", nome: a.codigo, lote: a.lote, aquisicao: c.aquisicaoCentavos, alimentacao: c.alimentacaoCentavos, sanidade: c.sanidadeCentavos, outros: c.outrosCentavos, total: c.totalCentavos };
      });
    return {
      colunas: [col("nivel", "Nível"), col("nome", "Lote/animal"), col("lote", "Lote"), col("aquisicao", "Aquisição (R$)", "moeda"), col("alimentacao", "Alimentação (R$)", "moeda"), col("sanidade", "Sanidade (R$)", "moeda"), col("outros", "Outros (R$)", "moeda"), col("total", "Total (R$)", "moeda")],
      linhas: [...lotes, ...animais],
      resumo: ["Estimado: não inclui despesas indiretas (salários, energia, estrutura)."],
    };
  },
};

export function gerarRelatorio(db, r, periodo, hoje) {
  const inicio = inicioDe(periodo, hoje);
  const dados = GERADORES[r.chave](db, inicio, hoje);
  return { ...r, periodoEscolhido: r.periodo ? periodo : null, inicio: r.periodo && periodo !== "todos" ? inicio : null, fim: hoje, ...dados };
}

// ---------- CSV ----------

const PERIGOSO = /^[=+\-@\t\r]/;
export function celulaCsv(valor, tipo) {
  if (valor === null || valor === undefined) return "";
  let t;
  if (tipo === "moeda") t = (valor / 100).toFixed(2).replace(".", ",");
  else if (tipo === "numero") t = String(valor).replace(".", ",");
  else if (tipo === "data") t = dataBR(valor);
  else t = String(valor);
  // Número negativo legítimo fica como está; texto que começa com fórmula ganha apóstrofo.
  if (PERIGOSO.test(t) && !((tipo === "moeda" || tipo === "numero") && /^-\d/.test(t))) t = `'${t}`;
  return /[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
}

export function paraCsv(rel) {
  const cab = rel.colunas.map((c) => celulaCsv(c.rotulo, "texto")).join(";");
  const linhas = rel.linhas.map((l) => rel.colunas.map((c) => celulaCsv(l[c.chave], c.tipo)).join(";"));
  return `﻿${[cab, ...linhas].join("\r\n")}\r\n`;
}
