// Manejo › Atividades (visual novo): filtros da URL, filtragem, cards, prazo e ações por perfil.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FILTROS_VAZIOS,
  acoesDaAtividade,
  alvosDaAtividade,
  cardsAtividades,
  filtrarAtividades,
  hrefAtividades,
  hrefVerAtividade,
  iconeDaAtividade,
  intervaloPeriodo,
  lerFiltrosAtividades,
  opcoesDosFiltros,
  prazoDaAtividade,
  resumoAtividades,
  statusDaAtividade,
  temFiltro,
} from "../lib/listaAtividades.ts";
import type { Tarefa } from "../lib/tipos.ts";

const HOJE = "2026-12-01";

function tarefa(id: number, extra: Partial<Tarefa> = {}): Tarefa {
  return {
    id,
    titulo: `Tarefa ${id}`,
    tipo: "outro",
    tipoRotulo: "Outra",
    data: HOJE,
    hora: null,
    responsavelId: null,
    responsavelNome: null,
    animalCodigo: null,
    loteId: null,
    loteNome: null,
    localId: null,
    localNome: null,
    descricao: null,
    status: "pendente",
    atrasada: false,
    concluidaEm: null,
    concluidaPor: null,
    ...extra,
  };
}

const LISTA: Tarefa[] = [
  tarefa(1, { titulo: "Consertar a cerca do piquete", tipo: "manutencao", tipoRotulo: "Manutenção", data: "2026-11-29", atrasada: true, responsavelId: 4, responsavelNome: "Ana", localId: 2, localNome: "Piquete" }),
  tarefa(2, { titulo: "Fornecer ração", tipo: "alimentacao", data: HOJE, hora: "07:00", responsavelId: 3, responsavelNome: "Pedro", loteId: 7, loteNome: "Confinamento" }),
  tarefa(3, { titulo: "Vacina aftosa", tipo: "sanidade", data: "2026-12-06", responsavelId: 2, responsavelNome: "João", loteId: 5, loteNome: "Recria" }),
  tarefa(4, { titulo: "Pesagem do lote", tipo: "pesagem", data: "2026-11-30", status: "concluida", concluidaEm: "2026-11-30T10:00:00.000Z", concluidaPor: "demo", responsavelId: 3, responsavelNome: "Pedro", loteId: 7, loteNome: "Confinamento" }),
  tarefa(5, { titulo: "Revisar o bebedouro", descricao: "Água turva no cocho", data: "2026-10-20", status: "concluida", animalCodigo: "BOI-001" }),
];

test("lerFiltrosAtividades: aceita o que a Agenda manda e descarta o que não tem formato", () => {
  assert.deepEqual(lerFiltrosAtividades({ status: "pendente" }), { ...FILTROS_VAZIOS, status: "pendente" });
  assert.deepEqual(lerFiltrosAtividades({ status: "concluida", resp: "3", onde: "lote-7", periodo: "proximos7", q: "  ração " }), {
    status: "concluida",
    resp: "3",
    onde: "lote-7",
    periodo: "proximos7",
    q: "ração",
  });
  assert.deepEqual(lerFiltrosAtividades({ status: "x", resp: "1 OR 1", onde: "lote-0", periodo: "ontem" }), FILTROS_VAZIOS);
  assert.equal(lerFiltrosAtividades({ resp: "sem" }).resp, "sem");
  assert.equal(lerFiltrosAtividades({ q: "a".repeat(200) }).q.length, 80);
  assert.equal(lerFiltrosAtividades({ status: ["atrasada", "pendente"] }).status, "atrasada");
});

test("hrefAtividades: só os filtros ligados vão na URL, codificados", () => {
  assert.equal(hrefAtividades(FILTROS_VAZIOS), "/manejo/atividades");
  assert.equal(hrefAtividades({ ...FILTROS_VAZIOS, status: "atrasada", q: "cerca & mourão" }), "/manejo/atividades?status=atrasada&q=cerca+%26+mour%C3%A3o");
  assert.equal(temFiltro(FILTROS_VAZIOS), false);
  assert.equal(temFiltro({ ...FILTROS_VAZIOS, onde: "local-2" }), true);
});

test("intervaloPeriodo: hoje, próximos/últimos dias e o mês inteiro", () => {
  assert.equal(intervaloPeriodo("", HOJE), null);
  assert.deepEqual(intervaloPeriodo("hoje", HOJE), { inicio: HOJE, fim: HOJE });
  assert.deepEqual(intervaloPeriodo("proximos7", HOJE), { inicio: HOJE, fim: "2026-12-08" });
  assert.deepEqual(intervaloPeriodo("ultimos30", HOJE), { inicio: "2026-11-01", fim: HOJE });
  assert.deepEqual(intervaloPeriodo("mes", "2026-02-10"), { inicio: "2026-02-01", fim: "2026-02-28" });
});

test("filtrarAtividades: status pendente inclui as atrasadas; atrasada só as atrasadas", () => {
  const ids = (f: Partial<typeof FILTROS_VAZIOS>) => filtrarAtividades(LISTA, { ...FILTROS_VAZIOS, ...f }, HOJE).map((t) => t.id);
  assert.deepEqual(ids({}), [1, 2, 3, 4, 5]);
  assert.deepEqual(ids({ status: "pendente" }), [1, 2, 3]);
  assert.deepEqual(ids({ status: "atrasada" }), [1]);
  assert.deepEqual(ids({ status: "concluida" }), [4, 5]);
  assert.deepEqual(ids({ resp: "3" }), [2, 4]);
  assert.deepEqual(ids({ resp: "sem" }), [5]);
  assert.deepEqual(ids({ onde: "lote-7" }), [2, 4]);
  assert.deepEqual(ids({ onde: "local-2" }), [1]);
  assert.deepEqual(ids({ periodo: "ultimos7" }), [1, 2, 4]);
  assert.deepEqual(ids({ periodo: "proximos7", status: "pendente" }), [2, 3]);
  // Busca sem acento e sem caixa, em título, descrição, responsável, lote, local e animal.
  assert.deepEqual(ids({ q: "RACAO" }), [2]);
  assert.deepEqual(ids({ q: "turva" }), [5]);
  assert.deepEqual(ids({ q: "joão" }), [3]);
  assert.deepEqual(ids({ q: "boi-001" }), [5]);
  assert.deepEqual(ids({ q: "manutencao" }), [1]);
  // comStatus false: os cards contam com os outros filtros, sem o de status.
  assert.deepEqual(filtrarAtividades(LISTA, { ...FILTROS_VAZIOS, status: "concluida", resp: "3" }, HOJE, false).map((t) => t.id), [2, 4]);
});

test("resumo e cards: números reais, card de status liga e desliga o filtro", () => {
  const r = resumoAtividades(LISTA, HOJE);
  assert.deepEqual(r, { pendentes: 3, paraHoje: 1, atrasadas: 1, concluidas: 2, responsaveis: 3 });
  const cards = cardsAtividades(r, FILTROS_VAZIOS);
  assert.deepEqual(cards.map((c) => [c.chave, c.valor, c.href]), [
    ["pendentes", 3, "/manejo/atividades?status=pendente"],
    ["atrasadas", 1, "/manejo/atividades?status=atrasada"],
    ["concluidas", 2, "/manejo/atividades?status=concluida"],
    ["responsaveis", 3, null],
  ]);
  assert.equal(cards[1].tom, "laranja");
  assert.equal(cards[2].aux, "Todo o período");
  const ligado = cardsAtividades(r, { ...FILTROS_VAZIOS, status: "atrasada", periodo: "mes" });
  assert.equal(ligado[1].ativo, true);
  assert.equal(ligado[1].href, "/manejo/atividades?periodo=mes");
  assert.equal(ligado[2].aux, "Este mês");
  assert.equal(cardsAtividades({ ...r, atrasadas: 0 }, FILTROS_VAZIOS)[1].tom, "verde");
});

test("opções dos filtros: tiradas das atividades, em ordem, com 'Sem responsável'", () => {
  const o = opcoesDosFiltros(LISTA);
  assert.deepEqual(o.responsaveis.map((x) => x.rotulo), ["Ana", "João", "Pedro", "Sem responsável"]);
  assert.deepEqual(o.lotes, [
    { valor: "lote-7", rotulo: "Confinamento" },
    { valor: "lote-5", rotulo: "Recria" },
  ]);
  assert.deepEqual(o.locais, [{ valor: "local-2", rotulo: "Piquete" }]);
});

test("status, alvo, ícone e prazo de cada linha", () => {
  assert.deepEqual(LISTA.map(statusDaAtividade), ["atrasada", "pendente", "pendente", "concluida", "concluida"]);
  assert.deepEqual(alvosDaAtividade(LISTA[0]), [{ rotulo: "Local", nome: "Piquete" }]);
  assert.deepEqual(alvosDaAtividade(LISTA[4]), [{ rotulo: "Animal", nome: "BOI-001" }]);
  assert.equal(iconeDaAtividade("sanidade"), "vacina");
  assert.equal(iconeDaAtividade("outro"), "tarefa");
  assert.deepEqual(prazoDaAtividade(LISTA[0], HOJE), { apoio: "Atrasada há 2 dias", atrasada: true });
  assert.deepEqual(prazoDaAtividade(LISTA[1], HOJE), { apoio: "Hoje", atrasada: false });
  assert.deepEqual(prazoDaAtividade(LISTA[3], HOJE), { apoio: "Concluída em 30/11 por demo", atrasada: false });
  assert.deepEqual(prazoDaAtividade(LISTA[4], HOJE), { apoio: "Concluída", atrasada: false });
  assert.equal(hrefVerAtividade(LISTA[2]), "/manejo?mes=2026-12&dia=6");
});

test("ações do ⋯: o Campo não vê o link da Equipe; sem alvo nem responsável, menu vazio", () => {
  const chaves = (t: Tarefa, p: "administrador" | "campo") => acoesDaAtividade(t, p).map((a) => a.chave);
  assert.deepEqual(chaves(LISTA[1], "administrador"), ["lote", "responsavel"]);
  assert.deepEqual(chaves(LISTA[1], "campo"), ["lote"]);
  assert.deepEqual(chaves(LISTA[0], "campo"), ["local"]);
  assert.deepEqual(chaves(LISTA[4], "administrador"), ["animal"]);
  assert.deepEqual(chaves(tarefa(9), "campo"), []);
  const a = acoesDaAtividade(LISTA[4], "administrador")[0];
  assert.equal(a.tipo === "link" ? a.href : null, "/animais/BOI-001");
});
