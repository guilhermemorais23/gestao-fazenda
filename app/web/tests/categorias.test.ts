import { test } from "node:test";
import assert from "node:assert/strict";
import { corpoCategoria, juntarCategorias, maxCategoria } from "../lib/categorias.ts";
import { categoriasDoSexo } from "../lib/entradas.ts";

test("+ Nova categoria: corpo do POST e erros antes de chamar a API", () => {
  assert.deepEqual(corpoCategoria("produto", null, "  Feno   de  tifton "), { corpo: { contexto: "produto", rotulo: "Feno de tifton" } });
  assert.deepEqual(corpoCategoria("animal", "bovino", "Rufião"), { corpo: { contexto: "animal", especie: "bovino", rotulo: "Rufião" } });
  assert.ok("erro" in corpoCategoria("animal", null, "Rufião"));
  assert.ok("erro" in corpoCategoria("produto", null, " a "));
  assert.ok("erro" in corpoCategoria("animal", "bovino", "x".repeat(maxCategoria("animal") + 1)));
  assert.ok("corpo" in corpoCategoria("despesa", null, "x".repeat(30)));
});

test("lista do select junta as criadas sem repetir; categoria criada vale para os dois sexos", () => {
  const base = [{ valor: "racao", rotulo: "Ração" }];
  assert.deepEqual(juntarCategorias(base, [{ valor: "Feno", rotulo: "Feno" }, { valor: "racao", rotulo: "Ração" }]).map((c) => c.valor), ["racao", "Feno"]);
  const cats = [
    { valor: "vaca", rotulo: "Vaca", sexo: "F" as const },
    { valor: "touro", rotulo: "Touro", sexo: "M" as const },
    { valor: "Rufião", rotulo: "Rufião", sexo: null },
  ];
  assert.deepEqual(categoriasDoSexo(cats, "M").map((c) => c.valor), ["touro", "Rufião"]);
  assert.deepEqual(categoriasDoSexo(cats, "F").map((c) => c.valor), ["vaca", "Rufião"]);
});
