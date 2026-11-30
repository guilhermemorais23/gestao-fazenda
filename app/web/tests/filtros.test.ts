import { test } from "node:test";
import assert from "node:assert/strict";
import type { Lote } from "../lib/tipos.ts";
import { FILTROS_PADRAO, lerFiltros, montarQuery, montarQueryEm, trocarFiltro, lotesDaEspecie, opcoesSemApi } from "../lib/filtros.ts";

const LOTES: Lote[] = [
  { id: 1, nome: "Recria bovinos", especie: "bovino" },
  { id: 2, nome: "Confinamento bovinos", especie: "bovino" },
  { id: 3, nome: "Ovinos", especie: "ovino" },
];
const IDS = LOTES.map((l) => l.id);

test("sem nada na URL: padrão (30 dias, todas as espécies, todos os lotes)", () => {
  assert.deepEqual(lerFiltros({}, IDS), { periodo: 30, especie: null, lote: null });
  assert.deepEqual(FILTROS_PADRAO, { periodo: 30, especie: null, lote: null });
});

test("lê os três filtros válidos da URL", () => {
  assert.deepEqual(lerFiltros({ periodo: "90", especie: "bovino", lote: "2" }, IDS), {
    periodo: 90,
    especie: "bovino",
    lote: 2,
  });
  assert.equal(lerFiltros({ periodo: "365" }, IDS).periodo, 365);
});

test("valor inválido volta ao padrão, sem erro", () => {
  assert.deepEqual(lerFiltros({ periodo: "7", especie: "gato", lote: "abc" }, IDS), FILTROS_PADRAO);
  assert.equal(lerFiltros({ lote: "99" }, IDS).lote, null, "lote que não existe");
  assert.equal(lerFiltros({ lote: "2.5" }, IDS).lote, null);
  assert.equal(lerFiltros({ lote: "-1" }, IDS).lote, null);
  assert.equal(lerFiltros({ periodo: "30abc" }, IDS).periodo, 30);
  assert.equal(lerFiltros({ periodo: ["90", "365"] }, IDS).periodo, 30, "parâmetro repetido");
});

test("sem lista de lotes (API fora do ar), o lote é ignorado", () => {
  assert.equal(lerFiltros({ lote: "2" }, []).lote, null);
});

test("espécie e lote incompatíveis vindos da URL continuam (a API responde zero)", () => {
  assert.deepEqual(lerFiltros({ especie: "ovino", lote: "2" }, IDS), { periodo: 30, especie: "ovino", lote: 2 });
});

test("monta a URL só com o que difere do padrão, na ordem periodo, especie, lote", () => {
  assert.equal(montarQuery(FILTROS_PADRAO), "/");
  assert.equal(montarQuery({ periodo: 90, especie: null, lote: null }), "/?periodo=90");
  assert.equal(montarQuery({ periodo: 30, especie: "ovino", lote: 3 }), "/?especie=ovino&lote=3");
  assert.equal(montarQuery({ periodo: 365, especie: "bovino", lote: 2 }), "/?periodo=365&especie=bovino&lote=2");
});

test("ler a URL montada devolve os mesmos filtros", () => {
  const f = { periodo: 90, especie: "bovino", lote: 1 } as const;
  const query = Object.fromEntries(new URLSearchParams(montarQuery(f).slice(2)));
  assert.deepEqual(lerFiltros(query, IDS), f);
});

test("trocar a espécie limpa o lote", () => {
  const atual = { periodo: 90, especie: "bovino", lote: 2 } as const;
  assert.deepEqual(trocarFiltro(atual, "especie", "ovino"), { periodo: 90, especie: "ovino", lote: null });
  assert.deepEqual(trocarFiltro(atual, "especie", ""), { periodo: 90, especie: null, lote: null });
});

test("trocar período ou lote mantém o resto", () => {
  const atual = { periodo: 30, especie: "bovino", lote: 2 } as const;
  assert.deepEqual(trocarFiltro(atual, "periodo", "365"), { periodo: 365, especie: "bovino", lote: 2 });
  assert.deepEqual(trocarFiltro(atual, "lote", "1"), { periodo: 30, especie: "bovino", lote: 1 });
  assert.deepEqual(trocarFiltro(atual, "lote", ""), { periodo: 30, especie: "bovino", lote: null });
});

test("trocarFiltro com valor inválido volta ao padrão daquele filtro", () => {
  const atual = { periodo: 90, especie: "bovino", lote: 2 } as const;
  assert.equal(trocarFiltro(atual, "periodo", "7").periodo, 30);
  assert.equal(trocarFiltro(atual, "especie", "gato").especie, null);
  assert.equal(trocarFiltro(atual, "lote", "x").lote, null);
});

test("opções de lote: todas sem espécie; só as da espécie escolhida", () => {
  assert.deepEqual(lotesDaEspecie(LOTES, null).map((l) => l.id), [1, 2, 3]);
  assert.deepEqual(lotesDaEspecie(LOTES, "bovino").map((l) => l.id), [1, 2]);
  assert.deepEqual(lotesDaEspecie(LOTES, "equino"), []);
});

test("API fora do ar (lista de lotes desconhecida): guarda o lote da URL só para mostrar", () => {
  assert.equal(lerFiltros({ lote: "2" }, null).lote, 2);
  assert.equal(lerFiltros({ lote: "abc" }, null).lote, null);
  assert.deepEqual(lerFiltros({ especie: "ovino", periodo: "90" }, null), { periodo: 90, especie: "ovino", lote: null });
});

test("opções dos selects desligados mostram o filtro da URL", () => {
  const o = opcoesSemApi({ periodo: 90, especie: "ovino", lote: null });
  assert.equal(o.periodos.find((p) => p.valor === 90)?.rotulo, "Últimos 90 dias");
  assert.equal(o.periodos.find((p) => p.valor === 365)?.rotulo, "Últimos 12 meses");
  assert.equal(o.especies.find((e) => e.valor === "ovino")?.rotulo, "Ovinos");
  assert.deepEqual(o.lotes, []);
  assert.deepEqual(opcoesSemApi({ periodo: 30, especie: null, lote: 7 }).lotes, [{ id: 7, nome: "Lote 7" }]);
});

test("montarQueryEm: mesma query em outra página (Pesagens)", () => {
  assert.equal(montarQueryEm("/", { periodo: 90, especie: null, lote: null }), "/?periodo=90");
  assert.equal(montarQueryEm("/pesagens", FILTROS_PADRAO), "/pesagens");
  assert.equal(montarQueryEm("/pesagens", { periodo: 365, especie: "ovino", lote: 3 }), "/pesagens?periodo=365&especie=ovino&lote=3");
});
