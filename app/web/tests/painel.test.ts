// Acerto da demo: Semáforo do dia, "o que fazer agora", manchete e linhas do financeiro.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lotesQuePerderamPeso, manchete, oQueFazer, rebanhoVisivel, semaforo } from "../lib/painel.ts";
import { caminhoDaLinha, pontosDaLinha } from "../lib/graficos.ts";
import type { Alerta, Dashboard, SeriePeso } from "../lib/tipos.ts";

const serie = (rotulo: string, pesos: number[]): SeriePeso => ({
  chave: rotulo,
  rotulo,
  especie: "bovino",
  loteId: 1,
  pontos: pesos.map((p, i) => ({ mes: `2026-0${i + 1}`, pesoMedioKg: p, pesagens: 10 })),
});

function painel(o: { resultado?: number; criticos?: number; series?: SeriePeso[]; alertas?: Alerta[] } = {}): Dashboard {
  const r = o.resultado ?? 298348;
  return {
    ficticio: true,
    fazenda: null,
    dataReferencia: "2026-11-30",
    hoje: "2026-11-30",
    periodo: { dias: 30, inicio: "2026-11-01", fim: "2026-11-30" },
    filtros: { periodo: 30, especie: null, lote: null },
    semResultado: false,
    cards: {
      animaisAtivos: { total: 67 },
      especies: { bovinos: 39, ovinos: 20, equinos: 8 },
      confinamento: { total: 14 },
      pesoMedio: { kg: 286.9, animaisPesados: 67 },
      estoque: { saldoKg: 3279, valorEstimadoCentavos: 674005, fazendaToda: false, produtos: [] },
      despesas: { valorCentavos: 816000, fazendaToda: false },
      receitas: { valorCentavos: 816000 + r, fazendaToda: false },
      resultado: { valorCentavos: r, negativo: r < 0, rotulo: "", fazendaToda: false },
    },
    blocos: {
      rebanho: [],
      peso: { agrupamento: "mes", minimoPesagens: 3, series: o.series ?? [serie("Recria", [268, 292, 326])] },
      financeiro: { agrupamento: "semana", fazendaToda: false, barras: [] },
      estoqueCritico: Array.from({ length: o.criticos ?? 0 }, (_, i) => ({ id: i + 1, nome: i ? "Sal" : "Suplemento mineral", unidade: "kg", saldoKg: 150, minimoKg: 300, faltaKg: 150 })),
      alertas: o.alertas ?? [],
      atividades: [],
    },
  } as Dashboard;
}

const alerta = (id: number, dias: number | null): Alerta => ({ id, tipo: "vacina", titulo: `A${id}`, status: "novo", dataPrevista: null, diasParaPrazo: dias, criadoEm: "2026-11-01", loteNome: null, animalCodigo: null, produtoNome: null }) as Alerta;

test("semáforo: tudo certo quando lotes ganham peso, estoque em dia e caixa positivo", () => {
  const [rebanho, estoque, caixa] = semaforo(painel());
  assert.deepEqual([rebanho.estado, estoque.estado, caixa.estado], ["ok", "ok", "ok"]);
  assert.equal(rebanho.valor, "67 animais");
  assert.match(caixa.frase, /Receitas acima das despesas nos últimos 30 dias/);
});

test("semáforo: atenção com lote perdendo peso, produto abaixo do mínimo e caixa negativo", () => {
  const [rebanho, estoque, caixa] = semaforo(painel({ resultado: -5000, criticos: 1, series: [serie("Recria", [300, 290]), serie("Ovinos", [30, 35])] }));
  assert.equal(rebanho.estado, "atencao");
  assert.match(rebanho.frase, /^Recria perdeu peso/);
  assert.equal(estoque.estado, "atencao");
  assert.match(estoque.frase, /Suplemento mineral abaixo do mínimo \(faltam 150 kg\)/);
  assert.equal(caixa.estado, "atencao");
  assert.deepEqual(lotesQuePerderamPeso([serie("Só um mês", [300])]), []);
});

test("o que fazer agora: vencidos e sem data primeiro, no máximo 4", () => {
  const t = oQueFazer([alerta(1, 18), alerta(2, 5), alerta(3, null), alerta(4, -2), alerta(5, 10)]);
  assert.deepEqual(t.map((x) => x.id), [4, 3, 2, 5]);
  assert.equal(t[0].quando, "Venceu há 2 dias");
  assert.equal(t[0].urgente, true);
  assert.equal(t[3].urgente, false);
  assert.deepEqual(oQueFazer([]), []);
});

test("manchete: diz o peso, o caixa e o estoque numa frase", () => {
  assert.equal(manchete(painel()), "Os lotes ganharam peso no último mês, e o caixa do período fechou positivo em R$\u00a02.983,48.");
  const m = manchete(painel({ resultado: -286652, criticos: 1 }));
  assert.match(m, /as despesas passaram as receitas em R\$\s2\.866,52; 1 produto está abaixo do estoque mínimo\.$/);
});

test("linha do financeiro: pontos no eixo de 0 ao teto e caminho M/L", () => {
  const a = { largura: 100, altura: 60, esquerda: 10, direita: 10, topo: 10, base: 10 };
  const p = pontosDaLinha([0, 50, 100], 100, a);
  assert.deepEqual(p, [{ x: 10, y: 50 }, { x: 50, y: 30 }, { x: 90, y: 10 }]);
  assert.equal(caminhoDaLinha(p), "M10.0,50.0 L50.0,30.0 L90.0,10.0");
  assert.equal(caminhoDaLinha([]), "");
  assert.deepEqual(pontosDaLinha([5], 0, a), [{ x: 50, y: 50 }]);
});

test("paginação: 20 por página, página inválida vira a mais próxima, filtros ficam no link", async () => {
  const { paginar, hrefDaPagina } = await import("../lib/paginacao.ts");
  const lista = Array.from({ length: 68 }, (_, i) => i + 1);
  const p1 = paginar(lista, undefined);
  assert.deepEqual([p1.pagina, p1.paginas, p1.inicio, p1.fim, p1.itens.length], [1, 4, 1, 20, 20]);
  const p4 = paginar(lista, "4");
  assert.deepEqual([p4.inicio, p4.fim, p4.itens.length], [61, 68, 8]);
  assert.equal(paginar(lista, "99").pagina, 4);
  assert.equal(paginar(lista, "-1").pagina, 1);
  assert.equal(paginar(lista, "abc").pagina, 1);
  assert.equal(paginar([], "2").inicio, 0);
  assert.equal(hrefDaPagina("/animais", { especie: "bovino", pagina: "3" }, 2), "/animais?especie=bovino&pagina=2");
  assert.equal(hrefDaPagina("/animais", { pagina: "2" }, 1), "/animais");
});

test("rebanho por espécie: no máximo 6 linhas, maiores primeiro", () => {
  const n = (q: number) => ({ rotulo: `E${q}`, quantidade: q });
  assert.deepEqual(rebanhoVisivel([n(2), n(5)]).map((x) => x.quantidade), [5, 2]);
  assert.deepEqual(rebanhoVisivel([1, 9, 3, 7, 5, 8, 2, 4].map(n)).map((x) => x.quantidade), [9, 8, 7, 5, 4, 3]);
});

test("lista de pesagens: ?pagina da URL vira número válido", async () => {
  const { lerPaginaUrl } = await import("../lib/paginacao.ts");
  assert.equal(lerPaginaUrl("3"), 3);
  for (const ruim of [undefined, "", "0", "-1", "abc", "1.5", ["2"]]) assert.equal(lerPaginaUrl(ruim), 1);
});

test("perfil sem dinheiro (Campo): semáforo sem Caixa, manchete sem R$, cards sem dinheiro; moeda(null) = —", async () => {
  const { moeda, moedaCompacta } = await import("../lib/formato.ts");
  const { cardsPrincipais, CARDS_DE_DINHEIRO } = await import("../lib/dashboard.ts");
  const d = { ...painel({ criticos: 1 }), semDinheiro: true };
  assert.deepEqual(semaforo(d).map((l) => l.chave), ["rebanho", "estoque"]);
  assert.ok(!/R\$/.test(manchete(d)), manchete(d));
  assert.match(manchete(d), /abaixo do estoque mínimo/);
  assert.ok(cardsPrincipais(true).every((c) => !CARDS_DE_DINHEIRO.includes(c)));
  assert.equal(cardsPrincipais(true).length, 4);
  assert.equal(moeda(null), "—");
  assert.equal(moedaCompacta(undefined), "—");
  assert.equal(moeda(123456), "R$ 1.234,56");
});
