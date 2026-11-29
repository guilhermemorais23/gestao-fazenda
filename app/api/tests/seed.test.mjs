import { test, before } from "node:test";
import assert from "node:assert/strict";
import { abrirBanco, prepararEsquema, bancoVazio, VERSAO_ESQUEMA } from "../src/db/abrir.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";
import { aplicarSeed } from "../src/seed/aplicar.mjs";
import { diasEntre } from "../src/regras.mjs";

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

test("pesagens: pesos > 0, datas não futuras e nunca antes da entrada; bovinos e ovinos com 3", () => {
  assert.equal(um("SELECT COUNT(*) n FROM pesagens WHERE peso_kg <= 0").n, 0);
  assert.equal(um("SELECT COUNT(*) n FROM pesagens WHERE data > ?", DATA).n, 0);
  assert.equal(um("SELECT COUNT(*) n FROM pesagens p JOIN animais a ON a.id = p.animal_id WHERE p.data < a.data_entrada").n, 0);
  assert.equal(um("SELECT COUNT(*) n FROM pesagens p JOIN animais a ON a.id = p.animal_id WHERE a.data_saida IS NOT NULL AND p.data > a.data_saida").n, 0);
  const porAnimal = todos(
    "SELECT a.codigo, a.especie, COUNT(p.id) n FROM animais a LEFT JOIN pesagens p ON p.animal_id = a.id GROUP BY a.id",
  );
  for (const r of porAnimal) {
    assert.equal(r.n, r.especie === "equino" ? 1 : 3, r.codigo);
  }
  // Peso com no máximo uma casa decimal.
  for (const p of dados.pesagens) assert.equal(Math.round(p.peso_kg * 10) / 10, p.peso_kg);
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
  assert.equal(um("SELECT COUNT(*) n FROM lancamentos WHERE tipo = 'receita'").n, 1);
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
  for (const tabela of ["fazenda", "locais", "lotes", "animais", "pesagens", "produtos", "movimentacoes_estoque", "lancamentos", "alertas"]) {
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
