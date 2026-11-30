// Visão geral (imagem aprovada em 30/11): cards com variação, rosca, peso, financeiro, alertas e ações.
// Saíram os testes do semáforo, da manchete, do rebanho em lista e dos cards antigos: essas telas
// deixaram a Visão geral (pedido do usuário) e as funções foram apagadas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { oQueFazer } from "../lib/painel.ts";
import { caminhoDaLinha, pontosDaLinha } from "../lib/graficos.ts";
import type { Alerta } from "../lib/tipos.ts";

const alerta = (id: number, dias: number | null): Alerta => ({ id, tipo: "vacina", titulo: `A${id}`, status: "novo", dataPrevista: null, diasParaPrazo: dias, criadoEm: "2026-11-01", loteNome: null, animalCodigo: null, produtoNome: null }) as Alerta;

test("o que fazer agora: vencidos e sem data primeiro, no máximo 4", () => {
  const t = oQueFazer([alerta(1, 18), alerta(2, 5), alerta(3, null), alerta(4, -2), alerta(5, 10)]);
  assert.deepEqual(t.map((x) => x.id), [4, 3, 2, 5]);
  assert.equal(t[0].quando, "Venceu há 2 dias");
  assert.equal(t[0].urgente, true);
  assert.equal(t[3].urgente, false);
  assert.deepEqual(oQueFazer([]), []);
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

test("lista de pesagens: ?pagina da URL vira número válido", async () => {
  const { lerPaginaUrl } = await import("../lib/paginacao.ts");
  assert.equal(lerPaginaUrl("3"), 3);
  for (const ruim of [undefined, "", "0", "-1", "abc", "1.5", ["2"]]) assert.equal(lerPaginaUrl(ruim), 1);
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
