import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_ANIMAIS,
  alternar,
  corpoDaTransferencia,
  errosDosAnimais,
  hrefTransferir,
  lerCodigos,
  textoDestino,
  textoTransferidos,
} from "../lib/transferencia.ts";

const BASE = { lote: "", local: "", data: "2026-11-29", motivo: "" };

test("lerCodigos: lista com vírgula, repetida na URL, em maiúsculas e sem repetir", () => {
  assert.deepEqual(lerCodigos("BOI-001,boi-002, BOI-001"), { codigos: ["BOI-001", "BOI-002"], invalidos: [] });
  assert.deepEqual(lerCodigos(["BOI-003", "OVI-010,EQU-001"]), { codigos: ["BOI-003", "OVI-010", "EQU-001"], invalidos: [] });
  assert.deepEqual(lerCodigos(undefined), { codigos: [], invalidos: [] });
  assert.deepEqual(lerCodigos(",,"), { codigos: [], invalidos: [] });
});

test("lerCodigos: o que não é código vai para os inválidos (curto, sem HTML)", () => {
  const r = lerCodigos("BOI-001,<script>,X");
  assert.deepEqual(r.codigos, ["BOI-001"]);
  assert.deepEqual(r.invalidos, ["<SCRIPT>", "X"]);
  assert.equal(lerCodigos("A".repeat(100)).invalidos[0].length, 20);
});

test("lerCodigos: no máximo o limite da API", () => {
  const muitos = Array.from({ length: LIMITE_ANIMAIS + 5 }, (_, i) => `BOI-${String(i + 1).padStart(3, "0")}`);
  assert.equal(lerCodigos(muitos.join(",")).codigos.length, LIMITE_ANIMAIS);
});

test("hrefTransferir: códigos e o lote de onde veio, codificados", () => {
  assert.equal(hrefTransferir(["BOI-001", "BOI-002"]), "/animais/transferir?animais=BOI-001,BOI-002");
  assert.equal(hrefTransferir(["BOI-001"], { lote: 3 }), "/animais/transferir?animais=BOI-001&lote=3");
  assert.equal(hrefTransferir(["A&B=1"]), "/animais/transferir?animais=A%26B%3D1");
});

test("alternar marca e desmarca mantendo a ordem", () => {
  assert.deepEqual(alternar([], "BOI-001"), ["BOI-001"]);
  assert.deepEqual(alternar(["BOI-001", "BOI-002"], "BOI-001"), ["BOI-002"]);
});

test("corpo: para um lote (o local vem do lote)", () => {
  assert.deepEqual(corpoDaTransferencia(["BOI-001", "BOI-002"], { ...BASE, lote: "4", motivo: "  fim da recria " }), {
    animais: ["BOI-001", "BOI-002"],
    loteDestinoId: 4,
    data: "2026-11-29",
    motivo: "fim da recria",
  });
});

test("corpo: para um lote e outro local", () => {
  assert.deepEqual(corpoDaTransferencia(["BOI-001"], { ...BASE, lote: "4", local: "2" }), {
    animais: ["BOI-001"],
    loteDestinoId: 4,
    localDestinoId: 2,
    data: "2026-11-29",
    motivo: null,
  });
});

test("corpo: só de local, continuando no lote", () => {
  assert.deepEqual(corpoDaTransferencia(["BOI-001"], { ...BASE, local: "2" }), { animais: ["BOI-001"], localDestinoId: 2, data: "2026-11-29", motivo: null });
});

test("corpo: sair do lote", () => {
  assert.deepEqual(corpoDaTransferencia(["BOI-001"], { ...BASE, lote: "sem", local: "5" }), {
    animais: ["BOI-001"],
    semLote: true,
    localDestinoId: 5,
    data: "2026-11-29",
    motivo: null,
  });
});

test("corpo: sem destino e sem data, a API recusa com a mensagem dela", () => {
  assert.deepEqual(corpoDaTransferencia(["BOI-001"], { ...BASE, data: " " }), { animais: ["BOI-001"], data: null, motivo: null });
});

test("errosDosAnimais: só textos por código, de uma resposta qualquer", () => {
  // A saída não tem protótipo: compara uma cópia comum.
  const comum = (x: unknown) => ({ ...errosDosAnimais(x) });
  assert.deepEqual(comum({ animais: { "BOI-001": "Está vendido.", "BOI-002": 3 } }), { "BOI-001": "Está vendido." });
  assert.deepEqual(comum({ animais: ["x"] }), {});
  assert.deepEqual(comum(null), {});
  assert.deepEqual(comum({}), {});
  const r = errosDosAnimais(JSON.parse('{"animais":{"__proto__":"x","BOI-003":"Já está no lote."}}'));
  assert.equal(Object.getPrototypeOf(r), null);
  assert.equal(r["BOI-003"], "Já está no lote.");
});

test("textos do resultado", () => {
  assert.equal(textoTransferidos(1), "1 animal transferido.");
  assert.equal(textoTransferidos(3), "3 animais transferidos.");
  assert.equal(textoDestino({ loteNome: "Confinamento", localNome: "Confinamento 1", semLote: false }), "Lote Confinamento · Confinamento 1");
  assert.equal(textoDestino({ loteNome: null, localNome: "Pasto 2", semLote: false }), "Mesmo lote · Pasto 2");
  assert.equal(textoDestino({ loteNome: null, localNome: null, semLote: true }), "Sem lote · mesmo local");
  assert.equal(textoDestino({ loteNome: "Recria", localNome: null, semLote: false }), "Lote Recria · local do lote");
});
