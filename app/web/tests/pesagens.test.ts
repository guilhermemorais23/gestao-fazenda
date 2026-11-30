import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avisosDaResposta,
  contarPesados,
  corpoDaPesagem,
  hrefDepoisDaPesagem,
  hrefPesarLote,
  hrefPesagens,
  hrefRegistrarPesagem,
  lerAnimalDaUrl,
  pesagensValidas,
  rotuloTipoPesagem,
  textoPesagensGravadas,
} from "../lib/pesagens.ts";

const V = { data: "2026-11-29", tipo: "acompanhamento", equipamento: " Balança do curral ", responsavel: "", observacao: "" };

test("corpoDaPesagem: '412,5' vira 412.5, campos vazios viram null", () => {
  assert.deepEqual(corpoDaPesagem(V, [{ codigo: "BOI-001", peso: "412,5" }]), {
    data: "2026-11-29",
    tipo: "acompanhamento",
    equipamento: "Balança do curral",
    responsavel: null,
    observacao: null,
    itens: [{ codigo: "BOI-001", pesoKg: 412.5 }],
  });
});

test("corpoDaPesagem: lote manda só os pesados (vazio = não pesado) e o texto inválido como está", () => {
  const c = corpoDaPesagem(V, [
    { codigo: "BOI-001", peso: "1.234,5" },
    { codigo: "BOI-002", peso: "  " },
    { codigo: "BOI-003", peso: "abc" },
  ]);
  assert.deepEqual(c.itens, [
    { codigo: "BOI-001", pesoKg: 1234.5 },
    { codigo: "BOI-003", pesoKg: "abc" },
  ]);
  assert.equal(contarPesados([{ codigo: "A", peso: "1" }, { codigo: "B", peso: "" }]), 1);
});

test("corpoDaPesagem: confirmarDiscrepancia só quando confirmado", () => {
  assert.ok(!("confirmarDiscrepancia" in corpoDaPesagem(V, [])));
  assert.equal(corpoDaPesagem(V, [], true).confirmarDiscrepancia, true);
  assert.equal(corpoDaPesagem({ ...V, tipo: "" }, []).tipo, null);
});

test("avisosDaResposta: só textos, sem herdar do protótipo", () => {
  const a = avisosDaResposta({ avisos: { "BOI-001": "GMD alto.", "BOI-002": 3, constructor: "x" } });
  assert.deepEqual({ ...a }, { "BOI-001": "GMD alto.", constructor: "x" });
  assert.deepEqual({ ...avisosDaResposta(null) }, {});
  assert.deepEqual({ ...avisosDaResposta({ avisos: [1] }) }, {});
  assert.equal(Object.getPrototypeOf(avisosDaResposta({})), null);
});

test("links com encodeURIComponent", () => {
  assert.equal(hrefRegistrarPesagem("BOI-001"), "/pesagens/registrar?animal=BOI-001");
  assert.equal(hrefRegistrarPesagem("a&b=c"), "/pesagens/registrar?animal=a%26b%3Dc");
  assert.equal(hrefRegistrarPesagem(), "/pesagens/registrar");
  assert.equal(hrefPesarLote(3), "/lotes/3/pesar");
  assert.equal(hrefDepoisDaPesagem("BOI-001"), "/animais/BOI-001?aba=pesagens&salvo=pesagem");
  assert.equal(hrefPesagens({ periodo: 30, especie: null, lote: null }), "/pesagens");
  assert.equal(hrefPesagens({ periodo: 90, especie: "bovino", lote: 2 }), "/pesagens?periodo=90&especie=bovino&lote=2");
});

test("pesagensValidas: tira as anuladas (gráfico e peso atual)", () => {
  const lista = [
    { data: "2026-10-01", pesoKg: 300, anulada: false },
    { data: "2026-10-15", pesoKg: 900, anulada: true },
    { data: "2026-11-01", pesoKg: 320 },
  ];
  assert.deepEqual(pesagensValidas(lista).map((p) => p.pesoKg), [300, 320]);
});

test("rotuloTipoPesagem e textoPesagensGravadas", () => {
  assert.equal(rotuloTipoPesagem("pre_venda"), "Pré-venda");
  assert.equal(rotuloTipoPesagem("acompanhamento"), "Acompanhamento");
  assert.equal(rotuloTipoPesagem("constructor"), "constructor");
  assert.equal(textoPesagensGravadas(1), "1 pesagem registrada.");
  assert.equal(textoPesagensGravadas(12), "12 pesagens registradas.");
});

test("lerAnimalDaUrl: só um código no formato da demo; o resto vira null", () => {
  assert.equal(lerAnimalDaUrl("BOI-001"), "BOI-001");
  assert.equal(lerAnimalDaUrl(" OVI-012 "), "OVI-012");
  assert.equal(lerAnimalDaUrl(undefined), null);
  assert.equal(lerAnimalDaUrl(""), null);
  assert.equal(lerAnimalDaUrl(["BOI-001", "BOI-002"]), null);
  assert.equal(lerAnimalDaUrl("boi-001"), null);
  assert.equal(lerAnimalDaUrl("BOI-001&x=1"), null);
  assert.equal(lerAnimalDaUrl("<script>"), null);
});
