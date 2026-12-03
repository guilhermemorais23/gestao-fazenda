import { test } from "node:test";
import assert from "node:assert/strict";
import { abasAlertas, alertaAtrasado, hrefAlertas, opcoesTipoAlerta, visualDoAlerta } from "../lib/listaAlertas.ts";

test("hrefAlertas deixa 'abertos' fora da URL", () => {
  assert.equal(hrefAlertas({ status: "abertos", tipo: null }), "/alertas");
  assert.equal(hrefAlertas({ status: "novo", tipo: "vacina" }), "/alertas?status=novo&tipo=vacina");
  assert.equal(hrefAlertas({ status: "abertos", tipo: "parto" }), "/alertas?tipo=parto");
});

test("abasAlertas soma abertos e todos", () => {
  assert.deepEqual(abasAlertas({ novo: 3, visto: 2, resolvido: 5 }).map((a) => [a.valor, a.n]), [["abertos", 5], ["novo", 3], ["visto", 2], ["resolvido", 5], ["todos", 10]]);
  assert.deepEqual(abasAlertas({}).map((a) => a.n), [0, 0, 0, 0, 0]);
});

test("visualDoAlerta por tipo, com 'Outro' para tipo desconhecido", () => {
  assert.deepEqual(visualDoAlerta("estoque_minimo"), { icone: "alerta", tom: "laranja", assunto: "Estoque" });
  assert.deepEqual(visualDoAlerta("vacina"), { icone: "seringa", tom: "verde", assunto: "Manejo" });
  assert.deepEqual(visualDoAlerta("despesa_limite"), { icone: "dinheiro", tom: "vermelho", assunto: "Financeiro" });
  assert.deepEqual(visualDoAlerta("xyz"), { icone: "alerta", tom: "amarelo", assunto: "Outro" });
});

test("alertaAtrasado só para aberto com prazo vencido", () => {
  assert.equal(alertaAtrasado({ status: "novo", diasParaPrazo: -1 }), true);
  assert.equal(alertaAtrasado({ status: "visto", diasParaPrazo: 0 }), false);
  assert.equal(alertaAtrasado({ status: "resolvido", diasParaPrazo: -5 }), false);
  assert.equal(alertaAtrasado({ status: "novo", diasParaPrazo: null }), false);
});

test("opcoesTipoAlerta mantém o status no endereço", () => {
  const o = opcoesTipoAlerta([{ valor: "vacina", rotulo: "Vacina" }], { status: "visto", tipo: "parto" });
  assert.deepEqual(o, [
    { valor: "", rotulo: "Todos os tipos", href: "/alertas?status=visto" },
    { valor: "vacina", rotulo: "Vacina", href: "/alertas?status=visto&tipo=vacina" },
  ]);
});
