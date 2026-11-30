import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avisoLoteSalvo,
  avisoMudancaLocal,
  corpoDaEdicaoLote,
  corpoDoLoteNovo,
  idValido,
  lerMovidos,
  mudaLocal,
  pesoMedioTexto,
  rotuloObjetivo,
  rotuloStatusLote,
  valorAuditoriaLote,
  valoresIniciaisLote,
} from "../lib/lotes.ts";
import type { LoteParaForm } from "../lib/lotes.ts";

const RECRIA: LoteParaForm = {
  id: 2,
  nome: "Recria",
  especie: "bovino",
  objetivo: "recria",
  dataFormacao: "2026-03-01",
  localId: 1,
  responsavel: "Seu Zé",
  observacoes: null,
  status: "ativo",
};

test("idValido aceita só número inteiro positivo, como a API", () => {
  assert.equal(idValido("3"), 3);
  assert.equal(idValido("123456789"), 123456789);
  for (const x of ["0", "03", "-1", "1.5", "abc", "", "1234567890", " 3"]) assert.equal(idValido(x), null, x);
});

test("cadastro novo: data de formação de hoje e status ativo", () => {
  const v = valoresIniciaisLote(null, "2026-11-29");
  assert.deepEqual(v, {
    nome: "",
    especie: "",
    objetivo: "",
    dataFormacao: "2026-11-29",
    localId: "",
    dataMudancaLocal: "",
    responsavel: "",
    status: "ativo",
    observacoes: "",
  });
});

test("edição: preenche com o lote e a data da mudança de local começa em hoje", () => {
  const v = valoresIniciaisLote(RECRIA, "2026-11-29");
  assert.equal(v.nome, "Recria");
  assert.equal(v.localId, "1");
  assert.equal(v.responsavel, "Seu Zé");
  assert.equal(v.observacoes, "");
  assert.equal(v.dataMudancaLocal, "2026-11-29");
});

test("corpo do POST: textos aparados, vazio vira null, local vira número; sem status", () => {
  const v = { ...valoresIniciaisLote(null, "2026-11-29"), nome: "  Engorda 2 ", especie: "bovino", objetivo: "engorda", localId: "4", responsavel: " " };
  assert.deepEqual(corpoDoLoteNovo(v), {
    nome: "Engorda 2",
    especie: "bovino",
    objetivo: "engorda",
    dataFormacao: "2026-11-29",
    localId: 4,
    responsavel: null,
    observacoes: null,
  });
});

test("corpo do POST: nada escolhido vai como null para a API recusar", () => {
  const c = corpoDoLoteNovo(valoresIniciaisLote(null, "2026-11-29"));
  assert.equal(c.nome, null);
  assert.equal(c.especie, null);
  assert.equal(c.objetivo, null);
  assert.equal(c.localId, null);
});

test("corpo do PUT: nunca manda a espécie; sem mudar o local, não manda a data da mudança", () => {
  const v = { ...valoresIniciaisLote(RECRIA, "2026-11-29"), nome: "Recria 2026" };
  const c = corpoDaEdicaoLote(v, RECRIA);
  assert.ok(!("especie" in c));
  assert.ok(!("dataMudancaLocal" in c));
  assert.deepEqual(c, {
    nome: "Recria 2026",
    objetivo: "recria",
    dataFormacao: "2026-03-01",
    localId: 1,
    responsavel: "Seu Zé",
    observacoes: null,
    status: "ativo",
  });
});

test("corpo do PUT: mudando o local, vai a data da mudança (vazia = a API usa hoje)", () => {
  const v = { ...valoresIniciaisLote(RECRIA, "2026-11-29"), localId: "3", dataMudancaLocal: "2026-11-20" };
  assert.equal(mudaLocal(v, RECRIA), true);
  assert.equal(corpoDaEdicaoLote(v, RECRIA).dataMudancaLocal, "2026-11-20");
  assert.equal(corpoDaEdicaoLote({ ...v, dataMudancaLocal: "" }, RECRIA).dataMudancaLocal, null);
  assert.equal(mudaLocal({ ...v, localId: "1" }, RECRIA), false);
});

test("aviso da mudança de local: diz quantos animais vão junto", () => {
  assert.equal(avisoMudancaLocal(0), null);
  assert.equal(avisoMudancaLocal(1), "O animal do lote será movido junto.");
  assert.equal(avisoMudancaLocal(12), "Os 12 animais do lote serão movidos junto.");
});

test("lerMovidos: só inteiro positivo da URL", () => {
  assert.equal(lerMovidos("12"), 12);
  assert.equal(lerMovidos("0"), null);
  assert.equal(lerMovidos("x"), null);
  assert.equal(lerMovidos(["3"]), null);
  assert.equal(lerMovidos(undefined), null);
});

test("aviso depois de salvar o lote", () => {
  assert.equal(avisoLoteSalvo("criado", null), "Lote cadastrado.");
  assert.equal(avisoLoteSalvo("editado", null), "Alterações salvas.");
  assert.equal(avisoLoteSalvo("editado", 1), "Alterações salvas. 1 animal mudou de local junto com o lote.");
  assert.equal(avisoLoteSalvo("editado", 12), "Alterações salvas. 12 animais mudaram de local junto com o lote.");
  assert.equal(avisoLoteSalvo("transferido", 3), "3 animais transferidos.");
  assert.equal(avisoLoteSalvo("transferido", 1), "1 animal transferido.");
  assert.equal(avisoLoteSalvo("outra", null), null);
  assert.equal(avisoLoteSalvo(undefined, null), null);
});

test("peso médio: com quantos animais pesados", () => {
  assert.equal(pesoMedioTexto(null, 0), "Sem pesagem");
  assert.match(pesoMedioTexto(412.5, 10), /^412,5 kg$/);
});

test("rótulos de objetivo e status; chave estranha não vira função", () => {
  assert.equal(rotuloObjetivo("reproducao"), "Reprodução");
  assert.equal(rotuloObjetivo("constructor"), "constructor");
  assert.equal(rotuloStatusLote("encerrado"), "Encerrado");
  assert.equal(rotuloStatusLote("toString"), "toString");
});

test("valor da auditoria do lote em texto legível", () => {
  const locais = { 1: "Pasto 1", 3: "Confinamento" };
  assert.equal(valorAuditoriaLote("localId", 3, locais), "Confinamento");
  assert.equal(valorAuditoriaLote("localId", 9, locais), "Local 9");
  assert.equal(valorAuditoriaLote("objetivo", "reproducao", locais), "Reprodução");
  assert.equal(valorAuditoriaLote("status", "encerrado", locais), "Encerrado");
  assert.equal(valorAuditoriaLote("especie", "ovino", locais), "Ovino");
  assert.equal(valorAuditoriaLote("dataFormacao", "2026-03-01", locais), "01/03/2026");
  assert.equal(valorAuditoriaLote("nome", "Recria", locais), "Recria");
  assert.equal(valorAuditoriaLote("responsavel", null, locais), "—");
});
