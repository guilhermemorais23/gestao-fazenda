import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_LINHAS,
  VALOR_MAX_CENTAVOS,
  avisoEntradaSalva,
  camposDaApi,
  categoriasDoSexo,
  centavosBR,
  corpoDaEntrada,
  hrefEntrada,
  novaLinha,
  previaRateio,
  ratear,
  textoAnimaisCriados,
  textoPrevia,
} from "../lib/entradas.ts";
import type { LinhaEntrada, ValoresEntrada } from "../lib/entradas.ts";

const BASE: ValoresEntrada = {
  tipo: "compra",
  data: "2026-11-29",
  especie: "bovino",
  raca: " Nelore ",
  loteId: "2",
  localId: "",
  fornecedor: "Fazenda Boa Vista",
  responsavel: "",
  documento: "NF 123",
  observacoes: "",
  modoValor: "total",
  valor: "3.200,00",
};

const linha = (x: Partial<LinhaEntrada> = {}): LinhaEntrada => ({ ...novaLinha(1), sexo: "M", categoria: "garrote", ...x });

test("centavosBR: formatos pt-BR, com e sem milhar, e ponto decimal", () => {
  assert.deepEqual(centavosBR("1.234,56"), { centavos: 123456 });
  assert.deepEqual(centavosBR("3200"), { centavos: 320000 });
  assert.deepEqual(centavosBR("3.200"), { centavos: 320000 });
  assert.deepEqual(centavosBR("3200,5"), { centavos: 320050 });
  assert.deepEqual(centavosBR("R$ 1.000.000,01"), { centavos: 100000001 });
  assert.deepEqual(centavosBR("1234.56"), { centavos: 123456 });
  assert.deepEqual(centavosBR("0,01"), { centavos: 1 });
  assert.equal(centavosBR(""), null);
  assert.equal(centavosBR("   "), null);
});

test("centavosBR: recusa texto, zero, mais de 2 casas e valor acima do limite", () => {
  assert.ok("erro" in (centavosBR("abc") ?? {}));
  assert.ok("erro" in (centavosBR("-10") ?? {}));
  assert.ok("erro" in (centavosBR("0,00") ?? {}));
  assert.ok("erro" in (centavosBR("10,123") ?? {}));
  assert.ok("erro" in (centavosBR("1,2,3") ?? {}));
  assert.ok("erro" in (centavosBR("1.000.000.001") ?? {}));
  assert.ok("erro" in (centavosBR("9".repeat(40)) ?? {}));
  assert.deepEqual(centavosBR("1.000.000.000"), { centavos: VALOR_MAX_CENTAVOS });
});

test("ratear: igual à API, soma exata e o centavo a mais nos primeiros", () => {
  assert.deepEqual(ratear(1000001, 3), [333334, 333334, 333333]);
  assert.deepEqual(ratear(320000, 10), Array(10).fill(32000));
  for (const [t, n] of [[1, 1], [7, 3], [99999, 7], [100_000_000_000, 200]] as const) {
    const partes = ratear(t, n);
    assert.equal(partes.length, n);
    assert.equal(partes.reduce((a, b) => a + b, 0), t);
    assert.ok(Math.max(...partes) - Math.min(...partes) <= 1);
  }
  assert.throws(() => ratear(10, 0));
  assert.throws(() => ratear(1.5, 2));
});

test("previaRateio: total ou por cabeça, com os grupos de valor", () => {
  assert.deepEqual(previaRateio("total", 1000001, 3), {
    totalCentavos: 1000001,
    quantidade: 3,
    grupos: [
      { valorCentavos: 333334, animais: 2 },
      { valorCentavos: 333333, animais: 1 },
    ],
  });
  assert.deepEqual(previaRateio("cabeca", 32000, 10), { totalCentavos: 320000, quantidade: 10, grupos: [{ valorCentavos: 32000, animais: 10 }] });
  assert.equal(previaRateio("total", 100, 0), null);
  assert.deepEqual(previaRateio("total", 2, 3), { erro: "O valor total precisa ter pelo menos 1 centavo por animal." });
  assert.ok("erro" in (previaRateio("cabeca", VALOR_MAX_CENTAVOS, 2) ?? {}));
});

test("textoPrevia: um animal, valores iguais e com centavo de sobra", () => {
  assert.equal(textoPrevia({ totalCentavos: 320000, quantidade: 1, grupos: [{ valorCentavos: 320000, animais: 1 }] }), "1 animal: R$ 3.200,00.");
  assert.equal(
    textoPrevia({ totalCentavos: 320000, quantidade: 10, grupos: [{ valorCentavos: 32000, animais: 10 }] }),
    "10 animais × R$ 320,00 = R$ 3.200,00.",
  );
  assert.equal(
    textoPrevia(previaRateio("total", 1000001, 3) as never),
    "Total R$ 10.000,01 para 3 animais: 2 com R$ 3.333,34 e 1 com R$ 3.333,33 (o centavo que sobra vai para os primeiros).",
  );
});

test("corpoDaEntrada: compra com valor total, ids em número e linhas sem a chave", () => {
  const { corpo, erros } = corpoDaEntrada(BASE, [linha({ brinco: " ab-1 ", peso: "312,5", nascimento: "2025-01-10" }), linha({ chave: 2 })]);
  assert.deepEqual({ ...erros }, {});
  assert.deepEqual(corpo, {
    tipo: "compra",
    data: "2026-11-29",
    especie: "bovino",
    raca: "Nelore",
    loteId: 2,
    localId: null,
    fornecedor: "Fazenda Boa Vista",
    responsavel: null,
    documento: "NF 123",
    observacoes: null,
    valorTotalCentavos: 320000,
    animais: [
      { sexo: "M", categoria: "garrote", brinco: "ab-1", nome: null, pesoKg: 312.5, nascimento: "2025-01-10" },
      { sexo: "M", categoria: "garrote", brinco: null, nome: null, pesoKg: null, nascimento: null },
    ],
  });
});

test("corpoDaEntrada: por cabeça manda só valorCabecaCentavos", () => {
  const { corpo } = corpoDaEntrada({ ...BASE, modoValor: "cabeca", valor: "320" }, [linha()]);
  assert.equal(corpo.valorCabecaCentavos, 32000);
  assert.ok(!("valorTotalCentavos" in corpo));
});

test("corpoDaEntrada: valor inválido vira erro local em 'valor'; vazio vai para a API recusar", () => {
  const r = corpoDaEntrada({ ...BASE, valor: "dez reais" }, [linha()]);
  assert.match(r.erros.valor, /Valor inválido/);
  const vazio = corpoDaEntrada({ ...BASE, valor: "" }, [linha()]);
  assert.deepEqual({ ...vazio.erros }, {});
  assert.equal(vazio.corpo.valorTotalCentavos, null);
});

test("corpoDaEntrada: nascimento e transferência não mandam valor; nascimento não manda a data de cada linha", () => {
  const n = corpoDaEntrada({ ...BASE, tipo: "nascimento", valor: "999" }, [linha({ nascimento: "2020-01-01" })]);
  assert.ok(!("valorTotalCentavos" in n.corpo) && !("valorCabecaCentavos" in n.corpo));
  assert.equal((n.corpo.animais as { nascimento: unknown }[])[0].nascimento, null);
  const t = corpoDaEntrada({ ...BASE, tipo: "transferencia", valor: "abc" }, [linha({ nascimento: "2024-03-02" })]);
  assert.deepEqual({ ...t.erros }, {});
  assert.equal((t.corpo.animais as { nascimento: unknown }[])[0].nascimento, "2024-03-02");
});

test("novaLinha: copia sexo e categoria da linha de modelo e limpa o resto", () => {
  const m = linha({ sexo: "F", categoria: "novilha", brinco: "X1", nome: "Mimosa", peso: "300", nascimento: "2025-01-01" });
  assert.deepEqual(novaLinha(7, m), { chave: 7, sexo: "F", categoria: "novilha", brinco: "", nome: "", peso: "", nascimento: "" });
  assert.deepEqual(novaLinha(3), { chave: 3, sexo: "", categoria: "", brinco: "", nome: "", peso: "", nascimento: "" });
  assert.equal(LIMITE_LINHAS, 200);
});

test("categoriasDoSexo: só as do sexo; sem sexo, todas", () => {
  const cats = [
    { valor: "garrote", rotulo: "Garrote", sexo: "M" as const },
    { valor: "novilha", rotulo: "Novilha", sexo: "F" as const },
  ];
  assert.deepEqual(categoriasDoSexo(cats, "F").map((c) => c.valor), ["novilha"]);
  assert.equal(categoriasDoSexo(cats, "").length, 2);
});

test("camposDaApi: valor total ou por cabeça viram o campo 'valor' da tela", () => {
  assert.deepEqual({ ...camposDaApi({ valorTotalCentavos: "a", data: "b" }) }, { valor: "a", data: "b" });
  assert.deepEqual({ ...camposDaApi({ valorCabecaCentavos: "c" }) }, { valor: "c" });
});

test("textos e links da entrada", () => {
  assert.equal(hrefEntrada(12), "/entradas/12");
  assert.equal(avisoEntradaSalva("criada"), "Entrada registrada.");
  assert.equal(avisoEntradaSalva("x"), null);
  assert.equal(textoAnimaisCriados(["BOI-069"]), "1 animal criado: BOI-069.");
  assert.equal(textoAnimaisCriados(["BOI-069", "BOI-070", "BOI-071"]), "3 animais criados: BOI-069 a BOI-071.");
});
