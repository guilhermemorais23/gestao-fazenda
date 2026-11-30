import { test, before } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco, prepararEsquema, bancoVazio, VERSAO_ESQUEMA } from "../src/db/abrir.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";
import { aplicarSeed, prepararDemo } from "../src/seed/aplicar.mjs";
import { diasEntre, CATEGORIAS } from "../src/regras.mjs";

const DATA = "2026-12-02";
let db;
let dados;

before(() => {
  dados = gerarDadosDemo(DATA);
  db = abrirBanco(":memory:");
  aplicarSeed(db, dados);
});

const um = (sql, ...p) => db.prepare(sql).get(...p);
const todos = (sql, ...p) => db.prepare(sql).all(...p);

function codigos(prefixo, n) {
  return Array.from({ length: n }, (_, i) => `${prefixo}-${String(i + 1).padStart(3, "0")}`);
}

test("esquema: versão gravada, chaves estrangeiras ligadas e fazenda marcada como fictícia", () => {
  assert.equal(um("PRAGMA user_version").user_version, VERSAO_ESQUEMA);
  assert.equal(um("PRAGMA foreign_keys").foreign_keys, 1);
  const f = um("SELECT * FROM fazenda");
  assert.equal(f.nome, "Fazenda Horizonte");
  assert.equal(f.municipio, "Campo Verde");
  assert.equal(f.uf, "MS");
  assert.equal(f.area_ha, 850);
  assert.equal(f.ficticio, 1);
  assert.equal(f.data_referencia, DATA);
});

test("esquema: restrições CHECK recusam dado inválido", () => {
  const animal = um("SELECT id FROM animais WHERE codigo = 'BOI-001'").id;
  assert.throws(() => db.prepare("INSERT INTO pesagens (animal_id, data, peso_kg) VALUES (?, ?, ?)").run(animal, DATA, 0));
  assert.throws(() =>
    db.prepare("INSERT INTO animais (codigo, especie, sexo, data_entrada, origem_entrada, status) VALUES ('X-1', 'gato', 'M', ?, 'inicial', 'ativo')").run(DATA),
  );
  assert.throws(() =>
    db.prepare("INSERT INTO lancamentos (tipo, categoria, descricao, valor_centavos, data_competencia, origem) VALUES ('despesa', 'Outros', 'x', -1, ?, 'manual')").run(DATA),
  );
  assert.throws(() =>
    db.prepare("INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, data) VALUES (1, 'consumo', 0, ?)").run(DATA),
  );
  // Chave estrangeira: pesagem de animal inexistente.
  assert.throws(() => db.prepare("INSERT INTO pesagens (animal_id, data, peso_kg) VALUES (9999, ?, 10)").run(DATA));
});

test("rebanho: 40 bovinos, 20 ovinos e 8 equinos com os códigos da spec", () => {
  for (const [especie, prefixo, n] of [["bovino", "BOI", 40], ["ovino", "OVI", 20], ["equino", "EQU", 8]]) {
    const lista = todos("SELECT codigo FROM animais WHERE especie = ? ORDER BY codigo", especie).map((r) => r.codigo);
    assert.deepEqual(lista, codigos(prefixo, n));
  }
  assert.equal(um("SELECT COUNT(*) n FROM animais").n, 68);
});

test("rebanho: 3 lotes com 25/15/20 animais; equinos sem lote", () => {
  const lotes = todos(
    "SELECT l.nome, l.especie, COUNT(a.id) n FROM lotes l LEFT JOIN animais a ON a.lote_id = l.id GROUP BY l.id ORDER BY l.id",
  );
  assert.deepEqual(
    lotes.map((l) => [l.nome, l.especie, l.n]),
    [
      ["Recria bovinos", "bovino", 25],
      ["Confinamento bovinos", "bovino", 15],
      ["Ovinos", "ovino", 20],
    ],
  );
  const recria = todos("SELECT a.codigo FROM animais a JOIN lotes l ON l.id = a.lote_id WHERE l.nome = 'Recria bovinos' ORDER BY a.codigo");
  assert.deepEqual(recria.map((r) => r.codigo), codigos("BOI", 25));
  assert.equal(um("SELECT COUNT(*) n FROM animais WHERE especie = 'equino' AND lote_id IS NULL").n, 8);
  assert.equal(um("SELECT COUNT(*) n FROM animais a JOIN locais lo ON lo.id = a.local_id WHERE a.especie = 'equino' AND lo.nome = 'Pasto 2 (equinos)'").n, 8);
  // Todo animal tem espécie válida e o lote (se houver) é da mesma espécie.
  assert.equal(um("SELECT COUNT(*) n FROM animais a JOIN lotes l ON l.id = a.lote_id WHERE l.especie <> a.especie").n, 0);
});

test("rebanho: BOI-040 vendido, com a ficha ainda no banco; 67 ativos (39/20/8)", () => {
  const boi = um("SELECT * FROM animais WHERE codigo = 'BOI-040'");
  assert.equal(boi.status, "vendido");
  assert.ok(boi.data_saida && boi.data_saida <= DATA);
  assert.equal(um("SELECT COUNT(*) n FROM animais WHERE status <> 'ativo'").n, 1);
  const ativos = todos("SELECT especie, COUNT(*) n FROM animais WHERE status = 'ativo' GROUP BY especie ORDER BY especie");
  assert.deepEqual(ativos.map((r) => [r.especie, r.n]), [["bovino", 39], ["equino", 8], ["ovino", 20]]);
  // BOI-031..040 vieram da compra de garrotes.
  const comprados = todos("SELECT codigo FROM animais WHERE origem_entrada = 'compra' ORDER BY codigo").map((r) => r.codigo);
  assert.deepEqual(comprados, codigos("BOI", 40).slice(30));
});

test("pesagens: pesos > 0, datas não futuras e nunca antes da entrada; pesagem mensal de todos os grupos", () => {
  assert.equal(um("SELECT COUNT(*) n FROM pesagens WHERE peso_kg <= 0").n, 0);
  assert.equal(um("SELECT COUNT(*) n FROM pesagens WHERE data > ?", DATA).n, 0);
  assert.equal(um("SELECT COUNT(*) n FROM pesagens p JOIN animais a ON a.id = p.animal_id WHERE p.data < a.data_entrada").n, 0);
  assert.equal(um("SELECT COUNT(*) n FROM pesagens p JOIN animais a ON a.id = p.animal_id WHERE a.data_saida IS NOT NULL AND p.data > a.data_saida").n, 0);
  const porAnimal = Object.fromEntries(
    todos("SELECT a.codigo, COUNT(p.id) n FROM animais a LEFT JOIN pesagens p ON p.animal_id = a.id GROUP BY a.id").map((r) => [r.codigo, r.n]),
  );
  const esperado = {};
  for (const c of codigos("BOI", 25)) esperado[c] = 5; // recria: a cada 28 dias desde a entrada
  for (const c of codigos("BOI", 30).slice(25)) esperado[c] = 4; // confinamento inicial
  for (const c of codigos("BOI", 40).slice(30)) esperado[c] = 3; // garrotes comprados
  for (const c of codigos("OVI", 20)) esperado[c] = 5;
  for (const c of codigos("EQU", 8)) esperado[c] = c === "EQU-003" ? 2 : 4; // EQU-003 ficou sem pesar
  assert.deepEqual(porAnimal, esperado);
  assert.equal(um("SELECT COUNT(*) n FROM pesagens").n, 305);
  // Peso com no máximo uma casa decimal.
  for (const p of dados.pesagens) assert.equal(Math.round(p.peso_kg * 10) / 10, p.peso_kg);
});

test("pesagens: GMD plausível entre pesagens seguidas; nenhum animal perde peso; equino adulto quase estável", () => {
  const faixa = {
    "Recria bovinos": [0.4, 0.8],
    "Confinamento bovinos": [1.0, 1.6],
    Ovinos: [0.08, 0.22],
    equino: [0.01, 0.15],
  };
  for (const a of dados.animais) {
    const ps = dados.pesagens.filter((p) => p.animal_id === a.id).sort((x, y) => x.data.localeCompare(y.data));
    assert.ok(ps.length >= 2, `${a.codigo}: precisa de 2 pesagens para ter GMD`);
    const [min, max] = faixa[a.lote_id ? dados.lotes.find((l) => l.id === a.lote_id).nome : a.especie];
    for (let i = 1; i < ps.length; i++) {
      const dias = diasEntre(ps[i - 1].data, ps[i].data);
      assert.ok(dias >= 20 && dias <= 35, `${a.codigo}: ${dias} dias entre pesagens`);
      const g = (ps[i].peso_kg - ps[i - 1].peso_kg) / dias;
      assert.ok(ps[i].peso_kg > ps[i - 1].peso_kg, `${a.codigo} perdeu peso em ${ps[i].data}`);
      assert.ok(g >= min && g <= max, `${a.codigo}: GMD ${g.toFixed(3)} fora de ${min}-${max}`);
    }
  }
});

// Conta só com o gerador (sem banco nem dashboard): média do mês por grupo de manejo, nos
// 6 meses de calendário que terminam no mês da data, só ativos, mês com 3+ pesagens.
function mesesDoGrafico(d, hoje) {
  const [a, m] = hoje.split("-").map(Number);
  const t = a * 12 + (m - 1) - 5;
  const inicio = `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
  const animal = new Map(d.animais.map((x) => [x.id, x]));
  const grupos = new Map();
  for (const p of d.pesagens) {
    const an = animal.get(p.animal_id);
    if (an.status !== "ativo" || p.data.slice(0, 7) < inicio || p.data > hoje) continue;
    const g = an.lote_id ? `lote-${an.lote_id}` : `sem-lote-${an.especie}`;
    const meses = grupos.get(g) ?? new Map();
    const mes = meses.get(p.data.slice(0, 7)) ?? [];
    mes.push(p.peso_kg);
    meses.set(p.data.slice(0, 7), mes);
    grupos.set(g, meses);
  }
  const saida = {};
  for (const [g, meses] of grupos) {
    saida[g] = [...meses.entries()]
      .filter(([, v]) => v.length >= 3)
      .sort(([x], [y]) => x.localeCompare(y))
      .map(([mes, v]) => [mes, Math.round(v.reduce((s, x) => s + Math.round(x * 10), 0) / v.length) / 10]);
  }
  return saida;
}

test("gráfico de peso para qualquer dia de reset (2 anos): 4 grupos com 3+ meses e média que nunca cai", () => {
  for (let hoje = "2026-01-01"; hoje <= "2027-12-31"; hoje = new Date(Date.parse(`${hoje}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) {
    const g = mesesDoGrafico(gerarDadosDemo(hoje), hoje);
    assert.deepEqual(Object.keys(g).sort(), ["lote-1", "lote-2", "lote-3", "sem-lote-equino"], hoje);
    for (const [chave, pontos] of Object.entries(g)) {
      assert.ok(pontos.length >= 3, `${hoje} ${chave}: ${pontos.length} meses`);
      for (let i = 1; i < pontos.length; i++) {
        assert.ok(pontos[i][1] >= pontos[i - 1][1], `${hoje} ${chave}: ${pontos[i - 1].join(" ")} -> ${pontos[i].join(" ")}`);
      }
    }
  }
});

test("pesagens: faixas plausíveis de peso de entrada", () => {
  const entrada = (codigo) => {
    const a = dados.animais.find((x) => x.codigo === codigo);
    return dados.pesagens.filter((p) => p.animal_id === a.id).sort((x, y) => x.data.localeCompare(y.data))[0].peso_kg;
  };
  for (const c of codigos("BOI", 25)) assert.ok(entrada(c) >= 220 && entrada(c) <= 300, c);
  for (const c of codigos("BOI", 40).slice(25)) assert.ok(entrada(c) >= 360 && entrada(c) <= 420, c);
  for (const c of codigos("OVI", 20)) assert.ok(entrada(c) >= 25 && entrada(c) <= 40, c);
  for (const c of codigos("EQU", 8)) assert.ok(entrada(c) >= 380 && entrada(c) <= 450, c);
});

function saldos() {
  return todos(`
    SELECT p.nome, p.estoque_minimo,
           COALESCE(SUM(CASE m.tipo WHEN 'entrada' THEN m.quantidade ELSE -m.quantidade END), 0) saldo
      FROM produtos p LEFT JOIN movimentacoes_estoque m ON m.produto_id = p.id
     GROUP BY p.id ORDER BY p.id`);
}

test("estoque: 3 produtos e só o Suplemento mineral abaixo do mínimo", () => {
  const s = saldos();
  assert.deepEqual(s.map((r) => r.nome), ["Ração de confinamento", "Ração ovinos", "Suplemento mineral"]);
  assert.deepEqual(s.filter((r) => r.saldo < r.estoque_minimo).map((r) => r.nome), ["Suplemento mineral"]);
  assert.deepEqual(s.map((r) => r.estoque_minimo), [2000, 300, 300]);
});

test("estoque: nenhum saldo negativo em nenhum momento; consumos ligados a um lote", () => {
  for (const produto of dados.produtos) {
    const movs = dados.movimentacoes
      .filter((m) => m.produto_id === produto.id)
      .sort((a, b) => a.data.localeCompare(b.data) || a.id - b.id);
    let saldo = 0;
    for (const m of movs) {
      saldo += m.tipo === "entrada" ? m.quantidade : -m.quantidade;
      assert.ok(saldo >= 0, `${produto.nome} negativo em ${m.data}`);
      assert.ok(m.data <= DATA);
    }
  }
  assert.equal(um("SELECT COUNT(*) n FROM movimentacoes_estoque WHERE tipo = 'consumo' AND lote_id IS NULL").n, 0);
  const consumoConf = um(
    "SELECT COUNT(*) n FROM movimentacoes_estoque m JOIN produtos p ON p.id = m.produto_id JOIN lotes l ON l.id = m.lote_id WHERE p.nome = 'Ração de confinamento' AND m.tipo = 'consumo' AND l.nome = 'Confinamento bovinos'",
  ).n;
  assert.ok(consumoConf >= 10, "consumo semanal ligado ao lote Confinamento");
  const consumoOvi = um(
    "SELECT COUNT(*) n FROM movimentacoes_estoque m JOIN produtos p ON p.id = m.produto_id JOIN lotes l ON l.id = m.lote_id WHERE p.nome = 'Ração ovinos' AND m.tipo = 'consumo' AND l.nome = 'Ovinos'",
  ).n;
  assert.ok(consumoOvi >= 1);
});

test("sem dupla contagem: cada entrada de estoque tem exatamente 1 despesa de valor = quantidade x custo", () => {
  const entradas = todos(`
    SELECT m.id, m.quantidade, m.custo_unitario_centavos,
           COUNT(l.id) n, SUM(l.valor_centavos) valor, MIN(l.tipo) tipo, MIN(l.origem) origem
      FROM movimentacoes_estoque m LEFT JOIN lancamentos l ON l.movimentacao_id = m.id
     WHERE m.tipo = 'entrada' GROUP BY m.id`);
  assert.ok(entradas.length >= 3);
  for (const e of entradas) {
    assert.equal(e.n, 1, `entrada ${e.id}`);
    assert.equal(e.tipo, "despesa");
    assert.equal(e.origem, "compra_estoque");
    assert.equal(e.valor, e.quantidade * e.custo_unitario_centavos);
  }
  // Cada um dos 3 produtos teve pelo menos uma entrada (spec 22).
  assert.equal(um("SELECT COUNT(DISTINCT produto_id) n FROM movimentacoes_estoque WHERE tipo = 'entrada'").n, 3);
});

test("sem dupla contagem: consumo não gera lançamento", () => {
  assert.equal(
    um("SELECT COUNT(*) n FROM lancamentos l JOIN movimentacoes_estoque m ON m.id = l.movimentacao_id WHERE m.tipo = 'consumo'").n,
    0,
  );
});

test("sem dupla contagem: 1 receita de venda ligada ao BOI-040 e 1 despesa da compra de garrotes ligada ao lote", () => {
  const vendas = todos("SELECT l.*, a.codigo FROM lancamentos l JOIN animais a ON a.id = l.animal_id WHERE l.origem = 'venda_animal'");
  assert.equal(vendas.length, 1);
  assert.equal(vendas[0].codigo, "BOI-040");
  assert.equal(vendas[0].tipo, "receita");
  // Receita de venda de animal é só uma; as outras 5 são manuais (arrendamento e esterco, acerto da demo).
  assert.equal(um("SELECT COUNT(*) n FROM lancamentos WHERE tipo = 'receita' AND origem <> 'manual'").n, 1);
  assert.equal(um("SELECT COUNT(*) n FROM lancamentos WHERE tipo = 'receita' AND origem = 'manual'").n, 5);
  assert.equal(vendas[0].data_competencia, um("SELECT data_saida d FROM animais WHERE codigo = 'BOI-040'").d);

  const compras = todos("SELECT l.*, lo.nome lote FROM lancamentos l LEFT JOIN lotes lo ON lo.id = l.lote_id WHERE l.origem = 'compra_animais'");
  assert.equal(compras.length, 1);
  assert.equal(compras[0].tipo, "despesa");
  assert.equal(compras[0].lote, "Confinamento bovinos");
  assert.match(compras[0].descricao, /10 garrotes/);
  // Os 10 garrotes apontam para essa mesma despesa.
  assert.equal(um("SELECT COUNT(*) n FROM animais WHERE compra_lancamento_id = ?", compras[0].id).n, 10);
});

test("financeiro: todo lançamento automático tem origem; valores em centavos inteiros", () => {
  for (const l of dados.lancamentos) {
    assert.ok(Number.isInteger(l.valor_centavos) && l.valor_centavos >= 0, l.descricao);
    assert.ok(l.data_competencia <= DATA);
    if (l.origem === "compra_estoque") assert.ok(l.movimentacao_id, l.descricao);
    if (l.origem === "venda_animal") assert.ok(l.animal_id, l.descricao);
    if (l.origem === "compra_animais") assert.ok(l.lote_id, l.descricao);
  }
  const categorias = new Set(dados.lancamentos.filter((l) => l.tipo === "despesa").map((l) => l.categoria));
  for (const c of ["Compra de animais", "Ração e insumos", "Combustível", "Veterinário", "Mão de obra", "Manutenção", "Frete"]) {
    assert.ok(categorias.has(c), c);
  }
  // Os dados cobrem cerca de 120 dias.
  const datas = dados.lancamentos.map((l) => l.data_competencia).sort();
  assert.ok(diasEntre(datas[0], DATA) >= 100 && diasEntre(datas[0], DATA) <= 130);
});

test("alertas: 5 alertas e os de estoque e de pesagem batem com os dados", () => {
  const alertas = todos("SELECT * FROM alertas ORDER BY id");
  assert.equal(alertas.length, 5);
  assert.deepEqual(
    alertas.map((a) => [a.tipo, a.status, a.data_prevista ? diasEntre(DATA, a.data_prevista) : null]),
    [
      ["estoque_minimo", "novo", null],
      ["vacina", "novo", 5],
      ["vermifugacao", "visto", 10],
      ["sem_pesagem", "novo", null],
      ["parto", "novo", 18],
    ],
  );

  // Alerta de estoque = exatamente os produtos abaixo do mínimo pelo saldo calculado.
  const abaixo = saldos().filter((r) => r.saldo < r.estoque_minimo).map((r) => r.nome);
  const alertaEstoque = todos("SELECT p.nome FROM alertas a JOIN produtos p ON p.id = a.produto_id WHERE a.tipo = 'estoque_minimo'").map((r) => r.nome);
  assert.deepEqual(alertaEstoque, abaixo);

  // Alerta "sem pesagem" = exatamente os ativos com última pesagem há mais de 60 dias.
  const semPesagem = todos(`
    SELECT a.codigo FROM animais a
     WHERE a.status = 'ativo'
       AND (SELECT MAX(p.data) FROM pesagens p WHERE p.animal_id = a.id) < ?`, "2026-10-03").map((r) => r.codigo);
  assert.deepEqual(semPesagem, ["EQU-003"]);
  const alertaPesagem = todos("SELECT an.codigo FROM alertas a JOIN animais an ON an.id = a.animal_id WHERE a.tipo = 'sem_pesagem'").map((r) => r.codigo);
  assert.deepEqual(alertaPesagem, ["EQU-003"]);
  assert.match(alertas[3].titulo, /EQU-003/);

  // Parto da OVI-007 (fêmea) e vacina/vermifugação ligadas aos lotes certos.
  assert.equal(um("SELECT an.codigo, an.sexo FROM alertas a JOIN animais an ON an.id = a.animal_id WHERE a.tipo = 'parto'").codigo, "OVI-007");
  assert.equal(um("SELECT an.sexo FROM alertas a JOIN animais an ON an.id = a.animal_id WHERE a.tipo = 'parto'").sexo, "F");
  assert.equal(um("SELECT l.nome FROM alertas a JOIN lotes l ON l.id = a.lote_id WHERE a.tipo = 'vacina'").nome, "Recria bovinos");
  assert.equal(um("SELECT l.nome FROM alertas a JOIN lotes l ON l.id = a.lote_id WHERE a.tipo = 'vermifugacao'").nome, "Ovinos");
});

test("determinismo: mesma data dá exatamente os mesmos dados e o mesmo banco", () => {
  assert.deepEqual(gerarDadosDemo(DATA), dados);
  const outro = abrirBanco(":memory:");
  aplicarSeed(outro, gerarDadosDemo(DATA));
  for (const tabela of ["fazenda", "locais", "lotes", "animais", "pesagens", "produtos", "movimentacoes_estoque", "lancamentos", "alertas", "movimentacoes_animal"]) {
    assert.deepEqual(outro.prepare(`SELECT * FROM ${tabela} ORDER BY 1`).all(), db.prepare(`SELECT * FROM ${tabela} ORDER BY 1`).all(), tabela);
  }
  outro.close();
});

test("determinismo: outra data muda só as datas, não os pesos nem os valores", () => {
  const outro = gerarDadosDemo("2026-12-10");
  assert.deepEqual(outro.pesagens.map((p) => p.peso_kg), dados.pesagens.map((p) => p.peso_kg));
  assert.deepEqual(outro.lancamentos.map((l) => l.valor_centavos), dados.lancamentos.map((l) => l.valor_centavos));
  assert.equal(outro.fazenda.data_referencia, "2026-12-10");
});

test("aplicarSeed apaga tudo antes: rodar duas vezes não duplica", () => {
  aplicarSeed(db, dados);
  assert.equal(um("SELECT COUNT(*) n FROM animais").n, 68);
  assert.equal(um("SELECT COUNT(*) n FROM alertas").n, 5);
});

test("gerarDadosDemo recusa data inválida", () => {
  assert.throws(() => gerarDadosDemo("02/12/2026"), /data/i);
});

test("prepararEsquema apaga e recria quando a versão gravada é mais velha", () => {
  const velho = abrirBanco(":memory:");
  aplicarSeed(velho, dados);
  assert.equal(prepararEsquema(velho), false, "versão atual: não mexe");
  assert.equal(velho.prepare("SELECT COUNT(*) n FROM animais").get().n, 68);

  velho.exec("PRAGMA user_version = 0");
  velho.exec("CREATE TABLE sobra_antiga (x)");
  assert.equal(prepararEsquema(velho), true, "versão velha: recria");
  assert.equal(velho.prepare("PRAGMA user_version").get().user_version, VERSAO_ESQUEMA);
  assert.equal(velho.prepare("SELECT COUNT(*) n FROM animais").get().n, 0);
  assert.equal(velho.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name = 'sobra_antiga'").get().n, 0);
  assert.equal(bancoVazio(velho), true);
  velho.close();
});

test("prepararEsquema recusa banco de versão mais nova que o código", () => {
  const novo = abrirBanco(":memory:");
  novo.exec(`PRAGMA user_version = ${VERSAO_ESQUEMA + 1}`);
  assert.throws(() => prepararEsquema(novo), /mais nova/);
  novo.close();
});

// ---------- Parte 3: campos de cadastro, genealogia e esquema v2 ----------

test("esquema v2: colunas novas de animais, tipo da pesagem e tabela de auditoria", () => {
  assert.ok(VERSAO_ESQUEMA >= 2);
  const colunas = todos("PRAGMA table_info(animais)").map((c) => c.name);
  for (const c of ["brinco", "nome", "categoria", "nascimento_estimado", "pai_id", "mae_id", "observacoes", "motivo_saida"]) {
    assert.ok(colunas.includes(c), c);
  }
  assert.ok(todos("PRAGMA table_info(pesagens)").some((c) => c.name === "tipo"));
  const aud = todos("PRAGMA table_info(auditoria)").map((c) => c.name);
  assert.deepEqual(aud, ["id", "data_hora", "usuario", "acao", "entidade", "registro_id", "mudancas"]);
  assert.equal(um("SELECT COUNT(*) n FROM auditoria").n, 0, "o seed não grava auditoria");
});

test("esquema v2: CHECK recusa morto sem motivo, brinco repetido e origem desconhecida", () => {
  const ins = (extra) =>
    db.prepare(
      `INSERT INTO animais (codigo, especie, sexo, categoria, data_entrada, origem_entrada, status, data_saida, motivo_saida, brinco)
       VALUES (:codigo, 'ovino', 'F', 'ovelha', :data, :origem, :status, :saida, :motivo, :brinco)`,
    ).run({ codigo: "OVI-900", data: DATA, origem: "outro", status: "ativo", saida: null, motivo: null, brinco: null, ...extra });
  assert.throws(() => ins({ status: "morto", saida: DATA, motivo: null }), /CHECK/);
  assert.throws(() => ins({ brinco: "BR-0001" }), /UNIQUE/);
  assert.throws(() => ins({ origem: "doacao" }), /CHECK/);
  assert.throws(
    () => db.prepare("INSERT INTO animais (codigo, especie, sexo, data_entrada, origem_entrada, status) VALUES ('OVI-901', 'ovino', 'F', ?, 'outro', 'ativo')").run(DATA),
    /NOT NULL/,
    "categoria obrigatória",
  );
  assert.equal(um("SELECT COUNT(*) n FROM animais WHERE codigo LIKE 'OVI-9%'").n, 0);
});

test("seed: brinco BR-0001.. em todos, nome só nos equinos, observações em alguns", () => {
  const animais = todos("SELECT codigo, especie, brinco, nome, observacoes FROM animais ORDER BY id");
  animais.forEach((a, i) => assert.equal(a.brinco, `BR-${String(i + 1).padStart(4, "0")}`, a.codigo));
  for (const a of animais) {
    if (a.especie === "equino") assert.ok(a.nome && a.nome.length <= 60, a.codigo);
    else assert.equal(a.nome, null, a.codigo);
  }
  assert.equal(animais.find((a) => a.codigo === "EQU-001").nome, "Trovão");
  const comObs = animais.filter((a) => a.observacoes);
  assert.ok(comObs.length >= 3 && comObs.length <= 10, `${comObs.length} com observações`);
  for (const a of comObs) assert.ok(a.observacoes.length <= 500);
});

test("seed: categoria coerente com espécie, sexo e idade", () => {
  for (const a of todos("SELECT codigo, especie, sexo, categoria, nascimento FROM animais")) {
    const cat = CATEGORIAS[a.especie].find((c) => c.valor === a.categoria);
    assert.ok(cat, `${a.codigo}: categoria ${a.categoria}`);
    assert.equal(cat.sexo, a.sexo, `${a.codigo}: ${a.categoria} x sexo ${a.sexo}`);
    const idade = diasEntre(a.nascimento, DATA);
    const esperado = {
      bovino: idade < 730 ? "garrote" : "boi",
      ovino: idade < 365 ? (a.sexo === "M" ? "borrego" : "borrega") : a.sexo === "M" ? "carneiro" : "ovelha",
      equino: a.sexo === "F" ? "egua" : a.codigo === "EQU-001" ? "garanhao" : "cavalo",
    }[a.especie];
    assert.equal(a.categoria, esperado, `${a.codigo} com ${idade} dias`);
  }
});

test("seed: genealogia (6 ovinos jovens + EQU-008) válida pelas regras do cadastro", () => {
  const filhos = todos(`
    SELECT f.codigo, f.especie, f.nascimento,
           p.codigo pai, p.sexo pai_sexo, p.especie pai_especie, p.nascimento pai_nasc,
           m.codigo mae, m.sexo mae_sexo, m.especie mae_especie, m.nascimento mae_nasc
      FROM animais f LEFT JOIN animais p ON p.id = f.pai_id LEFT JOIN animais m ON m.id = f.mae_id
     WHERE f.pai_id IS NOT NULL OR f.mae_id IS NOT NULL ORDER BY f.codigo`);
  assert.equal(filhos.length, 7);
  assert.equal(filhos.filter((f) => f.especie === "ovino").length, 6);
  const equ = filhos.find((f) => f.codigo === "EQU-008");
  assert.deepEqual([equ.pai, equ.mae], ["EQU-001", "EQU-002"]);
  for (const f of filhos) {
    assert.ok(f.pai && f.mae, `${f.codigo}: pai e mãe`);
    assert.equal(f.pai_sexo, "M", f.codigo);
    assert.equal(f.mae_sexo, "F", f.codigo);
    assert.equal(f.pai_especie, f.especie);
    assert.equal(f.mae_especie, f.especie);
    assert.notEqual(f.pai, f.codigo);
    assert.notEqual(f.mae, f.codigo);
    // Pai e mãe nasceram pelo menos 300 dias antes do filho.
    assert.ok(diasEntre(f.pai_nasc, f.nascimento) >= 300, `${f.codigo}: pai ${f.pai}`);
    assert.ok(diasEntre(f.mae_nasc, f.nascimento) >= 300, `${f.codigo}: mãe ${f.mae}`);
    assert.ok(f.nascimento <= um("SELECT data_entrada d FROM animais WHERE codigo = ?", f.codigo).d);
  }
  // Os ovinos com pais são os mais jovens do rebanho.
  const jovens = todos("SELECT codigo FROM animais WHERE especie = 'ovino' ORDER BY nascimento DESC LIMIT 6").map((r) => r.codigo).sort();
  assert.deepEqual(filhos.filter((f) => f.especie === "ovino").map((f) => f.codigo), jovens);
});

test("seed: pesagem no dia da entrada é do tipo 'entrada'; as outras são 'acompanhamento'", () => {
  const r = todos(`SELECT p.tipo, (p.data = a.data_entrada) no_dia, COUNT(*) n FROM pesagens p JOIN animais a ON a.id = p.animal_id
                    GROUP BY p.tipo, no_dia ORDER BY p.tipo`);
  assert.deepEqual(r.map((x) => [x.tipo, x.no_dia, x.n]), [["acompanhamento", 0, 245], ["entrada", 1, 60]]);
});

test("seed: o sorteio não mudou — só a data de nascimento do EQU-008 foi acertada para depois dos pais", () => {
  // Mesmos campos da Parte 2, menos nascimento do EQU-008.
  const r = todos("SELECT codigo, nascimento FROM animais WHERE codigo IN ('EQU-001', 'EQU-002', 'EQU-008') ORDER BY codigo");
  assert.ok(r[2].nascimento > r[0].nascimento && r[2].nascimento > r[1].nascimento);
  assert.equal(diasEntre(r[1].nascimento, r[2].nascimento), 1461, "4 anos depois da mãe");
});

test("banco da Parte 2 (esquema v1) é recriado vazio no esquema atual e recebe o seed", () => {
  const v1 = abrirBanco(":memory:");
  aplicarSeed(v1, dados);
  v1.exec("PRAGMA user_version = 1");
  assert.equal(prepararEsquema(v1), true);
  assert.equal(v1.prepare("PRAGMA user_version").get().user_version, VERSAO_ESQUEMA);
  assert.equal(bancoVazio(v1), true);
  assert.equal(prepararDemo(v1, DATA), true, "banco vazio: gera os dados");
  assert.equal(v1.prepare("SELECT COUNT(*) n FROM animais").get().n, 68);
  assert.equal(prepararDemo(v1, DATA), false, "já tem dados: não mexe");
  v1.close();
});

// ---------- Parte 4: lotes, locais e movimentações de animal (esquema v3) ----------

test("esquema v3: campos de lote e local da spec 6 e tabela movimentacoes_animal", () => {
  assert.ok(VERSAO_ESQUEMA >= 3);
  const col = (t) => todos(`PRAGMA table_info(${t})`).map((c) => c.name);
  assert.deepEqual(col("lotes"), ["id", "nome", "especie", "objetivo", "data_formacao", "local_id", "responsavel", "observacoes", "status"]);
  assert.deepEqual(col("locais"), ["id", "nome", "tipo", "capacidade", "area_ha", "status", "observacoes"]);
  assert.deepEqual(col("movimentacoes_animal"), [
    "id", "animal_id", "data", "lote_origem_id", "local_origem_id", "lote_destino_id", "local_destino_id", "motivo", "usuario", "registrado_em",
  ]);
  // CHECK: destino igual à origem, local de destino vazio, tipo/status desconhecido.
  const ins = (o) =>
    db.prepare(
      `INSERT INTO movimentacoes_animal (animal_id, data, lote_origem_id, local_origem_id, lote_destino_id, local_destino_id, usuario, registrado_em)
       VALUES (1, :data, :lo, :so, :ld, :sd, 'demo', '2026-12-02T00:00:00.000Z')`,
    ).run({ data: DATA, lo: 1, so: 1, ld: 1, sd: 1, ...o });
  assert.throws(() => ins({}), /CHECK/);
  assert.throws(() => ins({ sd: null }), /NOT NULL/);
  assert.throws(() => db.prepare("UPDATE lotes SET status = 'apagado' WHERE id = 1").run(), /CHECK/);
  assert.throws(() => db.prepare("UPDATE locais SET tipo = 'lago' WHERE id = 1").run(), /CHECK/);
  assert.throws(() => db.prepare("UPDATE locais SET capacidade = 0 WHERE id = 1").run(), /CHECK/);
  assert.throws(() => db.prepare("INSERT INTO auditoria (data_hora, usuario, acao, entidade, registro_id, mudancas) VALUES ('x', 'demo', 'criado', 'inexistente', 1, '[]')").run(), /CHECK/);
});

test("seed v3: lotes e locais com os campos novos; 10 movimentações (BOI-031..040) e só elas", () => {
  assert.deepEqual(
    todos("SELECT id, objetivo, data_formacao, responsavel, status FROM lotes ORDER BY id").map((l) => [l.id, l.objetivo, l.data_formacao, l.responsavel, l.status]),
    [[1, "recria", "2026-08-04", "João (capataz)", "ativo"], [2, "confinamento", "2026-08-24", "João (capataz)", "ativo"], [3, "cria", "2026-08-14", "João (capataz)", "ativo"]],
  );
  assert.deepEqual(
    todos("SELECT id, tipo, capacidade, status FROM locais ORDER BY id").map((l) => [l.id, l.tipo, l.capacidade, l.status]),
    [[1, "pasto", 30, "ativo"], [2, "pasto", 12, "ativo"], [3, "piquete", 40, "ativo"], [4, "confinamento", 20, "ativo"], [5, "curral", 50, "ativo"], [6, "deposito", null, "ativo"]],
  );
  assert.equal(um("SELECT COUNT(*) n FROM movimentacoes_animal").n, 10);
  const r = um(`SELECT COUNT(*) n, MIN(a.codigo) de, MAX(a.codigo) ate FROM movimentacoes_animal m JOIN animais a ON a.id = m.animal_id
                 WHERE m.data = date(a.data_entrada, '+1 day') AND m.local_origem_id = 5 AND m.local_destino_id = 4`);
  assert.deepEqual([r.n, r.de, r.ate], [10, "BOI-031", "BOI-040"]);
  // Terminam onde já estavam: o lote/local atual é o destino da última movimentação.
  assert.equal(um("SELECT COUNT(*) n FROM animais WHERE codigo BETWEEN 'BOI-031' AND 'BOI-040' AND lote_id = 2 AND local_id = 4").n, 10);
});

test("banco da Parte 3 (esquema v2) é recriado no v3 e recebe o seed com as movimentações", () => {
  const v2 = abrirBanco(":memory:");
  aplicarSeed(v2, dados);
  v2.exec("PRAGMA user_version = 2");
  assert.equal(prepararEsquema(v2), true);
  assert.equal(v2.prepare("PRAGMA user_version").get().user_version, VERSAO_ESQUEMA);
  assert.equal(prepararDemo(v2, DATA), true);
  assert.equal(v2.prepare("SELECT COUNT(*) n FROM movimentacoes_animal").get().n, 10);
  v2.close();
});

// ---------- Parte 5: entradas e pesagem manual (esquema v4) ----------

test("esquema v4: tabela entradas, ligação da compra e campos novos da pesagem", () => {
  assert.ok(VERSAO_ESQUEMA >= 4);
  const col = (t) => todos(`PRAGMA table_info(${t})`).map((c) => c.name);
  assert.deepEqual(col("entradas"), [
    "id", "tipo", "data", "especie", "lote_id", "local_id", "fornecedor", "responsavel", "documento", "observacoes", "valor_total_centavos", "usuario", "registrado_em",
  ]);
  assert.ok(col("lancamentos").includes("entrada_id"));
  for (const c of ["entrada_id", "custo_aquisicao_centavos"]) assert.ok(col("animais").includes(c), c);
  for (const c of ["equipamento", "responsavel", "observacao", "origem_dado", "usuario", "registrado_em", "discrepancia_confirmada", "anulada_em", "anulada_motivo", "anulada_por"]) {
    assert.ok(col("pesagens").includes(c), c);
  }
  // Compra precisa de valor; nascimento não tem valor; tipo de pesagem antigo é recusado.
  const ent = (o) =>
    db.prepare("INSERT INTO entradas (tipo, data, especie, local_id, valor_total_centavos, usuario, registrado_em) VALUES (:tipo, :data, 'bovino', 1, :valor, 'demo', 'x')")
      .run({ tipo: "compra", data: DATA, valor: null, ...o });
  assert.throws(() => ent({}), /CHECK/);
  assert.throws(() => ent({ valor: 0 }), /CHECK/);
  assert.throws(() => ent({ tipo: "nascimento", valor: 100 }), /CHECK/);
  assert.throws(() => ent({ valor: 1.5 }), /CHECK/);
  assert.throws(() => db.prepare("INSERT INTO pesagens (animal_id, data, peso_kg, tipo) VALUES (1, ?, 10, 'rotina')").run(DATA), /CHECK/);
  // Uma pesagem válida por animal por dia.
  const dia = um("SELECT data FROM pesagens WHERE animal_id = 1 LIMIT 1").data;
  assert.throws(() => db.prepare("INSERT INTO pesagens (animal_id, data, peso_kg) VALUES (1, ?, 10)").run(dia), /UNIQUE/);
  // Compra sem entrada é recusada; uma entrada tem no máximo uma despesa.
  const lanc = (entrada) =>
    db.prepare("INSERT INTO lancamentos (tipo, categoria, descricao, valor_centavos, data_competencia, origem, entrada_id) VALUES ('despesa', 'Compra de animais', 'x', 1, ?, 'compra_animais', ?)").run(DATA, entrada);
  assert.throws(() => lanc(null), /CHECK/);
  assert.throws(() => lanc(1), /UNIQUE/);
  assert.equal(um("SELECT COUNT(*) n FROM entradas").n, 1);
});

test("seed v4: entrada dos garrotes ligada à despesa existente; custo de aquisição 3.200,00 cada; nada mais mudou", () => {
  const e = todos("SELECT * FROM entradas");
  assert.equal(e.length, 1);
  const compra = um("SELECT * FROM lancamentos WHERE origem = 'compra_animais'");
  assert.equal(compra.entrada_id, e[0].id);
  assert.equal(compra.valor_centavos, 3_200_000);
  assert.equal(compra.lote_id, 2);
  assert.deepEqual([e[0].tipo, e[0].data, e[0].especie, e[0].lote_id, e[0].local_id, e[0].valor_total_centavos], ["compra", compra.data_competencia, "bovino", 2, 5, 3_200_000]);
  assert.equal(um("SELECT COUNT(*) n FROM animais WHERE entrada_id = ? AND compra_lancamento_id = ? AND custo_aquisicao_centavos = 320000", e[0].id, compra.id).n, 10);
  assert.equal(um("SELECT COUNT(*) n FROM animais WHERE entrada_id IS NULL AND custo_aquisicao_centavos IS NULL").n, 58);
  assert.equal(um("SELECT COUNT(*) n FROM pesagens WHERE anulada_em IS NOT NULL OR discrepancia_confirmada <> 0 OR origem_dado <> 'manual'").n, 0);
});

test("banco da Parte 4 (esquema v3) é recriado no esquema atual e recebe o seed com a entrada", () => {
  const v3 = abrirBanco(":memory:");
  aplicarSeed(v3, dados);
  v3.exec("PRAGMA user_version = 3");
  assert.equal(prepararEsquema(v3), true);
  assert.equal(v3.prepare("PRAGMA user_version").get().user_version, VERSAO_ESQUEMA);
  assert.equal(prepararDemo(v3, DATA), true);
  assert.equal(v3.prepare("SELECT COUNT(*) n FROM entradas").get().n, 1);
  v3.close();
});

// ---------- Parte 6: estoque e alimentação (esquema v5) ----------

test("esquema v5: produto com categoria/status, movimentação com custo, lote, usuário; auditoria de produto", () => {
  assert.ok(VERSAO_ESQUEMA >= 5);
  const p = um("SELECT * FROM produtos WHERE id = 3");
  assert.deepEqual([p.categoria, p.unidade, p.status, p.observacoes], ["suplemento", "kg", "ativo", null]);
  assert.throws(() => db.prepare("UPDATE produtos SET unidade = 'saco' WHERE id = 1").run(), /CHECK/);
  // Categoria: a lista (fixas + criadas pelo usuário) é conferida na API; o banco só barra vazio ou longo.
  assert.throws(() => db.prepare("UPDATE produtos SET categoria = '' WHERE id = 1").run(), /CHECK/);
  // Consumo sem lote ou sem animais do dia, entrada com lote: recusados pelo banco.
  const ins = (tipo, lote, animais, unit) =>
    db.prepare("INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, custo_unitario_centavos, custo_centavos, data, lote_id, animais_no_lote, usuario, registrado_em) VALUES (1, ?, 1, ?, 1, ?, ?, ?, 'demo', 'x')").run(tipo, unit, DATA, lote, animais);
  assert.throws(() => ins("consumo", null, 1, null), /CHECK/);
  assert.throws(() => ins("consumo", 2, null, null), /CHECK/);
  assert.throws(() => ins("entrada", 2, null, 100), /CHECK/);
  db.prepare("INSERT INTO auditoria (data_hora, usuario, acao, entidade, registro_id, mudancas) VALUES ('x', 'demo', 'criado', 'produto', 1, '[]')").run();
  db.prepare("DELETE FROM auditoria WHERE entidade = 'produto'").run();
  // Seed: todo consumo tem custo e quantos animais o lote tinha no dia.
  assert.equal(um("SELECT COUNT(*) n FROM movimentacoes_estoque WHERE tipo = 'consumo' AND (animais_no_lote IS NULL OR animais_no_lote < 1)").n, 0);
  assert.deepEqual(todos("SELECT DISTINCT lote_id, animais_no_lote FROM movimentacoes_estoque WHERE tipo = 'consumo' AND lote_id = 3").map((r) => r.animais_no_lote), [20]);
});

test("banco da Parte 5 (esquema v4) é recriado no v5 e recebe o seed com custo de cada consumo", () => {
  const v4 = abrirBanco(":memory:");
  aplicarSeed(v4, dados);
  v4.exec("PRAGMA user_version = 4");
  assert.equal(prepararEsquema(v4), true);
  assert.equal(v4.prepare("PRAGMA user_version").get().user_version, VERSAO_ESQUEMA);
  assert.equal(prepararDemo(v4, DATA), true);
  assert.equal(v4.prepare("SELECT COUNT(*) n FROM movimentacoes_estoque WHERE tipo = 'consumo' AND custo_centavos > 0").get().n, 35);
  v4.close();
});
