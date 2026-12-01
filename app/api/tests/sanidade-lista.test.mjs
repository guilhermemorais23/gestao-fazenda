// Sanidade no visual novo: a lista manda a espécie e a raça do animal (avatar da tabela);
// manejo de lote vem com as duas em null. Só leitura: nada muda nos números.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { subir, fecharTodos, get } from "./apoio.mjs";

after(fecharTodos);

test("lista de sanidade: espécie e raça do animal para o avatar; lote sem as duas", async () => {
  const s = await subir();
  const l = (await get(s, "/api/manejo/sanidade")).corpo;
  const doAnimal = l.manejos.find((m) => m.animalCodigo !== null);
  const doLote = l.manejos.find((m) => m.loteId !== null);
  assert.ok(doAnimal && doLote, "o seed tem manejo de animal e de lote");
  const a = s.db.prepare("SELECT especie, raca FROM animais WHERE codigo = ?").get(doAnimal.animalCodigo);
  assert.equal(doAnimal.animalEspecie, a.especie);
  assert.equal(doAnimal.animalRaca, a.raca);
  assert.equal(doLote.animalEspecie, null);
  assert.equal(doLote.animalRaca, null);
  const d = (await get(s, `/api/manejo/sanidade/${doAnimal.id}`)).corpo;
  assert.equal(d.manejo.animalEspecie, a.especie);
});
