import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avisoLocalSalvo,
  corpoDoLocal,
  inteiroBR,
  ocupacao,
  ocupacaoLonga,
  rotuloTipoLocal,
  valorAuditoriaLocal,
  valoresIniciaisLocal,
} from "../lib/locais.ts";
import type { LocalParaForm } from "../lib/locais.ts";

const CURRAL: LocalParaForm = { id: 3, nome: "Curral de manejo", tipo: "curral", capacidade: 30, areaHa: 0.5, status: "ativo", observacoes: null };

test("ocupação: animais/capacidade, ou só os animais sem capacidade", () => {
  assert.equal(ocupacao(32, 30), "32/30");
  assert.equal(ocupacao(0, 30), "0/30");
  assert.equal(ocupacao(14, null), "14");
  assert.equal(ocupacao(1200, 1500), "1.200/1.500");
});

test("ocupação por extenso, para o leitor de tela", () => {
  assert.equal(ocupacaoLonga(32, 30), "32 animais, capacidade 30");
  assert.equal(ocupacaoLonga(1, null), "1 animal, sem capacidade definida");
  assert.equal(ocupacaoLonga(0, 5), "Nenhum animal, capacidade 5");
});

test("inteiroBR: número inteiro de animais", () => {
  assert.equal(inteiroBR(""), null);
  assert.equal(inteiroBR(" 30 "), 30);
  assert.equal(inteiroBR("1.500"), 1500);
  assert.equal(inteiroBR("12,5"), "12,5", "não inteiro vai como texto para a API recusar");
  assert.equal(inteiroBR("abc"), "abc");
});

test("valores iniciais: novo vazio e ativo; edição com o local", () => {
  assert.deepEqual(valoresIniciaisLocal(null), { nome: "", tipo: "", capacidade: "", areaHa: "", status: "ativo", observacoes: "" });
  assert.deepEqual(valoresIniciaisLocal(CURRAL), { nome: "Curral de manejo", tipo: "curral", capacidade: "30", areaHa: "0,5", status: "ativo", observacoes: "" });
});

test("corpo do POST: sem status (nasce ativo), números convertidos", () => {
  const v = { nome: " Piquete 4 ", tipo: "piquete", capacidade: "20", areaHa: "2,75", status: "ativo", observacoes: "" };
  assert.deepEqual(corpoDoLocal(v, "criar"), { nome: "Piquete 4", tipo: "piquete", capacidade: 20, areaHa: 2.75, observacoes: null });
});

test("corpo do PUT: manda o status; vazio vira null", () => {
  const v = { ...valoresIniciaisLocal(CURRAL), capacidade: "", areaHa: "", status: "inativo" };
  assert.deepEqual(corpoDoLocal(v, "editar"), { nome: "Curral de manejo", tipo: "curral", capacidade: null, areaHa: null, observacoes: null, status: "inativo" });
});

test("aviso depois de salvar o local", () => {
  assert.equal(avisoLocalSalvo("criado"), "Local cadastrado.");
  assert.equal(avisoLocalSalvo("editado"), "Alterações salvas.");
  assert.equal(avisoLocalSalvo("x"), null);
});

test("rótulo do tipo, com chave estranha", () => {
  assert.equal(rotuloTipoLocal("deposito"), "Galpão/depósito");
  assert.equal(rotuloTipoLocal("__proto__"), "__proto__");
});

test("valor da auditoria do local em texto legível", () => {
  assert.equal(valorAuditoriaLocal("tipo", "deposito"), "Galpão/depósito");
  assert.equal(valorAuditoriaLocal("status", "inativo"), "Inativo");
  assert.equal(valorAuditoriaLocal("areaHa", 2.75), "2,75 ha");
  assert.equal(valorAuditoriaLocal("capacidade", 1500), "1.500 animais");
  assert.equal(valorAuditoriaLocal("capacidade", null), "—");
  assert.equal(valorAuditoriaLocal("nome", "Pasto 2"), "Pasto 2");
});
