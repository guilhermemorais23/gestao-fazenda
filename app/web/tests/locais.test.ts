import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abasLocais,
  areaTexto,
  avisoLocalSalvo,
  corpoDoLocal,
  hrefLocais,
  inteiroBR,
  lerTipoLocal,
  ocupacao,
  ocupacaoLonga,
  resumoLocais,
  rotuloTipoLocal,
  valorAuditoriaLocal,
  valoresIniciaisLocal,
} from "../lib/locais.ts";
import type { LocalParaForm } from "../lib/locais.ts";
import type { LocalDaLista } from "../lib/tipos.ts";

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

const TIPOS = [
  { valor: "pasto", rotulo: "Pasto" },
  { valor: "curral", rotulo: "Curral" },
  { valor: "deposito", rotulo: "Galpão/depósito" },
];

function local(p: Partial<LocalDaLista>): LocalDaLista {
  return {
    id: 1, nome: "Pasto 1", tipo: "pasto", tipoRotulo: "Pasto", recebeAnimal: true, capacidade: 30, areaHa: 12.5, status: "ativo",
    observacoes: null, animais: 20, lotes: [], acimaDaCapacidade: false, ...p,
  };
}

const LOCAIS = [
  local({ id: 1 }),
  local({ id: 2, nome: "Pasto 2", areaHa: 8, capacidade: 10, animais: 12, acimaDaCapacidade: true }),
  local({ id: 3, nome: "Curral", tipo: "curral", areaHa: null, capacidade: null, animais: 0 }),
  local({ id: 4, nome: "Galpão", tipo: "deposito", recebeAnimal: false, capacidade: null, areaHa: 0.3, animais: 0 }),
  local({ id: 5, nome: "Pasto velho", status: "inativo", areaHa: 50, capacidade: 100, animais: 0 }),
];

test("lerTipoLocal e hrefLocais: lista fechada de tipos", () => {
  const tipos = TIPOS.map((t) => t.valor);
  assert.equal(lerTipoLocal("curral", tipos), "curral");
  assert.equal(lerTipoLocal(["pasto", "x"], tipos), "pasto");
  assert.equal(lerTipoLocal("<b>", tipos), null);
  assert.equal(lerTipoLocal(undefined, tipos), null);
  assert.equal(hrefLocais(null), "/locais");
  assert.equal(hrefLocais("pasto"), "/locais?tipo=pasto");
});

test("abasLocais: Todos + tipos com local, na ordem da API", () => {
  assert.deepEqual(
    abasLocais(LOCAIS, TIPOS, null).map((a) => [a.valor, a.n]),
    [["", 5], ["pasto", 3], ["curral", 1], ["deposito", 1]],
  );
  assert.deepEqual(
    abasLocais([local({})], TIPOS, "curral").map((a) => [a.valor, a.n]),
    [["", 1], ["pasto", 1], ["curral", 0]],
    "o tipo escolhido fica mesmo sem local",
  );
});

test("resumoLocais: só os ativos; capacidade só de quem recebe animal e tem capacidade", () => {
  assert.deepEqual(resumoLocais(LOCAIS), { ativos: 4, areaHa: 20.8, semArea: 1, animais: 32, capacidade: 40, acima: 1 });
  assert.equal(resumoLocais([local({ capacidade: null })]).capacidade, null);
  assert.equal(areaTexto(20.8), "20,8 ha");
  assert.equal(areaTexto(null), "—");
});
