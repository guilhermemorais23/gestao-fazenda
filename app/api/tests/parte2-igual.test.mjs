// Os números da Parte 2 não podem mudar com o seed novo da Parte 3 (campos de cadastro,
// genealogia). As impressões digitais abaixo foram tiradas do Dashboard ANTES da Parte 3
// (commit feac5d9), para a data 2026-12-02, em todas as combinações de período e filtro.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { abrirBanco } from "../src/db/abrir.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";
import { aplicarSeed } from "../src/seed/aplicar.mjs";
import { montarDashboard } from "../src/dashboard.mjs";

const HOJE = "2026-12-02";
let db;

before(() => {
  db = abrirBanco(":memory:");
  // Acerto da demo (30/11, autorizado pelo usuário: "o resultado dos filtros negativo 30 dias,
  // arrume"): o seed ganhou receitas manuais (arrendamento e esterco), com ids no fim da lista.
  // Aqui elas saem, e o resto do Dashboard tem que continuar idêntico. Os números novos são
  // conferidos em dashboard.test.mjs ("resultado de 30 dias positivo").
  const dados = gerarDadosDemo(HOJE);
  dados.lancamentos = dados.lancamentos.filter((l) => !(l.tipo === "receita" && l.origem === "manual"));
  aplicarSeed(db, dados);
});

const painel = (periodo, especie = null, lote = null) => montarDashboard(db, { periodo, especie, lote }, HOJE);

// Parte 6 (D1, autorizado pelo usuário em 30/11): com o custo médio móvel o valor do estoque
// passou de R$ 6.654,90 para R$ 6.740,05 — só a Ração de confinamento (2 compras a preços
// diferentes) muda: R$ 5.187,00 -> R$ 5.272,15. Só esses dois campos mudam; o resto do
// Dashboard tem que continuar idêntico, então eles são conferidos à parte e voltam aos
// valores antigos antes do hash.
const ESTOQUE_ANTES = 665490;
const ESTOQUE_AGORA = 674005;
const RACAO_CONF_ANTES = 518700;
const RACAO_CONF_AGORA = 527215;

const ANTES = {
  "30|null|null": "9dd10433f6e4e57bdf6b35b49acba7c047c4956ade7dd9a44259e958346f16b3",
  "30|bovino|null": "67bf0a954326729e8207464e0ecd02859df6da62caebb5f14a8c849ffd19fa36",
  "30|ovino|null": "7475840b9dea1a8b687b4def49e339403c63d0c6ef26c05e50c38bf590e9ff11",
  "30|equino|null": "0b2204e31419f24da04719ab802e94db38fb78ba4781de408317af8d820dae95",
  "30|null|1": "7079c7c07c9c57b5dcbfa99f6987e43f2557a41e09f4e992835892c8c0b00275",
  "30|null|2": "f13a145522fb529ae743129ef6d807e1b7f2ff700ac30e20c82675d1c16a6ce2",
  "30|null|3": "d62aa25b993f48d849ee2ae3b224a87f586b139582abcbea5cd9220a804e8c1a",
  "90|null|null": "24175edec231b18f5bd365ca32b55eca53486e1ed255d2e43da15cf74a76f66e",
  "90|bovino|null": "b9af0218d282f5dd29717ffbc5306544383d6df991a104013582583b0507618b",
  "90|ovino|null": "6da5228e843af8309f7030b94ab1b089da58ec10c145fca5ee873b76ebbd77b7",
  "90|equino|null": "8861cf8e2e486d7cc907d6efef807c47dd2c9978e4c543bc2e21e20176bfc3f7",
  "90|null|1": "cffc0e45f9c47c189907be89fb97e111ab9c1f60ad53ecd45449e53bcedf10cb",
  "90|null|2": "30450abd63a5499e512918f28b6b6fcd65e40a45c0f3249461ead27fbd6ad6c2",
  "90|null|3": "02b5e72b5cb414c8af9b13c8dd56c642a6af295eecd2d8c548515c61a3c9d018",
  "365|null|null": "401ae50ace3bf89b1c061843e2b5c688eeeff11e6423be6005d920e91399faad",
  "365|bovino|null": "7e12d8fa2cfd732b9ac0d2bfeef14f8f4822174bd358db8fd14d97e5a026d39c",
  "365|ovino|null": "5ac9ffa3dd001ffd05d869614ed3865fa9fb9d5f856ca7a6ecac1aeb5f93a026",
  "365|equino|null": "b003a8b0b7c8817ebee7ed2e34982d0d86356b6ea7cd6739e8859734c6c05812",
  "365|null|1": "ff4bd6d99659d0da71e0f69af0be0d291978fefc248e90605e885b9633af5f10",
  "365|null|2": "5a3984e6461127006a577dcd019e4958d5cf08f071c4c48c6b059a42bb399ce8",
  "365|null|3": "0b051bfb8f17e3d34edb8a491fb84291f3a7b2feebded43a22569649c3f40811",
};

test("Dashboard inteiro idêntico ao da Parte 2 em todas as combinações de período e filtro", () => {
  for (const [chave, hash] of Object.entries(ANTES)) {
    const [p, e, l] = chave.split("|");
    const corpo = painel(Number(p), e === "null" ? null : e, l === "null" ? null : Number(l));
    assert.equal(corpo.cards.estoque.valorEstimadoCentavos, ESTOQUE_AGORA, `${chave} estoque`);
    corpo.cards.estoque.valorEstimadoCentavos = ESTOQUE_ANTES;
    const racao = corpo.cards.estoque.produtos.find((x) => x.id === 1);
    assert.equal(racao.valorEstimadoCentavos, RACAO_CONF_AGORA, `${chave} ração de confinamento`);
    racao.valorEstimadoCentavos = RACAO_CONF_ANTES;
    assert.equal(createHash("sha256").update(JSON.stringify(corpo)).digest("hex"), hash, chave);
  }
});

test("números da Parte 2 por extenso (30/90/365 dias)", () => {
  const despesas = { 30: 816000, 90: 6836000, 365: 9151000 };
  for (const p of [30, 90, 365]) {
    const c = painel(p).cards;
    assert.equal(c.animaisAtivos.total, 67);
    assert.deepEqual(c.especies, { bovinos: 39, ovinos: 20, equinos: 8 });
    assert.equal(c.confinamento.total, 14);
    assert.deepEqual(c.pesoMedio, { kg: 286.9, animaisPesados: 67 });
    assert.equal(c.estoque.saldoKg, 3279);
    assert.equal(c.estoque.valorEstimadoCentavos, ESTOQUE_AGORA);
    assert.equal(c.despesas.valorCentavos, despesas[p]);
    assert.equal(c.receitas.valorCentavos, 529348);
    assert.equal(c.resultado.valorCentavos, 529348 - despesas[p]);
  }
  const b = painel(30).blocos;
  assert.deepEqual(b.alertas.map((a) => a.titulo), [
    "Suplemento mineral abaixo do mínimo (150 kg; mínimo 300 kg)",
    "EQU-003 sem pesagem há mais de 60 dias",
    "Vacina aftosa do lote Recria bovinos",
    "Vermifugação do lote Ovinos",
    "Previsão de parto da OVI-007",
  ]);
  assert.deepEqual(
    b.peso.series.map((s) => [s.chave, s.pontos.map((p) => [p.mes, p.pesoMedioKg, p.pesagens])]),
    [
      ["lote-1", [["2026-08", 259.1, 25], ["2026-09", 284.2, 50], ["2026-10", 308.9, 25], ["2026-11", 326.2, 25]]],
      ["lote-2", [["2026-08", 381.7, 5], ["2026-09", 401.1, 14], ["2026-10", 438.8, 14], ["2026-11", 475.9, 14]]],
      ["lote-3", [["2026-08", 34.8, 20], ["2026-09", 38.8, 20], ["2026-10", 44.5, 40], ["2026-11", 50.2, 20]]],
      ["sem-lote-equino", [["2026-08", 420.2, 8], ["2026-09", 422.1, 8], ["2026-10", 422.5, 7], ["2026-11", 424.4, 7]]],
    ],
  );
});
