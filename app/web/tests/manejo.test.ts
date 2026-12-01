// Parte 8: corpos dos formulários, menu por perfil, destino do login, alertas e relatórios.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acoesDoAlerta,
  alvoDaUrl,
  celulaRelatorio,
  corpoDaAtividade,
  corpoDaReproducao,
  corpoDoFuncionario,
  corpoDoManejo,
  horas,
  hrefCsv,
  hrefNovoManejo,
  lerFiltrosAlertas,
  lerPeriodoRelatorio,
  valoresIniciaisAtividade,
  valoresIniciaisFuncionario,
  valoresIniciaisManejo,
  valoresIniciaisReproducao,
} from "../lib/manejo.ts";
import { MENU, destinoDoLogin, menuDoPerfil, folhasDoMenu } from "../lib/menu.ts";

test("manejo: alvo da URL, corpo com animal OU lote, custo em centavos e dose com vírgula", () => {
  assert.deepEqual(alvoDaUrl({ animal: "boi-001" }), { animalCodigo: "BOI-001", loteId: "" });
  assert.deepEqual(alvoDaUrl({ lote: "2" }), { animalCodigo: "", loteId: "2" });
  assert.deepEqual(alvoDaUrl({ animal: "<x>", lote: "0" }), { animalCodigo: "", loteId: "" });
  const v = { ...valoresIniciaisManejo("2026-12-02", { animalCodigo: "", loteId: "1" }), produto: "Vacina", dose: "2,5", unidadeDose: "ml", custo: "75,00", animalCodigo: "BOI-001" };
  assert.equal(v.alvo, "lote");
  const { corpo, erros } = corpoDoManejo(v);
  assert.deepEqual({ ...erros }, {});
  assert.equal(corpo.loteId, 1);
  assert.equal(corpo.animalCodigo, null, "só o alvo escolhido vai");
  assert.equal(corpo.dose, 2.5);
  assert.equal(corpo.custoCentavos, 7500);
  assert.ok("custo" in corpoDoManejo({ ...v, custo: "abc" }).erros);
  assert.equal(hrefNovoManejo({ animal: "BOI-001" }), "/manejo/sanidade/novo?animal=BOI-001");
  assert.equal(hrefNovoManejo({ lote: 3 }), "/manejo/sanidade/novo?lote=3");
});

test("reprodução e atividade: só os campos do tipo vão; ids viram número", () => {
  const r = { ...valoresIniciaisReproducao("2026-12-02", "ovi-012"), macho: "ovi-019", filhote: "OVI-020" };
  assert.deepEqual([corpoDaReproducao(r).femeaCodigo, corpoDaReproducao(r).machoCodigo, corpoDaReproducao(r).filhoteCodigo], ["OVI-012", "OVI-019", null]);
  assert.equal(corpoDaReproducao({ ...r, tipo: "diagnostico" }).machoCodigo, null);
  assert.equal(corpoDaReproducao({ ...r, tipo: "parto" }).filhoteCodigo, "OVI-020");
  const a = corpoDaAtividade({ ...valoresIniciaisAtividade("2026-12-02"), titulo: " Cocho ", responsavelId: "3", loteId: "x" });
  assert.equal(a.titulo, "Cocho");
  assert.equal(a.responsavelId, 3);
  assert.equal(a.loteId, null);
});

test("funcionário: status só na edição; horas legíveis", () => {
  const v = { ...valoresIniciaisFuncionario(null), nome: "Carlos", funcao: "Vaqueiro" };
  assert.equal("status" in corpoDoFuncionario(v, "criar"), false);
  assert.equal(corpoDoFuncionario(v, "editar").status, "ativo");
  assert.equal(horas(570), "9h30");
  assert.equal(horas(480), "8h");
  assert.equal(horas(null), "em aberto");
});

test("alertas: ações por status; estoque mínimo só vira visto; filtros da URL", () => {
  assert.deepEqual(acoesDoAlerta({ status: "novo", automatico: false }).map((a) => a.status), ["visto", "resolvido"]);
  assert.deepEqual(acoesDoAlerta({ status: "resolvido", automatico: false }).map((a) => a.status), ["novo"]);
  assert.deepEqual(acoesDoAlerta({ status: "novo", automatico: true }).map((a) => a.status), ["visto"]);
  assert.deepEqual(acoesDoAlerta({ status: "visto", automatico: true }), []);
  assert.deepEqual(lerFiltrosAlertas({ status: "x", tipo: "parto" }, ["parto"]), { status: "abertos", tipo: "parto" });
  assert.deepEqual(lerFiltrosAlertas({ status: "todos", tipo: "x" }, ["parto"]), { status: "todos", tipo: null });
});

test("relatórios: período padrão 90, célula formatada e link do CSV codificado", () => {
  assert.equal(lerPeriodoRelatorio("365"), "365");
  assert.equal(lerPeriodoRelatorio("7"), "90");
  assert.match(celulaRelatorio(125050, "moeda"), /1\.250,50/);
  assert.equal(celulaRelatorio("2026-12-02", "data"), "02/12/2026");
  assert.equal(celulaRelatorio(null, "texto"), "—");
  assert.equal(hrefCsv("financeiro", "30"), "/api/relatorios/financeiro.csv?periodo=30");
});

test("login: menu do Campo sem financeiro/compras/vendas/equipe; destino só interno", () => {
  // Visual novo: Alertas virou subitem de Manejo, então a conta olha todas as páginas (folhas).
  const campo = folhasDoMenu(menuDoPerfil("campo")).map((i) => i.href);
  for (const h of ["/financeiro", "/compras", "/vendas", "/equipe"]) assert.ok(!campo.includes(h), h);
  assert.ok(campo.includes("/animais") && campo.includes("/alertas"));
  assert.equal(menuDoPerfil("administrador"), MENU);
  assert.equal(destinoDoLogin("/animais?status=ativo"), "/animais?status=ativo");
  for (const ruim of ["//evil.com", "https://evil.com", "/\\evil.com", "/login", "/api/x", "javascript:alert(1)", 3, undefined]) assert.equal(destinoDoLogin(ruim), "/", String(ruim));
});
