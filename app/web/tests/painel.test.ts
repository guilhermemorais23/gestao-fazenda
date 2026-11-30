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
  // D2: 3 cards da lista + Pendências (cardsDoTopo) = 4 de cara.
  assert.deepEqual([...cardsPrincipais(true)], ["animaisAtivos", "estoque", "confinamento"]);
  assert.equal(moeda(null), "—");
  assert.equal(moedaCompacta(undefined), "—");
  assert.equal(moeda(123456), "R$ 1.234,56");
});

// ---------- Visual novo (plano 2026-11-30) ----------

test("saudação pela hora de Brasília, com o primeiro nome sem os parênteses", async () => {
  const { saudacao } = await import("../lib/painel.ts");
  // Brasília = UTC−3: 08h00 BRT = 11h00Z.
  const em = (hhmm: string) => new Date(`2026-11-30T${hhmm}:00-03:00`);
  assert.equal(saudacao(em("08:00"), "Marina Alves (fictícia)"), "Bom dia, Marina!");
  assert.equal(saudacao(em("05:00"), "Marina"), "Bom dia, Marina!");
  assert.equal(saudacao(em("04:59"), "Marina"), "Boa noite, Marina!");
  assert.equal(saudacao(em("11:59"), "Marina Alves (fictícia)"), "Bom dia, Marina!");
  assert.equal(saudacao(em("12:00"), "Marina Alves (fictícia)"), "Boa tarde, Marina!");
  assert.equal(saudacao(em("17:59"), "João"), "Boa tarde, João!");
  assert.equal(saudacao(em("18:00"), "João"), "Boa noite, João!");
  assert.equal(saudacao(em("23:30"), null), "Boa noite!");
  assert.equal(saudacao(em("00:10"), "(fictícia)"), "Boa noite!");
});

test("cards do topo (D2): Rebanho, Estoque, Resultado e Pendências, com o estado do semáforo", async () => {
  const { cardsDoTopo } = await import("../lib/painel.ts");
  const c = cardsDoTopo(painel({ criticos: 1, alertas: [alerta(1, 3), alerta(2, 20)] }));
  assert.deepEqual(c.map((x) => x.chave), ["rebanho", "estoque", "resultado", "pendencias"]);
  assert.equal(c[0].valor.valor, "67");
  assert.equal(c[0].estado, "ok");
  assert.equal(c[1].estado, "atencao");
  assert.match(c[1].frase ?? "", /Suplemento mineral abaixo do mínimo/);
  assert.equal(c[2].estado, "ok");
  assert.match(c[2].valor.valor ?? "", /R\$/);
  assert.equal(c[3].valor.valor, "2");
  assert.equal(c[3].estado, "atencao");
  assert.match(c[3].frase ?? "", /^1 urgente/);
  assert.equal(cardsDoTopo(painel({ alertas: [alerta(1, 30)] }))[3].estado, "ok");
  for (const x of c) assert.ok(x.href.startsWith("/"), x.chave);
  // API fora do ar: tudo com traço e sem estado.
  assert.ok(cardsDoTopo(null).every((x) => x.valor.valor === null && x.estado === null));
});

test("cards do topo sem dinheiro (Campo): Confinamento no lugar do Resultado e nenhum R$", async () => {
  const { cardsDoTopo } = await import("../lib/painel.ts");
  const c = cardsDoTopo({ ...painel({ criticos: 1 }), semDinheiro: true });
  assert.deepEqual(c.map((x) => x.chave), ["rebanho", "estoque", "confinamento", "pendencias"]);
  const texto = JSON.stringify(c);
  assert.ok(!/R\$/.test(texto), texto);
});

test("ações rápidas (D5): 6 para o administrador, só pesagem, manejo e consumo para o Campo", async () => {
  const { acoesRapidas } = await import("../lib/painel.ts");
  assert.equal(acoesRapidas(false).length, 6);
  assert.deepEqual(acoesRapidas(true).map((a) => a.href), ["/pesagens/registrar", "/manejo/sanidade/novo", "/estoque/consumo"]);
  assert.ok(acoesRapidas(true).every((a) => !a.soAdmin));
  assert.ok(acoesRapidas(false).filter((a) => a.soAdmin).length === 3);
});

test("etiqueta do alerta: todos os tipos da API têm assunto; desconhecido vira Outro", async () => {
  const { TIPOS_ALERTA, etiquetaDoAlerta } = await import("../lib/painel.ts");
  const esperado: Record<string, string> = {
    estoque_minimo: "Estoque",
    vacina: "Manejo",
    vermifugacao: "Manejo",
    manejo: "Manejo",
    sem_pesagem: "Pesagem",
    parto: "Reprodução",
    atividade: "Tarefa",
    despesa_limite: "Financeiro",
  };
  for (const t of TIPOS_ALERTA) assert.equal(etiquetaDoAlerta(t).rotulo, esperado[t], t);
  assert.deepEqual(etiquetaDoAlerta("qualquer"), { chave: "outro", rotulo: "Outro", icone: "alerta" });
  assert.equal(etiquetaDoAlerta("constructor").rotulo, "Outro");
});

test("paginação numerada: 1, a atual ±1 e a última, com … nos buracos", async () => {
  const { paginasVisiveis } = await import("../lib/paginacao.ts");
  assert.deepEqual(paginasVisiveis(1, 1), [1]);
  assert.deepEqual(paginasVisiveis(1, 2), [1, 2]);
  assert.deepEqual(paginasVisiveis(2, 2), [1, 2]);
  assert.deepEqual(paginasVisiveis(1, 4), [1, 2, 3, 4]);
  assert.deepEqual(paginasVisiveis(4, 4), [1, 2, 3, 4]);
  assert.deepEqual(paginasVisiveis(1, 10), [1, 2, "…", 10]);
  assert.deepEqual(paginasVisiveis(5, 10), [1, "…", 4, 5, 6, "…", 10]);
  assert.deepEqual(paginasVisiveis(10, 10), [1, "…", 9, 10]);
  assert.deepEqual(paginasVisiveis(3, 10), [1, 2, 3, 4, "…", 10]);
  assert.deepEqual(paginasVisiveis(99, 10), [1, "…", 9, 10]);
});
