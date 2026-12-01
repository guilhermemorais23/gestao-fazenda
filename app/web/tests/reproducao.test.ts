import { test } from "node:test";
import assert from "node:assert/strict";
import {
  abasReproducao,
  acoesReproducao,
  cardsReproducao,
  emAndamento,
  filtrarEventos,
  hrefNovoEvento,
  hrefReproducao,
  lerFiltrosReproducao,
  prazoDoParto,
  textoEmDias,
  tipoInicialDaUrl,
} from "../lib/reproducao.ts";
import type { EventoReprodutivo, ListaReproducao } from "../lib/tipos.ts";

const HOJE = "2026-12-01";

function evento(id: number, extra: Partial<EventoReprodutivo> = {}): EventoReprodutivo {
  return {
    id,
    data: "2026-11-20",
    tipo: "diagnostico",
    tipoRotulo: "Diagnóstico de prenhez",
    femeaCodigo: `OVI-${String(id).padStart(3, "0")}`,
    femeaNome: null,
    femeaBrinco: `BR-${id}`,
    femeaRaca: "Dorper",
    especie: "ovino",
    machoCodigo: null,
    resultado: "prenhe",
    resultadoRotulo: "Prenhe",
    previsaoParto: "2026-12-10",
    filhoteCodigo: null,
    responsavel: "João",
    observacao: null,
    usuario: "demo",
    registradoEm: null,
    ...extra,
  };
}

const EVENTOS = [
  evento(1),
  evento(2, { tipo: "parto", tipoRotulo: "Parto", data: "2026-11-28", resultado: "nascido_vivo", resultadoRotulo: "Nascido vivo", previsaoParto: null, filhoteCodigo: "OVI-090" }),
  evento(3, { tipo: "cobertura", tipoRotulo: "Cobertura", especie: "bovino", femeaCodigo: "BOI-030", previsaoParto: null }),
];
const LISTA: ListaReproducao = { resumo: { eventos: EVENTOS.length, prenhezes: 1 }, previstos: [{ femeaCodigo: "OVI-001", previsaoParto: "2026-12-10", eventoId: 1 }], eventos: EVENTOS };

test("Reprodução: filtros, abas por espécie e links da URL", () => {
  assert.deepEqual(lerFiltrosReproducao({ especie: "ovino", tipo: "parto" }), { especie: "ovino", tipo: "parto" });
  assert.deepEqual(lerFiltrosReproducao({ especie: "x", tipo: "invalido" }), { especie: null, tipo: null });
  assert.equal(hrefReproducao({ especie: "ovino", tipo: "parto" }), "/manejo/reproducao?especie=ovino&tipo=parto");
  assert.equal(hrefNovoEvento("OVI 001", "parto"), "/manejo/reproducao/novo?animal=OVI+001&tipo=parto");
  assert.equal(tipoInicialDaUrl({ tipo: "parto" }), "parto");
  assert.equal(tipoInicialDaUrl({ tipo: "desconhecido" }), null);
  assert.deepEqual(filtrarEventos(EVENTOS, { especie: "ovino", tipo: null }).map((e) => e.id), [1, 2]);
  assert.deepEqual(abasReproducao(EVENTOS, null).map((a) => [a.valor, a.n]), [["", 3], ["bovino", 1], ["ovino", 2], ["equino", 0]]);
});

test("Reprodução: parto previsto, nascimento e janela dos próximos 30 dias", () => {
  assert.equal(emAndamento(EVENTOS[0], LISTA.previstos), true);
  assert.deepEqual(prazoDoParto(EVENTOS[0], LISTA.previstos, HOJE), { tom: "proximo", dias: 9, texto: "em 9 dias" });
  assert.deepEqual(prazoDoParto(evento(4, { previsaoParto: "2026-11-30" }), [], HOJE), { tom: "passou", dias: null, texto: "data passou" });
  assert.equal(prazoDoParto(EVENTOS[1], [], HOJE), null);
  assert.equal(textoEmDias(0), "hoje");
  assert.equal(textoEmDias(1), "amanhã");
  const cards = cardsReproducao({ lista: LISTA, femeas: [{ codigo: "OVI-001", nome: null, especie: "ovino" }], hoje: HOJE, especie: "ovino" });
  assert.equal(cards.find((c) => c.chave === "matrizes")?.valor, "1");
  assert.equal(cards.find((c) => c.chave === "prenhes")?.valor, "1");
  assert.equal(cards.find((c) => c.chave === "partos")?.valor, "1");
  assert.equal(cards.find((c) => c.chave === "nascimentos")?.valor, "1");
  assert.deepEqual(acoesReproducao(EVENTOS[1]).map((a) => a.chave), ["novo", "genealogia", "filhote"]);
});
