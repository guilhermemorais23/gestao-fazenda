// Agenda do Manejo: calendário do mês, leitura da URL, rótulos de quando e junção das 3 fontes.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acoesDoEvento,
  contagemAtividades,
  diasComEvento,
  diasNoMes,
  eventosDaAgenda,
  eventosDoDia,
  gradeDoMes,
  hrefDia,
  lerAgendaUrl,
  mesVizinho,
  proximasAtividades,
  rotuloMes,
  rotuloQuando,
} from "../lib/agenda.ts";
import type { ListaAtividades, ListaManejos, ListaReproducao, Manejo, Tarefa } from "../lib/tipos.ts";

test("grade de novembro/2026: sempre 6 semanas de domingo a sábado, como na imagem", () => {
  const g = gradeDoMes("2026-11");
  assert.equal(g.length, 6);
  for (const semana of g) assert.equal(semana.length, 7);
  // 01/11/2026 é domingo: a 1ª semana começa nele.
  assert.deepEqual(g[0][0], { data: "2026-11-01", dia: 1, doMes: true });
  // 30/11 é segunda; depois dele, dezembro completa a grade até 12/12.
  assert.deepEqual(g[4][1], { data: "2026-11-30", dia: 30, doMes: true });
  assert.deepEqual(g[4][6], { data: "2026-12-05", dia: 5, doMes: false });
  assert.deepEqual(g[5][6], { data: "2026-12-12", dia: 12, doMes: false });
  assert.equal(g.flat().filter((c) => c.doMes).length, 30);
});

test("grade: mês que começa no meio da semana traz os dias do mês anterior", () => {
  const g = gradeDoMes("2026-12"); // 01/12/2026 é terça
  assert.deepEqual(g[0].slice(0, 3).map((c) => [c.data, c.doMes]), [["2026-11-29", false], ["2026-11-30", false], ["2026-12-01", true]]);
  assert.equal(g.flat().filter((c) => c.doMes).length, 31);
  assert.equal(g[5][6].data, "2027-01-09");
  // Fevereiro/2026 cabe em 4 semanas, mas a grade continua com 6 (altura fixa).
  assert.equal(gradeDoMes("2026-02").length, 6);
  assert.equal(diasNoMes("2028-02"), 29);
  assert.equal(diasNoMes("2026-11"), 30);
});

test("mês vizinho e rótulo do mês, virando o ano", () => {
  assert.equal(mesVizinho("2026-11", 1), "2026-12");
  assert.equal(mesVizinho("2026-12", 1), "2027-01");
  assert.equal(mesVizinho("2026-01", -1), "2025-12");
  assert.equal(rotuloMes("2026-11"), "Novembro 2026");
  assert.equal(rotuloMes("2027-03"), "Março 2027");
});

test("URL da agenda: ?mes=2026-11&dia=25, com volta segura para hoje", () => {
  const hoje = "2026-11-30";
  assert.deepEqual(lerAgendaUrl({ mes: "2026-11", dia: "25" }, hoje), { mes: "2026-11", dia: "2026-11-25" });
  assert.deepEqual(lerAgendaUrl({}, hoje), { mes: "2026-11", dia: "2026-11-30" });
  assert.deepEqual(lerAgendaUrl({ mes: "2026-12" }, hoje), { mes: "2026-12", dia: "2026-12-01" });
  assert.deepEqual(lerAgendaUrl({ mes: "2026-02", dia: "30" }, hoje), { mes: "2026-02", dia: "2026-02-01" });
  for (const mes of ["2026-13", "26-11", "<x>", "1999-01", "2026-11-01"]) assert.deepEqual(lerAgendaUrl({ mes }, hoje), { mes: "2026-11", dia: hoje }, mes);
  for (const dia of ["0", "-1", "032", "abc", "1.5"]) assert.equal(lerAgendaUrl({ mes: "2026-11", dia }, hoje).dia, hoje, dia);
  assert.deepEqual(lerAgendaUrl({ mes: ["2026-10", "2026-12"], dia: ["5"] }, hoje), { mes: "2026-10", dia: "2026-10-05" });
  assert.equal(hrefDia("2026-12-05"), "/manejo?mes=2026-12&dia=5");
});

test("rótulos de quando: Hoje, Amanhã, dia da semana e data", () => {
  const hoje = "2026-11-25"; // quarta
  assert.equal(rotuloQuando("2026-11-25", hoje), "Hoje");
  assert.equal(rotuloQuando("2026-11-26", hoje), "Amanhã (26/11)");
  assert.equal(rotuloQuando("2026-11-28", hoje), "Sábado (28/11)");
  assert.equal(rotuloQuando("2026-11-27", hoje), "Sexta (27/11)");
  assert.equal(rotuloQuando("2026-12-01", hoje), "Terça (01/12)");
  assert.equal(rotuloQuando("2026-12-02", hoje), "Qua (02/12)");
  assert.equal(rotuloQuando("2026-11-24", hoje), "Ontem (24/11)");
  assert.equal(rotuloQuando("2026-10-25", hoje), "25/10/2026");
  assert.equal(contagemAtividades(3), "3 atividades");
  assert.equal(contagemAtividades(1), "1 atividade");
  assert.equal(contagemAtividades(0), "Nenhuma atividade");
});

const tarefa = (t: Partial<Tarefa>): Tarefa => ({
  id: 1,
  titulo: "Pesagem do lote",
  tipo: "pesagem",
  tipoRotulo: "Pesagem",
  data: "2026-11-30",
  hora: "07:30",
  responsavelId: 3,
  responsavelNome: "Carlos",
  animalCodigo: null,
  loteId: 2,
  loteNome: "Engorda",
  localId: null,
  localNome: null,
  descricao: null,
  status: "pendente",
  atrasada: false,
  concluidaEm: null,
  concluidaPor: null,
  ...t,
});

const manejo = (m: Partial<Manejo>): Manejo => ({
  id: 10,
  data: "2026-11-25",
  tipo: "vacinacao",
  tipoRotulo: "Vacinação",
  produto: "Febre aftosa",
  dose: 2,
  unidadeDose: "ml",
  animalCodigo: null,
  loteId: 1,
  loteNome: "Recria",
  animaisNoLote: 20,
  alvo: "Lote Recria (20 animais)",
  responsavel: "João",
  veterinario: null,
  custoCentavos: 12000,
  proximaData: null,
  observacao: null,
  usuario: "demo",
  registradoEm: null,
  anulado: false,
  anuladoEm: null,
  anuladoMotivo: null,
  anuladoPor: null,
  alerta: null,
  ...m,
});

function fontes() {
  const atividades: ListaAtividades = {
    hoje: "2026-11-30",
    resumo: { pendentes: 2, atrasadas: 1, hoje: 1, concluidas: 1 },
    atividades: [
      tarefa({ id: 1, hora: "07:30" }),
      tarefa({ id: 2, titulo: "Fornecimento de ração", tipo: "alimentacao", hora: "06:00", status: "concluida", loteNome: "Confinamento" }),
      tarefa({ id: 3, titulo: "Cerca", tipo: "manutencao", data: "2026-11-28", hora: null, atrasada: true, loteNome: null, loteId: null, localNome: "Piquete 2" }),
      tarefa({ id: 4, titulo: "Limpeza do curral", tipo: "limpeza", data: "2026-12-02", hora: null, responsavelId: null, responsavelNome: null }),
    ],
  };
  const sanidade: ListaManejos = {
    resumo: { registros: 2, vacinacoes: 2, custoCentavos: 0, proximos: 1 },
    proximos: [],
    manejos: [manejo({ id: 10, proximaData: "2026-12-05" }), manejo({ id: 11, anulado: true, data: "2026-11-30" })],
  };
  const reproducao: ListaReproducao = {
    resumo: { eventos: 1, prenhezes: 1 },
    previstos: [{ femeaCodigo: "VAC-012", previsaoParto: "2026-12-18", eventoId: 7 }],
    eventos: [
      { id: 7, data: "2026-10-01", tipo: "diagnostico", tipoRotulo: "Diagnóstico de prenhez", femeaCodigo: "VAC-012", femeaNome: null, especie: "bovino", machoCodigo: null, resultado: "prenhe", resultadoRotulo: "Prenhe", previsaoParto: "2026-12-18", filhoteCodigo: null, responsavel: "Pedro", observacao: null, usuario: "demo", registradoEm: null },
    ],
  };
  return { atividades, sanidade, reproducao };
}

test("eventos: as 3 fontes juntas, ordenadas, sem manejo anulado e sem R$", () => {
  const ev = eventosDaAgenda(fontes(), "2026-11-30");
  assert.deepEqual(
    ev.map((e) => [e.data, e.titulo, e.status]),
    [
      ["2026-10-01", "Diagnóstico de prenhez - Prenhe", "concluida"],
      ["2026-11-25", "Vacinação - Febre aftosa", "concluida"],
      ["2026-11-28", "Cerca", "atrasada"],
      ["2026-11-30", "Fornecimento de ração", "concluida"],
      ["2026-11-30", "Pesagem do lote", "pendente"],
      ["2026-12-02", "Limpeza do curral", "pendente"],
      ["2026-12-05", "Próxima dose: Vacinação - Febre aftosa", "agendada"],
      ["2026-12-18", "Parto previsto", "agendada"],
    ],
  );
  const pesagem = ev.find((e) => e.chave === "atividade-1")!;
  assert.equal(pesagem.alvo, "Lote: Engorda");
  assert.equal(pesagem.responsavel, "Carlos");
  assert.equal(pesagem.icone, "pesagem");
  assert.equal(ev.find((e) => e.chave === "atividade-3")!.alvo, "Local: Piquete 2");
  assert.ok(!JSON.stringify(ev).includes("ustoCentavos"));
  // Fonte que não respondeu não derruba as outras.
  assert.equal(eventosDaAgenda({ atividades: null, sanidade: null, reproducao: fontes().reproducao }, "2026-11-30").length, 2);
});

test("próxima dose que passou: atrasada, ou concluída se o alerta foi resolvido", () => {
  const f = fontes();
  f.sanidade.manejos = [manejo({ proximaData: "2026-11-20" })];
  assert.equal(eventosDaAgenda(f, "2026-11-30").find((e) => e.chave.startsWith("sanidade-proxima"))!.status, "atrasada");
  f.sanidade.manejos = [manejo({ proximaData: "2026-11-20", alerta: { id: 1, status: "resolvido" } })];
  assert.equal(eventosDaAgenda(f, "2026-11-30").find((e) => e.chave.startsWith("sanidade-proxima"))!.status, "concluida");
});

test("dias com evento, eventos do dia e as próximas 4 a fazer", () => {
  const ev = eventosDaAgenda(fontes(), "2026-11-30");
  const dias = diasComEvento(ev);
  assert.ok(dias.has("2026-11-25") && dias.has("2026-12-18"));
  assert.ok(!dias.has("2026-11-26"));
  assert.deepEqual(eventosDoDia(ev, "2026-11-30").map((e) => e.hora), ["06:00", "07:30"]);
  assert.deepEqual(proximasAtividades(ev, "2026-11-30").map((e) => e.data), ["2026-12-02", "2026-12-05", "2026-12-18"]);
  assert.equal(proximasAtividades(ev, "2026-11-01", 2).length, 2);
});

test("ações do ⋯: só as que existem; o Campo não abre a Equipe", () => {
  const ev = eventosDaAgenda(fontes(), "2026-11-30");
  const por = (chave: string) => ev.find((e) => e.chave === chave)!;
  const admin = acoesDoEvento(por("atividade-1"), "administrador");
  assert.deepEqual(admin.map((a) => a.chave), ["ver", "concluir", "responsavel"]);
  assert.deepEqual(admin[1], { chave: "concluir", tipo: "patch", rotulo: "Marcar como concluída", url: "/api/atividades/1", corpo: { status: "concluida" } });
  assert.deepEqual(acoesDoEvento(por("atividade-1"), "campo").map((a) => a.chave), ["ver", "concluir"]);
  assert.deepEqual(acoesDoEvento(por("atividade-2"), "campo").map((a) => a.chave), ["ver", "reabrir"]);
  const dose = acoesDoEvento(por("sanidade-proxima-10"), "campo");
  assert.deepEqual(dose.map((a) => [a.chave, a.tipo === "link" ? a.href : a.url]), [["ver", "/manejo/sanidade/10"], ["registrar", "/manejo/sanidade/novo?lote=1"]]);
  assert.deepEqual(acoesDoEvento(por("sanidade-10"), "campo").map((a) => a.chave), ["ver"]);
  const parto = acoesDoEvento(por("reproducao-parto-7"), "campo");
  assert.deepEqual(parto.map((a) => a.chave), ["ver", "animal", "registrar"]);
  for (const e of ev) for (const a of acoesDoEvento(e, "campo")) if (a.tipo === "link") assert.ok(!a.href.startsWith("/equipe") && !a.href.startsWith("/financeiro"), a.href);
});
