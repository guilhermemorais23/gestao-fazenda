// Equipe, atividades, ponto, alertas e relatórios (Parte 8).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get, enviar, contar } from "./apoio.mjs";
import { celulaCsv, paraCsv } from "../src/relatorios.mjs";
import { minutosTrabalhados } from "../src/regras-manejo.mjs";

after(fecharTodos);

test("equipe: 5 funcionários (1 inativo), horas da semana e ponto de hoje do capataz", async () => {
  const s = await subir();
  const e = (await get(s, "/api/equipe")).corpo;
  assert.equal(e.funcionarios.length, 5);
  assert.equal(e.funcionarios.filter((f) => f.status === "inativo").length, 1);
  const joao = e.funcionarios.find((f) => f.id === 2);
  assert.equal(joao.pontoHoje.saida, null);
  assert.ok(joao.minutosSemana > 0);
  const d = (await get(s, "/api/equipe/2")).corpo;
  assert.equal(d.usuario.login, "campo");
  assert.ok(d.atividades.length >= 2);
  assert.equal((await get(s, "/api/equipe/99")).status, 404);
});

test("funcionário: cadastra, edita com auditoria, inativa e nunca apaga", async () => {
  const s = await subir();
  const r = await enviar(s, "POST", "/api/equipe", { nome: "Carlos (fictício)", funcao: "Vaqueiro", telefone: "(67) 90000-0399", perfil: "nenhum" });
  assert.equal(r.status, 201);
  const ruim = await enviar(s, "POST", "/api/equipe", { nome: "", funcao: "", email: "x", perfil: "chefe", status: "inativo" });
  assert.deepEqual(Object.keys(ruim.corpo.campos).sort(), ["email", "funcao", "nome", "perfil", "status"]);
  assert.equal((await enviar(s, "PUT", `/api/equipe/${r.corpo.id}`, { status: "inativo" })).status, 200);
  const d = (await get(s, `/api/equipe/${r.corpo.id}`)).corpo;
  assert.equal(d.funcionario.status, "inativo");
  assert.deepEqual(d.auditoria.map((a) => a.acao), ["editado", "criado"]);
  assert.equal((await enviar(s, "DELETE", `/api/equipe/${r.corpo.id}`)).status, 405);
});

test("ponto: entrada, depois saída no mesmo dia (atualiza), horas calculadas; saída antes da entrada recusa", async () => {
  const s = await subir();
  const a = await enviar(s, "POST", "/api/equipe/ponto", { funcionarioId: 3, data: "2026-12-02", entrada: "07:10" });
  assert.equal(a.status, 200, JSON.stringify(a.corpo));
  assert.equal(a.corpo.minutos, null);
  const b = await enviar(s, "POST", "/api/equipe/ponto", { funcionarioId: 3, data: "2026-12-02", saida: "16:40" });
  assert.equal(b.corpo.id, a.corpo.id);
  assert.equal(b.corpo.minutos, 570);
  const ruim = await enviar(s, "POST", "/api/equipe/ponto", { funcionarioId: 4, data: "2026-12-02", entrada: "10:00", saida: "09:00" });
  assert.ok(ruim.corpo.campos.saida);
  const inativo = await enviar(s, "POST", "/api/equipe/ponto", { funcionarioId: 5, data: "2026-12-02", entrada: "07:00" });
  assert.ok(inativo.corpo.campos.funcionarioId);
  assert.equal(minutosTrabalhados("07:00", "11:30"), 270);
  // Turno da noite: saída no dia seguinte, até 16 horas.
  const noite = await enviar(s, "POST", "/api/equipe/ponto", { funcionarioId: 4, data: "2026-12-01", entrada: "22:00", saida: "06:00" });
  assert.equal(noite.status, 200, JSON.stringify(noite.corpo));
  assert.equal(noite.corpo.minutos, 480);
  assert.equal(minutosTrabalhados("22:00", "06:00"), 480);
  assert.ok((await enviar(s, "POST", "/api/equipe/ponto", { funcionarioId: 3, data: "2026-12-01", entrada: "05:00", saida: "22:00" })).corpo.campos.saida, "17 h recusado");
});

test("atividades: cria, conclui com auditoria; a atrasada vira alerta e se resolve ao concluir", async () => {
  const s = await subir();
  const l = (await get(s, "/api/atividades")).corpo;
  assert.equal(l.resumo.atrasadas, 1);
  const r = await enviar(s, "POST", "/api/atividades", { titulo: "Conferir cocho", tipo: "alimentacao", data: "2026-12-03", responsavelId: 3, loteId: 2 });
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  const ruim = await enviar(s, "POST", "/api/atividades", { titulo: "", tipo: "x", data: "2026-12-03", responsavelId: 5, hora: "25:00" });
  assert.deepEqual(Object.keys(ruim.corpo.campos).sort(), ["hora", "responsavelId", "tipo", "titulo"]);
  const al = (await get(s, "/api/alertas")).corpo;
  const atrasada = al.alertas.find((a) => a.tipo === "atividade");
  assert.ok(atrasada, "alerta da atividade atrasada");
  assert.equal((await enviar(s, "PATCH", "/api/atividades/3", { status: "concluida" })).status, 200);
  assert.equal((await enviar(s, "PATCH", "/api/atividades/3", { status: "concluida" })).status, 400);
  assert.equal(s.db.prepare("SELECT status FROM alertas WHERE id = ?").get(atrasada.id).status, "resolvido");
  assert.equal((await get(s, "/api/atividades/3")).corpo.auditoria[0].mudancas[0].depois, "concluida");
});

test("alertas: sincroniza sem duplicar; novo → visto → resolvido com auditoria; estoque mínimo não se resolve à mão", async () => {
  const s = await subir();
  const a = (await get(s, "/api/alertas")).corpo;
  const n = contar(s.db, "SELECT COUNT(*) n FROM alertas");
  await get(s, "/api/alertas");
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM alertas"), n, "abrir de novo não duplica");
  assert.ok(a.contagem.novo >= 5);
  const vacina = a.alertas.find((x) => x.tipo === "vacina");
  assert.equal(vacina.link.href, "/manejo/sanidade/1");
  assert.equal((await enviar(s, "PATCH", `/api/alertas/${vacina.id}`, { status: "visto" })).status, 200);
  assert.equal((await enviar(s, "PATCH", `/api/alertas/${vacina.id}`, { status: "resolvido" })).corpo.status, "resolvido");
  assert.equal(contar(s.db, "SELECT COUNT(*) n FROM auditoria WHERE entidade = 'alerta'"), 2);
  const estoque = a.alertas.find((x) => x.tipo === "estoque_minimo");
  assert.equal((await enviar(s, "PATCH", `/api/alertas/${estoque.id}`, { status: "resolvido" })).status, 400);
  assert.equal((await get(s, "/api/alertas?status=resolvido")).corpo.alertas.length >= 1, true);
  assert.equal((await get(s, "/api/alertas?status=x")).status, 400);
});

test("relatórios: 8 na lista, tela e CSV com ; vírgula decimal e BOM; período inválido 400", async () => {
  const s = await subir();
  assert.equal((await get(s, "/api/relatorios")).corpo.relatorios.length, 8);
  const inv = (await get(s, "/api/relatorios/inventario")).corpo;
  assert.equal(inv.linhas.length, contar(s.db, "SELECT COUNT(*) n FROM animais"));
  const fin = (await get(s, "/api/relatorios/financeiro?periodo=todos")).corpo;
  assert.equal(fin.linhas.length, contar(s.db, "SELECT COUNT(*) n FROM lancamentos"));
  const csv = await get(s, "/api/relatorios/financeiro.csv?periodo=30");
  assert.match(csv.headers.get("content-type"), /text\/csv/);
  assert.match(csv.headers.get("content-disposition"), /attachment; filename="financeiro-2026-12-02.csv"/);
  assert.ok(csv.corpo.replace(/^\uFEFF/, "").startsWith("Competência;Tipo;"), "cabeçalho (o fetch tira o BOM)");
  assert.match(csv.corpo, /;\d+,\d{2};/);
  for (const k of ["pesagens", "movimentacoes", "estoque", "consumo", "manejos", "custos"]) assert.equal((await get(s, `/api/relatorios/${k}?periodo=365`)).status, 200, k);
  assert.equal((await get(s, "/api/relatorios/x")).status, 404);
  assert.equal((await get(s, "/api/relatorios/pesagens?periodo=7")).status, 400);
});

test("CSV: sem injeção de fórmula e com aspas escapadas", () => {
  assert.equal(celulaCsv("=HYPERLINK(\"x\")", "texto"), "\"'=HYPERLINK(\"\"x\"\")\"");
  assert.equal(celulaCsv("+55 67", "texto"), "'+55 67");
  assert.equal(celulaCsv("@SUM", "texto"), "'@SUM");
  assert.equal(celulaCsv("-10", "texto"), "'-10");
  assert.equal(celulaCsv(-1050, "moeda"), "-10,50");
  assert.equal(celulaCsv("a;b", "texto"), '"a;b"');
  assert.equal(celulaCsv("2026-12-02", "data"), "02/12/2026");
  assert.equal(celulaCsv(null, "texto"), "");
  const csv = paraCsv({ colunas: [{ chave: "a", rotulo: "A", tipo: "texto" }], linhas: [{ a: "=1+1" }] });
  assert.equal(csv, "﻿A\r\n'=1+1\r\n");
});
