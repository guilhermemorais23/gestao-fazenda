import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abasEquipe,
  atividadesPendentes,
  filtrarEquipe,
  hrefEquipe,
  lerFiltrosEquipe,
  pontoDoDia,
  resumoEquipe,
  textoPendencias,
  textoPontoHoje,
} from "../lib/listaEquipe.ts";
import type { FuncionarioDaLista } from "../lib/tipos.ts";

function func(p: Partial<FuncionarioDaLista>): FuncionarioDaLista {
  return {
    id: 1, nome: "João Silva", funcao: "Vaqueiro", telefone: null, email: null, perfil: "campo", perfilRotulo: "Campo/Operador",
    status: "ativo", admissao: null, observacoes: null, atividadesPendentes: 0, minutosSemana: 0, diasSemana: 0, pontoHoje: null, ...p,
  };
}

const LISTA = [
  func({ id: 1, minutosSemana: 600, pontoHoje: { entrada: "07:00", saida: null } }),
  func({ id: 2, nome: "Márcia Lopes", funcao: "Gerente", minutosSemana: 480, pontoHoje: { entrada: "08:00", saida: "17:00" } }),
  func({ id: 3, nome: "Pedro Antigo", funcao: "Tratorista", status: "inativo", minutosSemana: 0 }),
];

test("lerFiltrosEquipe: lista fechada de status (padrão Ativos); busca aparada e limitada", () => {
  assert.deepEqual(lerFiltrosEquipe({}), { status: "ativo", q: "" });
  assert.deepEqual(lerFiltrosEquipe({ status: "inativo", q: "  joão " }), { status: "inativo", q: "joão" });
  assert.equal(lerFiltrosEquipe({ status: "<script>" }).status, "ativo");
  assert.equal(lerFiltrosEquipe({ status: ["todos", "x"] }).status, "todos");
  assert.equal(lerFiltrosEquipe({ q: "a".repeat(200) }).q.length, 60);
});

test("hrefEquipe: Ativos sem parâmetro; busca codificada", () => {
  assert.equal(hrefEquipe({ status: "ativo", q: "" }), "/equipe");
  assert.equal(hrefEquipe({ status: "todos", q: "São & Cia" }), "/equipe?status=todos&q=S%C3%A3o+%26+Cia");
});

test("filtrarEquipe e abas: busca sem acento em nome e função; abas contam com a busca", () => {
  assert.deepEqual(filtrarEquipe(LISTA, { status: "ativo", q: "" }).map((f) => f.id), [1, 2]);
  assert.deepEqual(filtrarEquipe(LISTA, { status: "inativo", q: "" }).map((f) => f.id), [3]);
  assert.deepEqual(filtrarEquipe(LISTA, { status: "todos", q: "MARCIA" }).map((f) => f.id), [2]);
  assert.deepEqual(filtrarEquipe(LISTA, { status: "todos", q: "trator" }).map((f) => f.id), [3]);
  assert.deepEqual(
    abasEquipe(LISTA, { status: "ativo", q: "" }).map((a) => [a.valor, a.n]),
    [["ativo", 2], ["inativo", 1], ["todos", 3]],
  );
  assert.deepEqual(
    abasEquipe(LISTA, { status: "ativo", q: "pedro" }).map((a) => a.n),
    [0, 1, 1],
  );
});

test("resumoEquipe: ativos, no trabalho (entrada sem saída) e soma das horas", () => {
  assert.deepEqual(resumoEquipe(LISTA), { ativos: 2, noTrabalho: 1, minutosSemana: 1080 });
  assert.deepEqual(resumoEquipe([]), { ativos: 0, noTrabalho: 0, minutosSemana: 0 });
});

test("textos do ponto de hoje e das pendências", () => {
  assert.equal(textoPontoHoje(null), "Sem ponto");
  assert.equal(textoPontoHoje({ entrada: "07:00", saida: null }), "Entrou 07:00");
  assert.equal(textoPontoHoje({ entrada: "07:00", saida: "16:00" }), "07:00–16:00");
  assert.equal(textoPendencias(0), "Nenhuma");
  assert.equal(textoPendencias(1), "1 pendente");
  assert.equal(textoPendencias(4), "4 pendentes");
});

test("ficha: ponto do dia e atividades pendentes", () => {
  const regs = [{ data: "2026-12-01", entrada: "07:00" }, { data: "2026-12-03", entrada: "06:30" }];
  assert.equal(pontoDoDia(regs, "2026-12-03")?.entrada, "06:30");
  assert.equal(pontoDoDia(regs, "2026-12-02"), null);
  assert.equal(atividadesPendentes([{ status: "pendente" }, { status: "concluida" }, { status: "pendente" }]), 2);
  assert.equal(atividadesPendentes([]), 0);
});
