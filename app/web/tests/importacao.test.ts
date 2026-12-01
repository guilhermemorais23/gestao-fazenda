import { test } from "node:test";
import assert from "node:assert/strict";
import { COLUNAS_IMPORTACAO, LIMITE_LINHAS, chaveDaColuna, conferirCsv, dataDoCsv, lerCsv, mensagemDaApi, modeloCsv, separadorDe } from "../lib/importacao.ts";
import type { ContextoImportacao } from "../lib/importacao.ts";

const ctx: ContextoImportacao = {
  hoje: "2026-11-30",
  especies: ["bovino", "ovino", "equino"],
  categoriasPorEspecie: {
    bovino: [
      { valor: "garrote", rotulo: "Garrote", sexo: "M" },
      { valor: "novilha", rotulo: "Novilha", sexo: "F" },
      { valor: "recria", rotulo: "Recria", sexo: null },
    ],
    ovino: [{ valor: "ovelha", rotulo: "Ovelha", sexo: "F" }],
    equino: [{ valor: "egua", rotulo: "Égua", sexo: "F" }],
  },
  lotes: [
    { id: 1, nome: "Engorda 1", especie: "bovino" },
    { id: 2, nome: "Ovelhas", especie: "ovino" },
  ],
  locais: [
    { id: 1, nome: "Pasto Grande", tipo: "pasto" },
    { id: 9, nome: "Galpão", tipo: "deposito" },
  ],
  limites: { brinco: 20, nome: 60, raca: 40, observacoes: 500, pesoMaxKg: 1500 },
};

const CAB = "especie;sexo;categoria;origem;data_entrada;local;lote;brinco;nome;raca;nascimento;nascimento_estimado;peso_entrada_kg;pai;mae;observacoes";

test("lerCsv: BOM, CRLF, aspas com ; e quebra de linha, linhas em branco puladas", () => {
  const r = lerCsv(`﻿a;b;c\r\n1;"x;y";"linha\num"\r\n\r\n2;"diz ""oi""";3\n`);
  assert.equal(r.erro, null);
  assert.deepEqual(r.cabecalho, ["a", "b", "c"]);
  assert.deepEqual(r.linhas, [
    { numero: 2, valores: ["1", "x;y", "linha\num"] },
    { numero: 5, valores: ["2", 'diz "oi"', "3"] },
  ]);
  assert.equal(lerCsv("").erro, "O arquivo está vazio.");
  assert.match(lerCsv('a;b\n1;"aberto\n').erro ?? "", /Aspas sem fechar/);
});

test("separador: vírgula quando aparece mais que ponto e vírgula", () => {
  assert.equal(separadorDe("a;b;c"), ";");
  assert.equal(separadorDe("a,b,c"), ",");
  assert.equal(separadorDe('"a;b",c,d'), ",");
  assert.deepEqual(lerCsv("a,b\n1,2").linhas[0].valores, ["1", "2"]);
});

test("nome da coluna: acento, maiúscula, espaço e apelidos", () => {
  assert.equal(chaveDaColuna("Espécie"), "especie");
  assert.equal(chaveDaColuna("Data de entrada"), "data_entrada");
  assert.equal(chaveDaColuna("Peso de entrada (kg)"), "peso_entrada_kg");
  assert.equal(chaveDaColuna("Mãe"), "mae");
  assert.equal(chaveDaColuna("Observações"), "observacoes");
});

test("data: ISO ou DD/MM/AAAA; data que não existe é recusada", () => {
  assert.equal(dataDoCsv("2026-11-05"), "2026-11-05");
  assert.equal(dataDoCsv("5/11/2026"), "2026-11-05");
  assert.equal(dataDoCsv("31/02/2026"), null);
  assert.equal(dataDoCsv("ontem"), null);
});

test("conferir: linha válida vira o corpo do POST /api/animais (o mesmo do cadastro)", () => {
  const r = conferirCsv(
    lerCsv(`${CAB}\nBovino;m;Garrote;Transferência;05/11/2026;pasto grande;Engorda 1;br-77;Trovão;Nelore;2025-06-10;sim;285,5;;;ok`),
    ctx,
  );
  assert.equal(r.erroArquivo, null);
  assert.equal(r.linhas.length, 1);
  assert.deepEqual(r.linhas[0].erros, []);
  assert.deepEqual(r.linhas[0].corpo, {
    especie: "bovino",
    origem: "transferencia",
    dataEntrada: "2026-11-05",
    localId: 1,
    loteId: 1,
    pesoEntradaKg: 285.5,
    brinco: "BR-77",
    nome: "Trovão",
    raca: "Nelore",
    sexo: "M",
    categoria: "garrote",
    nascimento: "2025-06-10",
    nascimentoEstimado: true,
    paiCodigo: null,
    maeCodigo: null,
    observacoes: "ok",
  });
});

test("conferir: erros por linha (compra, categoria x sexo, lote de outra espécie, depósito, brinco repetido)", () => {
  const r = conferirCsv(
    lerCsv(
      [
        CAB,
        "bovino;M;novilha;compra;2026-11-05;Pasto Grande;;BR-1;;;;;;;;",
        "ovino;F;ovelha;nascimento;2026-12-25;Galpão;Engorda 1;BR-1;;;;talvez;0;XX;;",
        "cabra;F;;outro;2026-11-05;Lugar nenhum;;BR-1;;;;;;;;",
      ].join("\n"),
    ),
    ctx,
  );
  const [l1, l2, l3] = r.linhas;
  assert.equal(l1.numero, 2);
  assert.equal(l1.corpo, null);
  assert.ok(l1.erros.some((e) => e.includes("Novilha não combina")));
  assert.ok(l1.erros.some((e) => e.includes("Nova entrada")));
  assert.ok(l2.erros.some((e) => e.includes("futuro")));
  assert.ok(l2.erros.some((e) => e.includes("depósito")));
  assert.ok(l2.erros.some((e) => e.includes("outra espécie")));
  assert.ok(l2.erros.some((e) => e.includes("repetido (linha 2)")));
  assert.ok(l2.erros.some((e) => e.includes("estimado")));
  assert.ok(l2.erros.some((e) => e.includes("Peso")));
  assert.ok(l2.erros.some((e) => e.startsWith("Pai")));
  assert.ok(l3.erros.some((e) => e.startsWith("Espécie")));
  assert.ok(l3.erros.some((e) => e.includes("não encontrado")));
});

test("conferir: colunas obrigatórias, arquivo só com cabeçalho, limite de linhas e colunas ignoradas", () => {
  assert.match(conferirCsv(lerCsv("especie;sexo\nbovino;M"), ctx).erroArquivo ?? "", /Faltam colunas obrigatórias: categoria, origem, data_entrada, local/);
  assert.match(conferirCsv(lerCsv(CAB), ctx).erroArquivo ?? "", /só tem o cabeçalho/);
  const muitas = [CAB, ...Array.from({ length: LIMITE_LINHAS + 1 }, () => "bovino;M;garrote;outro;2026-11-05;Pasto Grande;;;;;;;;;;")].join("\n");
  assert.match(conferirCsv(lerCsv(muitas), ctx).erroArquivo ?? "", /limite/);
  const extra = conferirCsv(lerCsv(`${CAB};cor\nbovino;M;recria;outro;2026-11-05;1;;;;;;;;;;;preto`), ctx);
  assert.deepEqual(extra.avisos, ["Colunas ignoradas (não fazem parte do cadastro): cor."]);
  assert.equal(extra.linhas[0].corpo?.categoria, "recria", "categoria sem sexo vale para os dois");
  assert.equal(extra.linhas[0].corpo?.localId, 1, "local pelo id também vale");
});

test("modelo: BOM, cabeçalho com todas as colunas e um exemplo que passa na conferência", () => {
  const m = modeloCsv("Pasto Grande");
  assert.ok(m.startsWith(`﻿${COLUNAS_IMPORTACAO.map((c) => c.chave).join(";")}\r\n`));
  const r = conferirCsv(lerCsv(m), ctx);
  assert.deepEqual(r.linhas[0].erros, []);
});

test("mensagem da API: junta os erros por campo; sem eles, o erro geral", () => {
  assert.equal(mensagemDaApi("Confira", { brinco: "Brinco em uso.", localId: "Local inativo." }), "Brinco em uso. Local inativo.");
  assert.equal(mensagemDaApi("Erro geral"), "Erro geral");
  assert.match(mensagemDaApi(null), /API/);
});

test("conferir: origem nascimento usa a data de entrada como nascimento (regra da API) e avisa se vier diferente", () => {
  const vazio = conferirCsv(lerCsv(`${CAB}\nbovino;F;novilha;nascimento;2026-11-20;Pasto Grande;;;;;;;;;;`), ctx);
  assert.deepEqual(vazio.linhas[0].erros, []);
  assert.equal(vazio.linhas[0].corpo?.nascimento, "2026-11-20");
  const igual = conferirCsv(lerCsv(`${CAB}\nbovino;F;novilha;nascimento;20/11/2026;Pasto Grande;;;;;2026-11-20;;;;;`), ctx);
  assert.deepEqual(igual.linhas[0].erros, []);
  const outra = conferirCsv(lerCsv(`${CAB}\nbovino;F;novilha;nascimento;2026-11-20;Pasto Grande;;;;;2026-11-01;;;;;`), ctx);
  assert.equal(outra.linhas[0].corpo, null);
  assert.match(outra.linhas[0].erros.join(" "), /mesma data da entrada/);
});
