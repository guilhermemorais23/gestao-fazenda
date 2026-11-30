import express from "express";
import { validarFiltros, validarFiltrosAnimais, hojeLocal } from "./regras.mjs";
import { listarLotes, montarDashboard, montarFiltros } from "./dashboard.mjs";
import { criarAnimal, editarAnimal, fichaAnimal, idsDeLotesELocais, listarAnimais, opcoesAnimais } from "./animais.mjs";
import { criarLote, detalheLote, editarLote, idDaRota, listarLotesCompleto, opcoesLotes } from "./lotes.mjs";
import { criarLocal, detalheLocal, editarLocal, listarLocais } from "./locais.mjs";
import { transferir } from "./movimentacoes.mjs";
import { criarEntrada, detalheEntrada, opcoesEntradas } from "./entradas.mjs";
import { anularPesagem, listarPesagens, opcoesPesagens, registrarPesagens } from "./pesagens.mjs";
import {
  criarProduto,
  detalheProduto,
  editarProduto,
  listarAlimentacao,
  listarEstoque,
  opcoesEstoque,
  registrarConsumo,
  registrarEntrada,
} from "./estoque.mjs";
import { validarFiltrosFinanceiro, idValido } from "./regras-financeiro.mjs";
import { criarLancamento, detalheLancamento, editarLancamento, listarFinanceiro, opcoesFinanceiro } from "./financeiro.mjs";
import { detalheVenda, listarVendas, opcoesVendas, registrarVenda } from "./vendas.mjs";
import { criarFornecedor, detalheFornecedor, editarFornecedor, listarCompras, listarFornecedores, opcoesFornecedores } from "./compras.mjs";

const LIMITE_CORPO = "16kb";
// Entrada em grupo: 200 linhas de animal com brinco e nome passam de 16 KB.
const LIMITE_CORPO_ENTRADA = "64kb";
const NAO_ENCONTRADO = { erro: "Animal não encontrado" };
const LOTE_NAO_ENCONTRADO = { erro: "Lote não encontrado" };
const LOCAL_NAO_ENCONTRADO = { erro: "Local não encontrado" };
const ENTRADA_NAO_ENCONTRADA = { erro: "Entrada não encontrada" };
const PESAGEM_NAO_ENCONTRADA = { erro: "Pesagem não encontrada" };
const PRODUTO_NAO_ENCONTRADO = { erro: "Produto não encontrado" };
const LANCAMENTO_NAO_ENCONTRADO = { erro: "Lançamento não encontrado" };
const VENDA_NAO_ENCONTRADA = { erro: "Venda não encontrada" };
const FORNECEDOR_NAO_ENCONTRADO = { erro: "Fornecedor não encontrado" };
const NADA_GRAVADO = "Nada foi gravado: confira os animais destacados.";
const CONFIRA = "Confira os campos destacados.";

// db = banco já aberto (abrirBanco). hoje = função que devolve "AAAA-MM-DD"
// (os testes passam uma data fixa; na demo é a data do computador). agora = data e hora
// ISO da auditoria (fixa nos testes).
export function createApp({ db, hoje = () => hojeLocal(), agora = () => new Date().toISOString() } = {}) {
  if (!db) throw new Error("createApp: informe o banco ({ db })");
  const app = express();
  app.disable("x-powered-by");

  app.get("/api/health", (_req, res) => {
    try {
      db.prepare("SELECT 1 AS ok").get();
      res.json({ ok: true, servico: "api-fazenda", parte: 2, banco: "ok" });
    } catch (err) {
      console.error(`[api] health: banco indisponível: ${err.message}`);
      res.status(503).json({ ok: false, servico: "api-fazenda", parte: 2, banco: "erro" });
    }
  });

  app.get("/api/filtros", (_req, res) => {
    res.json(montarFiltros(db));
  });

  app.get("/api/dashboard", (req, res) => {
    const lotesPermitidos = listarLotes(db).map((l) => l.id);
    const validacao = validarFiltros(req.query, lotesPermitidos);
    if (!validacao.ok) {
      res.status(400).json({ erro: validacao.erro });
      return;
    }
    res.json(montarDashboard(db, validacao.filtros, hoje()));
  });

  // ---------- Animais (Parte 3) ----------

  // Criar/editar só com JSON: um <form> de outra página aberta no navegador não consegue
  // mandar application/json sem passar pelo CORS (proteção simples contra CSRF, sem login ainda).
  const soJson = (req, res, next) => {
    if (!req.is("application/json")) {
      res.status(415).json({ erro: "Envie os dados como JSON (Content-Type: application/json)." });
      return;
    }
    next();
  };
  const lerJson = express.json({ limit: LIMITE_CORPO, type: "application/json" });
  const lerJsonEntrada = express.json({ limit: LIMITE_CORPO_ENTRADA, type: "application/json" });
  const corpoObjeto = (req, res, next) => {
    const b = req.body;
    if (b === null || typeof b !== "object" || Array.isArray(b)) {
      res.status(400).json({ erro: "Envie um objeto JSON com os dados." });
      return;
    }
    next();
  };
  // usuario: quem está logado (Parte 8); sem login, "demo".
  const contexto = (req) => ({ hoje: hoje(), agora: agora(), usuario: req?.usuario?.login ?? "demo" });

  app.get("/api/animais", (req, res) => {
    const v = validarFiltrosAnimais(req.query, idsDeLotesELocais(db));
    if (!v.ok) {
      res.status(400).json({ erro: "Filtro inválido.", campos: v.campos });
      return;
    }
    res.json(listarAnimais(db, v.filtros));
  });

  app.get("/api/animais/opcoes", (_req, res) => {
    res.json(opcoesAnimais(db));
  });

  app.get("/api/animais/:codigo", (req, res) => {
    const ficha = fichaAnimal(db, req.params.codigo, hoje());
    if (!ficha) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.json(ficha);
  });

  app.post("/api/animais", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = criarAnimal(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] animal ${r.codigo} cadastrado`);
    res.status(201).location(`/api/animais/${r.codigo}`).json({ codigo: r.codigo });
  });

  app.put("/api/animais/:codigo", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = editarAnimal(db, req.params.codigo, req.body, contexto(req));
    if (r === null) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    if (r.alterado) console.log(`[api] animal ${r.codigo} editado`);
    res.json({ codigo: r.codigo });
  });

  // ---------- Lotes (Parte 4) ----------

  app.get("/api/lotes", (_req, res) => {
    res.json(listarLotesCompleto(db));
  });

  app.get("/api/lotes/opcoes", (_req, res) => {
    res.json(opcoesLotes(db));
  });

  app.get("/api/lotes/:id", (req, res) => {
    const id = idDaRota(req.params.id);
    const d = id === null ? null : detalheLote(db, id);
    if (!d) {
      res.status(404).json(LOTE_NAO_ENCONTRADO);
      return;
    }
    res.json(d);
  });

  app.post("/api/lotes", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = criarLote(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] lote ${r.id} cadastrado`);
    res.status(201).location(`/api/lotes/${r.id}`).json({ id: r.id });
  });

  app.put("/api/lotes/:id", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idDaRota(req.params.id);
    const r = id === null ? null : editarLote(db, id, req.body, contexto(req));
    if (r === null) {
      res.status(404).json(LOTE_NAO_ENCONTRADO);
      return;
    }
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] lote ${r.id} editado${r.movimentacoes ? `; ${r.movimentacoes} animais mudaram de local junto` : ""}${r.aviso ? ` (${r.aviso})` : ""}`);
    res.json({ id: r.id, movimentacoes: r.movimentacoes, aviso: r.aviso });
  });

  app.delete("/api/lotes/:id", (_req, res) => {
    res.status(405).set("allow", "GET, PUT").json({ erro: "O lote nunca é apagado: quando estiver vazio, encerre o lote." });
  });

  // ---------- Locais (Parte 4) ----------

  app.get("/api/locais", (_req, res) => {
    res.json(listarLocais(db));
  });

  app.get("/api/locais/:id", (req, res) => {
    const id = idDaRota(req.params.id);
    const d = id === null ? null : detalheLocal(db, id);
    if (!d) {
      res.status(404).json(LOCAL_NAO_ENCONTRADO);
      return;
    }
    res.json(d);
  });

  app.post("/api/locais", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = criarLocal(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] local ${r.id} cadastrado`);
    res.status(201).location(`/api/locais/${r.id}`).json({ id: r.id });
  });

  app.put("/api/locais/:id", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idDaRota(req.params.id);
    const r = id === null ? null : editarLocal(db, id, req.body, contexto(req));
    if (r === null) {
      res.status(404).json(LOCAL_NAO_ENCONTRADO);
      return;
    }
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] local ${r.id} editado`);
    res.json({ id: r.id });
  });

  app.delete("/api/locais/:id", (_req, res) => {
    res.status(405).set("allow", "GET, PUT").json({ erro: "O local nunca é apagado: sem uso, desative o local." });
  });

  // ---------- Transferência de animais (Parte 4) ----------

  // Tudo ou nada: um animal com problema e nada é gravado; "animais" diz qual e por quê.
  app.post("/api/movimentacoes", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = transferir(db, req.body, contexto(req));
    if (!r.ok) {
      const corpo = r.animais
        ? { erro: "Nada foi gravado: confira os animais destacados.", campos: r.erros, animais: r.animais }
        : { erro: CONFIRA, campos: r.erros };
      res.status(400).json(corpo);
      return;
    }
    console.log(`[api] transferência de ${r.movimentacoes} animal(is): ${r.animais.join(", ")}${r.aviso ? ` (${r.aviso})` : ""}`);
    res.status(201).json({ movimentacoes: r.movimentacoes, animais: r.animais, aviso: r.aviso });
  });

  // ---------- Entrada de animal (Parte 5) ----------

  app.get("/api/entradas/opcoes", (_req, res) => {
    res.json(opcoesEntradas(db));
  });

  app.get("/api/entradas/:id", (req, res) => {
    const id = idDaRota(req.params.id);
    const d = id === null ? null : detalheEntrada(db, id);
    if (!d) {
      res.status(404).json(ENTRADA_NAO_ENCONTRADA);
      return;
    }
    res.json(d);
  });

  // Tudo ou nada: uma linha com problema e nada é gravado; "animais" diz qual linha (1 = primeira).
  app.post("/api/entradas", soJson, lerJsonEntrada, corpoObjeto, (req, res) => {
    const r = criarEntrada(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json(r.animais ? { erro: NADA_GRAVADO, campos: r.erros, animais: r.animais } : { erro: CONFIRA, campos: r.erros });
      return;
    }
    const faixa = r.codigos.length === 1 ? r.codigos[0] : `${r.codigos[0]} a ${r.codigos.at(-1)}`;
    console.log(`[api] entrada ${r.id}: ${r.codigos.length} animal(is) (${faixa})${r.lancamentoId !== null ? `; despesa ${r.lancamentoId} lançada` : "; sem lançamento"}`);
    res.status(201).location(`/api/entradas/${r.id}`).json({ id: r.id, codigos: r.codigos, lancamentoId: r.lancamentoId });
  });

  // ---------- Pesagens (Parte 5) ----------

  app.get("/api/pesagens/opcoes", (_req, res) => {
    res.json(opcoesPesagens(db, hoje()));
  });

  app.get("/api/pesagens", (req, res) => {
    const v = validarFiltros(req.query, listarLotes(db).map((l) => l.id));
    if (!v.ok) {
      res.status(400).json({ erro: v.erro });
      return;
    }
    res.json(listarPesagens(db, v.filtros, hoje()));
  });

  // Um item = pesagem individual; vários = pesagem do lote. Tudo ou nada.
  // D2: peso fora da faixa de GMD da espécie -> 409 com avisos; reenviar com confirmarDiscrepancia.
  app.post("/api/pesagens", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = registrarPesagens(db, req.body, contexto(req));
    if (!r.ok) {
      if (r.precisaConfirmar) {
        res.status(409).json({ erro: "Peso muito diferente do esperado: confira e confirme para gravar.", avisos: r.avisos, precisaConfirmar: true });
        return;
      }
      res.status(400).json(r.animais ? { erro: NADA_GRAVADO, campos: r.erros, animais: r.animais } : { erro: CONFIRA, campos: r.erros });
      return;
    }
    const confirmadas = r.pesagens.filter((p) => p.discrepanciaConfirmada).map((p) => p.codigo);
    console.log(`[api] ${r.quantidade} pesagem(ns) em ${r.pesagens[0].data}${confirmadas.length ? `; discrepância confirmada: ${confirmadas.join(", ")}` : ""}`);
    res.status(201).json({ quantidade: r.quantidade, pesagens: r.pesagens });
  });

  // D3: a pesagem não é apagada; fica anulada com motivo e sai das contas.
  app.post("/api/pesagens/:id/anular", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idDaRota(req.params.id);
    const r = id === null ? null : anularPesagem(db, id, req.body, contexto(req));
    if (r === null) {
      res.status(404).json(PESAGEM_NAO_ENCONTRADA);
      return;
    }
    if (!r.ok) {
      if (r.conflito) res.status(409).json({ erro: r.conflito });
      else res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] pesagem ${r.id} (${r.codigo}) anulada`);
    res.json({ id: r.id, codigo: r.codigo, anulada: true });
  });

  // ---------- Estoque e alimentação (Parte 6) ----------

  app.get("/api/estoque", (_req, res) => {
    res.json(listarEstoque(db));
  });

  app.get("/api/estoque/opcoes", (_req, res) => {
    res.json(opcoesEstoque(db, hoje()));
  });

  app.get("/api/estoque/produtos/:id", (req, res) => {
    const id = idDaRota(req.params.id);
    const d = id === null ? null : detalheProduto(db, id);
    if (!d) {
      res.status(404).json(PRODUTO_NAO_ENCONTRADO);
      return;
    }
    res.json(d);
  });

  app.post("/api/estoque/produtos", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = criarProduto(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] produto ${r.id} cadastrado${r.alerta ? `; alerta de estoque mínimo ${r.alerta}` : ""}`);
    res.status(201).location(`/api/estoque/produtos/${r.id}`).json({ id: r.id });
  });

  app.put("/api/estoque/produtos/:id", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idDaRota(req.params.id);
    const r = id === null ? null : editarProduto(db, id, req.body, contexto(req));
    if (r === null) {
      res.status(404).json(PRODUTO_NAO_ENCONTRADO);
      return;
    }
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    if (r.alterado) console.log(`[api] produto ${r.id} editado${r.alerta ? `; alerta de estoque mínimo ${r.alerta}` : ""}`);
    res.json({ id: r.id });
  });

  app.delete("/api/estoque/produtos/:id", (_req, res) => {
    res.status(405).set("allow", "GET, PUT").json({ erro: "O produto nunca é apagado: com saldo zero, inative o produto." });
  });

  // Compra: 1 movimentação de entrada + 1 despesa (origem compra_estoque), tudo ou nada.
  app.post("/api/estoque/entradas", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = registrarEntrada(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] entrada de estoque ${r.movimentacaoId}: ${r.descricao}; despesa ${r.lancamentoId} lançada${r.alerta ? `; alerta de estoque mínimo ${r.alerta}` : ""}${r.recalculados ? `; custo de ${r.recalculados} consumo(s) recalculado(s)` : ""}`);
    res.status(201).json({ movimentacaoId: r.movimentacaoId, lancamentoId: r.lancamentoId, custoTotalCentavos: r.custoTotalCentavos });
  });

  // Consumo por lote: baixa o estoque, o custo vai para o lote, sem lançamento.
  app.post("/api/estoque/consumos", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = registrarConsumo(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] consumo ${r.movimentacaoId}: ${r.quantidade} de ${r.produtoNome} no lote ${r.loteNome} (${r.animaisNoLote} animais)${r.alerta ? `; alerta de estoque mínimo ${r.alerta}` : ""}${r.recalculados ? `; custo de ${r.recalculados} consumo(s) recalculado(s)` : ""}`);
    res.status(201).json({ movimentacaoId: r.movimentacaoId, custoCentavos: r.custoCentavos, animaisNoLote: r.animaisNoLote });
  });

  app.get("/api/alimentacao", (req, res) => {
    const v = validarFiltros({ periodo: req.query.periodo, lote: req.query.lote }, listarLotes(db).map((l) => l.id));
    if (!v.ok) {
      res.status(400).json({ erro: v.erro });
      return;
    }
    res.json(listarAlimentacao(db, v.filtros, hoje()));
  });

  // ---------- Financeiro, vendas e compras (Parte 7) ----------

  app.get("/api/financeiro", (req, res) => {
    const v = validarFiltrosFinanceiro(req.query);
    if (!v.ok) {
      res.status(400).json({ erro: v.erro });
      return;
    }
    res.json(listarFinanceiro(db, v.filtros, hoje()));
  });

  app.get("/api/financeiro/opcoes", (_req, res) => {
    res.json(opcoesFinanceiro(db, hoje()));
  });

  app.get("/api/financeiro/lancamentos/:id", (req, res) => {
    const id = idDaRota(req.params.id);
    const d = id === null ? null : detalheLancamento(db, id);
    if (!d) {
      res.status(404).json(LANCAMENTO_NAO_ENCONTRADO);
      return;
    }
    res.json(d);
  });

  app.post("/api/financeiro/lancamentos", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = criarLancamento(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] lançamento ${r.id} (${r.tipo}) cadastrado`);
    res.status(201).location(`/api/financeiro/lancamentos/${r.id}`).json({ id: r.id });
  });

  app.put("/api/financeiro/lancamentos/:id", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idDaRota(req.params.id);
    const r = id === null ? null : editarLancamento(db, id, req.body, contexto(req));
    if (r === null) {
      res.status(404).json(LANCAMENTO_NAO_ENCONTRADO);
      return;
    }
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    if (r.alterado) console.log(`[api] lançamento ${r.id} ${r.cancelado ? "cancelado" : "editado"}`);
    res.json({ id: r.id });
  });

  app.delete("/api/financeiro/lancamentos/:id", (_req, res) => {
    res.status(405).set("allow", "GET, PUT").json({ erro: "O lançamento nunca é apagado: cancele o lançamento manual errado." });
  });

  app.get("/api/vendas", (_req, res) => {
    res.json(listarVendas(db));
  });

  app.get("/api/vendas/opcoes", (_req, res) => {
    res.json(opcoesVendas(db, hoje()));
  });

  app.get("/api/vendas/:id", (req, res) => {
    const id = idDaRota(req.params.id);
    const d = id === null ? null : detalheVenda(db, id);
    if (!d) {
      res.status(404).json(VENDA_NAO_ENCONTRADA);
      return;
    }
    res.json(d);
  });

  // Tudo ou nada: 1 receita (+ 1 despesa de frete/comissão/taxas), animais vendidos, ficha preservada.
  app.post("/api/vendas", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = registrarVenda(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json(r.animais ? { erro: NADA_GRAVADO, campos: r.erros, animais: r.animais } : { erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] venda ${r.id}: ${r.codigos.join(", ")}; receita ${r.receitaId}${r.despesaId ? `; despesa ${r.despesaId}` : ""}`);
    res.status(201).location(`/api/vendas/${r.id}`).json({ id: r.id, receitaId: r.receitaId, despesaId: r.despesaId, codigos: r.codigos, valorTotalCentavos: r.valorTotalCentavos });
  });

  app.delete("/api/vendas/:id", (_req, res) => {
    res.status(405).set("allow", "GET").json({ erro: "A venda nunca é apagada: o animal vendido e a receita ficam no histórico." });
  });

  app.get("/api/compras", (req, res) => {
    const p = req.query.periodo;
    const periodo = p === undefined || p === "" ? 90 : p === "todos" ? "todos" : ["30", "90", "365"].includes(p) ? Number(p) : null;
    if (periodo === null) {
      res.status(400).json({ erro: "Período inválido: use 30, 90, 365 ou todos." });
      return;
    }
    res.json(listarCompras(db, periodo, hoje()));
  });

  app.get("/api/fornecedores", (_req, res) => {
    res.json({ ...listarFornecedores(db), ...opcoesFornecedores() });
  });

  app.get("/api/fornecedores/:id", (req, res) => {
    const id = idValido(req.params.id);
    const d = id === null ? null : detalheFornecedor(db, id);
    if (!d) {
      res.status(404).json(FORNECEDOR_NAO_ENCONTRADO);
      return;
    }
    res.json({ ...d, ...opcoesFornecedores() });
  });

  app.post("/api/fornecedores", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = criarFornecedor(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    console.log(`[api] fornecedor ${r.id} cadastrado`);
    res.status(201).location(`/api/fornecedores/${r.id}`).json({ id: r.id });
  });

  app.put("/api/fornecedores/:id", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idValido(req.params.id);
    const r = id === null ? null : editarFornecedor(db, id, req.body, contexto(req));
    if (r === null) {
      res.status(404).json(FORNECEDOR_NAO_ENCONTRADO);
      return;
    }
    if (!r.ok) {
      res.status(400).json({ erro: CONFIRA, campos: r.erros });
      return;
    }
    if (r.alterado) console.log(`[api] fornecedor ${r.id} editado`);
    res.json({ id: r.id });
  });

  app.delete("/api/fornecedores/:id", (_req, res) => {
    res.status(405).set("allow", "GET, PUT").json({ erro: "O fornecedor nunca é apagado: sem uso, inative o fornecedor." });
  });

  app.use((_req, res) => {
    res.status(404).json({ erro: "Rota não encontrada" });
  });

  // Erro inesperado: registra o motivo e responde JSON, sem pagina HTML do Express.
  app.use((err, req, res, _next) => {
    const status = err.status ?? err.statusCode ?? 500;
    if (err.type === "entity.parse.failed") {
      res.status(400).json({ erro: "JSON inválido: confira o formato dos dados." });
      return;
    }
    if (err.type === "entity.too.large") {
      const kb = Number.isFinite(err.limit) ? `${Math.round(err.limit / 1024)} KB` : LIMITE_CORPO.replace("kb", " KB");
      res.status(413).json({ erro: `Dados grandes demais (máximo ${kb}).` });
      return;
    }
    console.error(`[api] erro em ${req.method} ${req.originalUrl}:`, err);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      erro: status >= 500 ? "Erro interno" : "Requisição inválida",
    });
  });

  return app;
}
