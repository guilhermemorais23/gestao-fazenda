import express from "express";
import { categoriasExtras, criarCategoria } from "./categorias.mjs";
import { LIMITES, validarFiltros, validarFiltrosAnimais, hojeLocal } from "./regras.mjs";
import { listarLotes, montarDashboard, montarFiltros, montarTopo } from "./dashboard.mjs";
import { criarAnimal, editarAnimal, fichaAnimal, idsDeLotesELocais, listarAnimais, opcoesAnimais } from "./animais.mjs";
import { criarLote, detalheLote, editarLote, idDaRota, listarLotesCompleto, opcoesLotes } from "./lotes.mjs";
import { criarLocal, detalheLocal, editarLocal, listarLocais } from "./locais.mjs";
import { transferir } from "./movimentacoes.mjs";
import { criarEntrada, detalheEntrada, opcoesEntradas } from "./entradas.mjs";
import { POR_PAGINA_MAX, POR_PAGINA_PADRAO, anularPesagem, listarPesagens, opcoesPesagens, registrarPesagens } from "./pesagens.mjs";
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
import { painelFinanceiro } from "./financeiro-painel.mjs";
import { detalheVenda, listarVendas, opcoesVendas, registrarVenda } from "./vendas.mjs";
import { criarFornecedor, detalheFornecedor, editarFornecedor, listarCompras, listarFornecedores, opcoesFornecedores } from "./compras.mjs";
import { semDinheiro, veDinheiro, COOKIE_MODO, COOKIE_SESSAO, MODOS, PERFIS, cookieModo, criarChecarHost, cookieSessao, definirNome, entrar, lerCookie, podeAcessar, sair, usuarioDaSessao } from "./auth.mjs";
import { TIPOS_MANEJO } from "./regras-manejo.mjs";
import { anularManejo, detalheManejo, listarManejos, listarReproducao, opcoesManejo, opcoesReproducao, registrarManejo, registrarReproducao } from "./manejo.mjs";
import { criarFuncionario, criarTarefa, detalheFuncionario, detalheTarefa, editarFuncionario, listarEquipe, listarTarefas, mudarStatusTarefa, opcoesTarefas, registrarPonto } from "./equipe.mjs";
import { listarAlertas, mudarStatusAlerta, sincronizarAlertas } from "./alertas.mjs";
import { validarFiltrosAlertas } from "./regras-manejo.mjs";
import { RELATORIOS, gerarRelatorio, paraCsv, validarRelatorio } from "./relatorios.mjs";
import { montarConfiguracoes } from "./configuracoes.mjs";
import { buscar, validarBusca } from "./busca.mjs";

// ?pagina=N&porPagina=M (opcionais). Inteiros pequenos; fora disso -> null (400).
function lerPaginacao(q) {
  const ler = (v, padrao, max) => {
    if (v === undefined || v === "") return padrao;
    if (typeof v !== "string" || !/^[1-9]\d{0,3}$/.test(v)) return null;
    return Math.min(Number(v), max);
  };
  const pagina = ler(q?.pagina, 1, 9999);
  const porPagina = ler(q?.porPagina, POR_PAGINA_PADRAO, POR_PAGINA_MAX);
  return pagina === null || porPagina === null ? null : { pagina, porPagina };
}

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
// auth = login obrigatório (Parte 8). A API de verdade (server.mjs) sobe SEMPRE com auth: true;
// os testes de rota das Partes 1 a 7 sobem sem login e o usuário fica "demo".
// hostsExtras = domínios exatos do servidor (Parte 10); cookieSeguro = cookie com Secure (HTTPS).
// Parte 11: dbSessao = banco de login, sessões e usuários (o do cliente nos dois modos; padrão = db);
// modo = "cliente" | "demo", só para informar a tela (/api/sessao, /api/inicio). Os dados vêm SEMPRE de db.
export function createApp({ db, dbSessao = db, modo = "cliente", hoje = () => hojeLocal(), agora = () => new Date().toISOString(), auth = false, hostsExtras = [], cookieSeguro = false } = {}) {
  if (!db) throw new Error("createApp: informe o banco ({ db })");
  if (!MODOS.includes(modo)) throw new Error("createApp: modo inválido");
  const modoDe = (req) => (MODOS.includes(req.modoFazenda) ? req.modoFazenda : modo);
  // O login vale nos dois bancos, mas o funcionário ligado ao usuário é o do banco de dados do modo
  // (na demo, o "admin" é a Marina fictícia; na fazenda do cliente, ninguém até a equipe ser cadastrada).
  const noBanco = (u) => {
    if (!u || db === dbSessao) return u;
    const f = db.prepare("SELECT funcionario_id FROM usuarios WHERE login = ?").get(u.login);
    return { ...u, funcionarioId: f?.funcionario_id ?? null };
  };
  // Login e sair também apagam o cookie de modo, se veio: entrar sempre começa na fazenda do cliente.
  const comCookieModoApagado = (req, cookie) =>
    lerCookie(req.headers.cookie, COOKIE_MODO) === null ? cookie : [cookie, cookieModo("", { apagar: true, seguro: cookieSeguro })];
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", false);

  // DNS rebinding: só Host local (ou o domínio exato do servidor, Parte 10); escrita com Origin
  // só dessas origens (domínio do servidor só em https).
  app.use("/api", criarChecarHost(hostsExtras));

  app.get("/api/health", (_req, res) => {
    try {
      db.prepare("SELECT 1 AS ok").get();
      res.json({ ok: true, servico: "api-fazenda", parte: 2, banco: "ok" });
    } catch (err) {
      console.error(`[api] health: banco indisponível: ${err.message}`);
      res.status(503).json({ ok: false, servico: "api-fazenda", parte: 2, banco: "erro" });
    }
  });

  // ---------- Login (Parte 8) ----------

  // Tentativas erradas por login + IP: no máximo 10 a cada 5 minutos (freio simples contra chute
  // de senha). Por login porque tudo chega pelo Next com o mesmo IP; o login certo zera a conta.
  const falhas = new Map();
  const JANELA_MS = 5 * 60_000;
  const bloqueado = (ip) => {
    const agoraMs = Date.now();
    const lista = (falhas.get(ip) ?? []).filter((t) => agoraMs - t < JANELA_MS);
    falhas.set(ip, lista);
    return lista.length >= 10;
  };

  app.post("/api/login", (req, res, next) => {
    if (!req.is("application/json")) {
      res.status(415).json({ erro: "Envie os dados como JSON (Content-Type: application/json)." });
      return;
    }
    next();
  }, express.json({ limit: "2kb", type: "application/json" }), (req, res) => {
    const b = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const ip = `${req.socket.remoteAddress ?? "?"}|${typeof b.login === "string" ? b.login.trim().toLowerCase().slice(0, 60) : ""}`;
    // Parte 10 (segurança): a senha certa SEMPRE entra, mesmo com o freio ligado. Senão, quem
    // está na internet trava o "admin" do cliente errando 10 vezes. O freio só recusa senha errada
    // (no servidor, as senhas têm 12+ caracteres, então o chute continua inviável).
    const travado = bloqueado(ip);
    const r = entrar(dbSessao, b.login, b.senha, agora());
    if (!r.ok) {
      falhas.get(ip).push(Date.now());
      if (travado) {
        res.status(429).json({ erro: "Muitas tentativas. Espere alguns minutos e tente de novo." });
        return;
      }
      res.status(401).json({ erro: "Login ou senha incorretos." });
      return;
    }
    falhas.delete(ip);
    console.log(`[api] login: ${r.usuario.login}`);
    res.set("set-cookie", comCookieModoApagado(req, cookieSessao(r.token, { seguro: cookieSeguro }))).set("cache-control", "no-store").json({ usuario: noBanco(r.usuario) });
  });

  app.post("/api/logout", (req, res) => {
    sair(dbSessao, lerCookie(req.headers.cookie, COOKIE_SESSAO));
    res.set("set-cookie", comCookieModoApagado(req, cookieSessao("", { apagar: true, seguro: cookieSeguro }))).json({ ok: true });
  });

  const DEMO = { login: "demo", nome: "Demo", perfil: "administrador", funcionarioId: null };
  app.get("/api/sessao", (req, res) => {
    if (!auth) {
      res.json({ usuario: DEMO, perfis: PERFIS, login: false, modo: modoDe(req) });
      return;
    }
    const u = noBanco(usuarioDaSessao(dbSessao, lerCookie(req.headers.cookie, COOKIE_SESSAO), agora()));
    if (!u) {
      res.status(401).json({ erro: "Entre com seu usuário." });
      return;
    }
    res.set("cache-control", "no-store").json({ usuario: u, perfis: PERFIS, login: true, modo: modoDe(req) });
  });

  // Daqui para baixo: só com sessão; o perfil Campo não abre o que é de dinheiro e cadastro (D4).
  app.use("/api", (req, res, next) => {
    if (!auth) {
      next();
      return;
    }
    const u = noBanco(usuarioDaSessao(dbSessao, lerCookie(req.headers.cookie, COOKIE_SESSAO), agora()));
    if (!u) {
      res.status(401).json({ erro: "Entre com seu usuário." });
      return;
    }
    if (!podeAcessar(u, req.method, req.path === "/" ? "/api" : `/api${req.path}`)) {
      res.status(403).json({ erro: "Seu perfil não tem acesso a esta função." });
      return;
    }
    req.usuario = u;
    // B1/B2: quem não é administrador não recebe valores em R$ em nenhuma resposta.
    if (!veDinheiro(u)) {
      const json = res.json.bind(res);
      res.json = (corpo) => json({ ...semDinheiro(corpo), semDinheiro: true });
    }
    next();
  });

  // Parte 11 (D12): o que a tela precisa para saber se está vazia. Só contagens, SQL fixo.
  // Dinheiro (lançamentos e vendas) vira null para quem não é administrador.
  app.get("/api/inicio", (req, res) => {
    const n = (sql) => db.prepare(sql).get().n;
    const f = db.prepare("SELECT nome, ficticio FROM fazenda WHERE id = 1").get();
    const admin = ehAdmin(req);
    res.set("cache-control", "no-store").json({
      modo: modoDe(req),
      fazenda: f ? { nome: f.nome, ficticio: f.ficticio === 1 } : null,
      contagens: {
        animais: n("SELECT COUNT(*) AS n FROM animais"),
        lotes: n("SELECT COUNT(*) AS n FROM lotes"),
        pesagens: n("SELECT COUNT(*) AS n FROM pesagens"),
        produtos: n("SELECT COUNT(*) AS n FROM produtos"),
        lancamentos: admin ? n("SELECT COUNT(*) AS n FROM lancamentos") : null,
        locais: n("SELECT COUNT(*) AS n FROM locais"),
        manejos: n("SELECT (SELECT COUNT(*) FROM eventos_sanitarios) + (SELECT COUNT(*) FROM eventos_reprodutivos) AS n"),
        tarefas: n("SELECT COUNT(*) AS n FROM tarefas"),
        funcionarios: n("SELECT COUNT(*) AS n FROM funcionarios"),
        vendas: admin ? n("SELECT COUNT(*) AS n FROM vendas") : null,
      },
    });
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
    // B7: os alertas calculados (atividade atrasada, sem pesagem, despesa acima do limite) são
    // sincronizados aqui também, para o Dashboard mostrar o mesmo que a tela de Alertas.
    sincronizarAlertas(db, hoje());
    const d = montarDashboard(db, validacao.filtros, hoje());
    d.topo = montarTopo(db, validacao.filtros, hoje());
    // Despesa acima do limite é assunto de dinheiro: só o administrador vê (igual à tela de Alertas).
    if (!ehAdmin(req)) {
      d.blocos.alertas = d.blocos.alertas.filter((a) => a.tipo !== "despesa_limite");
      // A variação do resultado não termina em "Centavos" e o semDinheiro não a pega: sai inteira.
      d.topo.financeiro = null;
      d.topo.financeiroSemanal = [];
      d.topo.financeiroMensal = [];
    }
    res.json(d);
  });

  // Busca global do cabeçalho (Ctrl+K). Lançamentos e movimentações só para o administrador.
  app.get("/api/busca", (req, res) => {
    const v = validarBusca(req.query.q);
    if (!v.ok) {
      res.status(400).json({ erro: v.erro });
      return;
    }
    res.json(buscar(db, v.texto, { comDinheiro: ehAdmin(req) }));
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

  // v1.1.0: o próprio usuário (admin ou campo) escolhe como quer ser chamado. Fica no banco das
  // sessões (o do cliente), por isso vale nos dois modos.
  app.put("/api/eu/nome", soJson, lerJson, corpoObjeto, (req, res) => {
    if (!req.usuario) {
      res.status(401).json({ erro: "Entre com seu usuário." });
      return;
    }
    const r = definirNome(dbSessao, req.usuario.login, req.body.nome, agora());
    if (!r.ok) {
      res.status(400).json({ erro: r.erro, campos: { nome: r.erro } });
      return;
    }
    res.json({ nome: r.nome });
  });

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
    const pag = lerPaginacao(req.query);
    if (!pag) {
      res.status(400).json({ erro: "Página inválida." });
      return;
    }
    // Busca por código, brinco ou nome (?q=): texto de no máximo LIMITES.busca caracteres.
    const q = req.query.q === undefined ? "" : req.query.q;
    if (typeof q !== "string" || q.trim().length > LIMITES.busca) {
      res.status(400).json({ erro: `A busca pode ter no máximo ${LIMITES.busca} caracteres.` });
      return;
    }
    res.json(listarPesagens(db, v.filtros, hoje(), { ...pag, q: q.trim() || null }));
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
    res.json(listarEstoque(db, hoje()));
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

  // "+ Nova categoria" nos campos Categoria (animal, produto, fornecedor, receita, despesa).
  app.post("/api/categorias", soJson, lerJson, corpoObjeto, (req, res) => {
    const r = criarCategoria(db, req.body, contexto(req));
    if (!r.ok) {
      res.status(r.status).json({ erro: r.erros.rotulo ?? CONFIRA, campos: r.erros, ...(r.categoria ? { categoria: r.categoria } : {}) });
      return;
    }
    console.log(`[api] categoria nova: ${r.categoria.rotulo}`);
    res.status(201).json({ categoria: r.categoria });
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
    const v = validarFiltrosFinanceiro(req.query, [...categoriasExtras(db, "receita"), ...categoriasExtras(db, "despesa")].map((c) => c.valor));
    if (!v.ok) {
      res.status(400).json({ erro: v.erro });
      return;
    }
    res.json(listarFinanceiro(db, v.filtros, hoje()));
  });

  app.get("/api/financeiro/opcoes", (_req, res) => {
    res.json(opcoesFinanceiro(db, hoje()));
  });

  // Painel do Financeiro (variação, 6 meses, últimas e a vencer). Só o período é lido.
  app.get("/api/financeiro/painel", (req, res) => {
    const v = validarFiltrosFinanceiro({ periodo: req.query.periodo });
    if (!v.ok) {
      res.status(400).json({ erro: v.erro });
      return;
    }
    res.json(painelFinanceiro(db, v.filtros.periodo, hoje()));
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
    res.json({ ...listarFornecedores(db), ...opcoesFornecedores(db) });
  });

  app.get("/api/fornecedores/:id", (req, res) => {
    const id = idValido(req.params.id);
    const d = id === null ? null : detalheFornecedor(db, id);
    if (!d) {
      res.status(404).json(FORNECEDOR_NAO_ENCONTRADO);
      return;
    }
    res.json({ ...d, ...opcoesFornecedores(db) });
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

  // ---------- Parte 8: sanidade, reprodução, atividades, equipe, ponto, alertas, relatórios ----------

  const ehAdmin = (req) => !auth || req.usuario?.perfil === "administrador";
  // Resposta padrão de criar/editar: 404, 409 (conflito), 400 (campos) ou ok.
  const responder = (res, r, naoEncontrado, ok) => {
    if (r === null) res.status(404).json(naoEncontrado);
    else if (r.conflito) res.status(409).json({ erro: r.conflito });
    else if (!r.ok) res.status(400).json({ erro: CONFIRA, campos: r.erros });
    else ok(r);
  };
  const MANEJO_NAO_ENCONTRADO = { erro: "Manejo não encontrado" };
  const TAREFA_NAO_ENCONTRADA = { erro: "Atividade não encontrada" };
  const FUNCIONARIO_NAO_ENCONTRADO = { erro: "Funcionário não encontrado" };
  const ALERTA_NAO_ENCONTRADO = { erro: "Alerta não encontrado" };

  app.get("/api/manejo/sanidade", (req, res) => {
    const tipo = req.query.tipo;
    if (tipo !== undefined && tipo !== "" && !TIPOS_MANEJO.some((t) => t.valor === tipo)) {
      res.status(400).json({ erro: "Tipo de manejo inválido." });
      return;
    }
    res.json(listarManejos(db, { tipo: tipo || null }, hoje()));
  });
  app.get("/api/manejo/sanidade/opcoes", (_req, res) => res.json(opcoesManejo(db, hoje())));
  app.get("/api/manejo/sanidade/:id", (req, res) => {
    const id = idValido(req.params.id);
    const d = id === null ? null : detalheManejo(db, id);
    if (!d) res.status(404).json(MANEJO_NAO_ENCONTRADO);
    else res.json(d);
  });
  app.post("/api/manejo/sanidade", soJson, lerJson, corpoObjeto, (req, res) => {
    responder(res, registrarManejo(db, req.body, contexto(req)), MANEJO_NAO_ENCONTRADO, (r) => {
      console.log(`[api] manejo ${r.id} registrado`);
      res.status(201).location(`/api/manejo/sanidade/${r.id}`).json({ id: r.id });
    });
  });
  app.post("/api/manejo/sanidade/:id/anular", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idValido(req.params.id);
    responder(res, id === null ? null : anularManejo(db, id, req.body, contexto(req)), MANEJO_NAO_ENCONTRADO, (r) => res.json({ id: r.id }));
  });
  app.delete("/api/manejo/sanidade/:id", (_req, res) => {
    res.status(405).set("allow", "GET").json({ erro: "O manejo nunca é apagado: anule com o motivo." });
  });

  app.get("/api/manejo/reproducao", (_req, res) => res.json(listarReproducao(db, {}, hoje())));
  app.get("/api/manejo/reproducao/opcoes", (_req, res) => res.json(opcoesReproducao(db, hoje())));
  app.post("/api/manejo/reproducao", soJson, lerJson, corpoObjeto, (req, res) => {
    responder(res, registrarReproducao(db, req.body, contexto(req)), { erro: "Evento não encontrado" }, (r) => {
      console.log(`[api] evento reprodutivo ${r.id} registrado`);
      res.status(201).json({ id: r.id });
    });
  });

  app.get("/api/atividades", (req, res) => {
    const st = req.query.status;
    if (st !== undefined && st !== "" && !["pendente", "concluida"].includes(st)) {
      res.status(400).json({ erro: "Status inválido: pendente ou concluida." });
      return;
    }
    res.json(listarTarefas(db, { status: st || null }, hoje()));
  });
  app.get("/api/atividades/opcoes", (_req, res) => res.json(opcoesTarefas(db, hoje())));
  app.get("/api/atividades/:id", (req, res) => {
    const id = idValido(req.params.id);
    const d = id === null ? null : detalheTarefa(db, id, hoje());
    if (!d) res.status(404).json(TAREFA_NAO_ENCONTRADA);
    else res.json(d);
  });
  app.post("/api/atividades", soJson, lerJson, corpoObjeto, (req, res) => {
    responder(res, criarTarefa(db, req.body, contexto(req)), TAREFA_NAO_ENCONTRADA, (r) => res.status(201).json({ id: r.id }));
  });
  app.patch("/api/atividades/:id", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idValido(req.params.id);
    responder(res, id === null ? null : mudarStatusTarefa(db, id, req.body, contexto(req)), TAREFA_NAO_ENCONTRADA, (r) => res.json({ id: r.id }));
  });

  app.get("/api/equipe", (_req, res) => res.json(listarEquipe(db, hoje())));
  app.get("/api/equipe/:id", (req, res) => {
    const id = idValido(req.params.id);
    const d = id === null ? null : detalheFuncionario(db, id, hoje());
    if (!d) res.status(404).json(FUNCIONARIO_NAO_ENCONTRADO);
    else res.json(d);
  });
  app.post("/api/equipe", soJson, lerJson, corpoObjeto, (req, res) => {
    responder(res, criarFuncionario(db, req.body, contexto(req)), FUNCIONARIO_NAO_ENCONTRADO, (r) => res.status(201).location(`/api/equipe/${r.id}`).json({ id: r.id }));
  });
  app.put("/api/equipe/:id", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idValido(req.params.id);
    responder(res, id === null ? null : editarFuncionario(db, id, req.body, contexto(req)), FUNCIONARIO_NAO_ENCONTRADO, (r) => res.json({ id: r.id }));
  });
  app.delete("/api/equipe/:id", (_req, res) => {
    res.status(405).set("allow", "GET, PUT").json({ erro: "O funcionário nunca é apagado: quem sai fica inativo." });
  });
  // Ponto de qualquer funcionário (admin, em /api/equipe) ou o próprio (qualquer perfil).
  app.post("/api/equipe/ponto", soJson, lerJson, corpoObjeto, (req, res) => {
    responder(res, registrarPonto(db, req.body, contexto(req)), FUNCIONARIO_NAO_ENCONTRADO, (r) => res.json(r));
  });
  app.post("/api/ponto/meu", soJson, lerJson, corpoObjeto, (req, res) => {
    const proprio = req.usuario?.funcionarioId ?? null;
    if (auth && proprio === null) {
      res.status(403).json({ erro: "Seu usuário não está ligado a um funcionário." });
      return;
    }
    const { funcionarioId: _ignorado, ...corpo } = req.body;
    responder(res, registrarPonto(db, corpo, { ...contexto(req), proprio: proprio ?? 1 }), FUNCIONARIO_NAO_ENCONTRADO, (r) => res.json(r));
  });

  const alertaPermitido = (req) => (a) => ehAdmin(req) || a.tipo !== "despesa_limite";
  app.get("/api/alertas", (req, res) => {
    const v = validarFiltrosAlertas(req.query);
    if (!v.ok) {
      res.status(400).json({ erro: "Filtro inválido.", campos: v.erros });
      return;
    }
    res.json(listarAlertas(db, v.filtros, hoje(), { permitido: alertaPermitido(req) }));
  });
  app.patch("/api/alertas/:id", soJson, lerJson, corpoObjeto, (req, res) => {
    const id = idValido(req.params.id);
    const tipo = id === null ? null : db.prepare("SELECT tipo FROM alertas WHERE id = ?").get(id)?.tipo;
    if (tipo === "despesa_limite" && !ehAdmin(req)) {
      res.status(403).json({ erro: "Seu perfil não tem acesso a esta função." });
      return;
    }
    responder(res, id === null || !tipo ? null : mudarStatusAlerta(db, id, req.body, contexto(req)), ALERTA_NAO_ENCONTRADO, (r) => res.json(r.alerta));
  });

  app.get("/api/relatorios", (req, res) => {
    res.json({ relatorios: RELATORIOS.filter((r) => ehAdmin(req) || !r.dinheiro) });
  });
  app.get("/api/relatorios/:arquivo", (req, res) => {
    const arquivo = String(req.params.arquivo);
    const csv = arquivo.endsWith(".csv");
    const v = validarRelatorio(csv ? arquivo.slice(0, -4) : arquivo, req.query);
    if (v.naoEncontrado) {
      res.status(404).json({ erro: "Relatório não encontrado" });
      return;
    }
    if (!v.ok) {
      res.status(400).json({ erro: v.erro });
      return;
    }
    if (v.relatorio.dinheiro && !ehAdmin(req)) {
      res.status(403).json({ erro: "Seu perfil não tem acesso a esta função." });
      return;
    }
    const completo = gerarRelatorio(db, v.relatorio, v.periodo, hoje());
    // Quem não é administrador: sem colunas em R$, sem os valores nas linhas e sem resumo em R$.
    const moedas = completo.colunas.filter((c) => c.tipo === "moeda").map((c) => c.chave);
    const rel = ehAdmin(req)
      ? completo
      : {
          ...completo,
          colunas: completo.colunas.filter((c) => c.tipo !== "moeda"),
          linhas: completo.linhas.map((l) => Object.fromEntries(Object.entries(l).filter(([k]) => !moedas.includes(k)))),
          resumo: (completo.resumo ?? []).filter((t) => !/R\$/.test(t)),
        };
    if (!csv) {
      res.json(rel);
      return;
    }
    const nome = `${v.relatorio.chave}-${hoje()}.csv`;
    res.set("content-type", "text/csv; charset=utf-8").set("content-disposition", `attachment; filename="${nome}"`).set("x-content-type-options", "nosniff").send(paraCsv(rel));
  });

  // Parte 9: Configurações e integrações, só leitura (o histórico só para o Administrador).
  app.get("/api/configuracoes", (req, res) => {
    res.json(montarConfiguracoes(db, { admin: ehAdmin(req) }));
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
