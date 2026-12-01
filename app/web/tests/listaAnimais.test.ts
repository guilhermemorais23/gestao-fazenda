import { test } from "node:test";
import assert from "node:assert/strict";
import { FILTROS_ANIMAIS_PADRAO } from "../lib/animais.ts";
import {
  TONS_CATEGORIA,
  acoesDaSelecao,
  acoesDoAnimal,
  alternarSelecao,
  ariaSort,
  celulaCsv,
  contarMaisFiltros,
  coresAvatar,
  csvAnimais,
  estadoPagina,
  filtrosOrdenados,
  hrefOrdenar,
  marcarPagina,
  nomeArquivoCsv,
  perfilDaSessao,
  temFiltro,
  textoSelecionados,
  tomCategoria,
  tomStatus,
} from "../lib/listaAnimais.ts";
import type { AnimalDaLista } from "../lib/tipos.ts";

const animal = (codigo: string, extra: Partial<AnimalDaLista> = {}): AnimalDaLista => ({
  codigo,
  brinco: null,
  nome: null,
  especie: "bovino",
  raca: "Nelore",
  sexo: "M",
  categoria: "garrote",
  loteId: null,
  loteNome: null,
  localId: null,
  localNome: null,
  status: "ativo",
  dataEntrada: "2026-01-10",
  pesoAtualKg: null,
  dataUltimaPesagem: null,
  gmdKgDia: null,
  ...extra,
});

test("cor da categoria: fixa para as conhecidas e estável para as criadas pelo usuário", () => {
  assert.equal(tomCategoria("vaca"), "roxo");
  assert.equal(tomCategoria("boi"), "laranja");
  assert.equal(tomCategoria("bezerro"), "azul");
  assert.equal(tomCategoria(null), "ardosia");
  const t = tomCategoria("recria");
  assert.ok(TONS_CATEGORIA.includes(t));
  assert.equal(tomCategoria("recria"), t);
  assert.equal(tomCategoria("constructor"), tomCategoria("constructor"));
  assert.ok(TONS_CATEGORIA.includes(tomCategoria("constructor")));
});

test("avatar: fundo pela espécie, pelagem pela raça (com ou sem acento) e estável sem raça", () => {
  const nelore = coresAvatar("bovino", "Nelore");
  const angus = coresAvatar("bovino", "Angus x Nelore");
  assert.notEqual(nelore.pelagem, angus.pelagem);
  assert.equal(nelore.fundo, angus.fundo);
  assert.deepEqual(coresAvatar("ovino", "Santa Inês"), coresAvatar("ovino", "santa ines"));
  assert.notEqual(coresAvatar("ovino", null).fundo, nelore.fundo);
  assert.deepEqual(coresAvatar("equino", null, "EQU-001"), coresAvatar("equino", null, "EQU-001"));
  assert.match(coresAvatar("equino", "Raça nova").pelagem, /^#[0-9a-f]{6}$/);
});

test("status: verde para ativo, cinza para vendido, âmbar para baixado", () => {
  assert.equal(tomStatus("ativo"), "verde");
  assert.equal(tomStatus("vendido"), "cinza");
  assert.equal(tomStatus("morto"), "escuro");
  assert.equal(tomStatus("baixado"), "ambar");
});

test("ordenar pelo cabeçalho: alterna a direção na mesma coluna; peso começa do mais pesado", () => {
  const f = { ...FILTROS_ANIMAIS_PADRAO, especie: "bovino" as const };
  assert.deepEqual(filtrosOrdenados(f, "codigo"), { ...f, dir: "desc" });
  assert.deepEqual(filtrosOrdenados(f, "peso"), { ...f, ordem: "peso", dir: "desc" });
  assert.equal(hrefOrdenar(f, "peso"), "/animais?especie=bovino&ordem=peso&dir=desc");
  assert.equal(hrefOrdenar({ ...f, dir: "desc" }, "codigo"), "/animais?especie=bovino");
  assert.equal(ariaSort(f, "codigo"), "ascending");
  assert.equal(ariaSort(f, "peso"), undefined);
});

test("filtros: Limpar só com filtro de verdade; Mais filtros conta sexo, local e ordem", () => {
  assert.equal(temFiltro(FILTROS_ANIMAIS_PADRAO), false);
  assert.equal(temFiltro({ ...FILTROS_ANIMAIS_PADRAO, ordem: "peso" }), false);
  assert.equal(temFiltro({ ...FILTROS_ANIMAIS_PADRAO, status: "todos" }), true);
  assert.equal(contarMaisFiltros(FILTROS_ANIMAIS_PADRAO), 0);
  assert.equal(contarMaisFiltros({ ...FILTROS_ANIMAIS_PADRAO, sexo: "F", local: 2, dir: "desc" }), 3);
});

test("seleção: marca e desmarca, marcar a página inteira e o estado da caixa do cabeçalho", () => {
  const a = animal("BOI-001");
  const b = animal("BOI-002");
  const c = animal("BOI-003");
  let sel = alternarSelecao([], a);
  assert.deepEqual(sel.map((x) => x.codigo), ["BOI-001"]);
  assert.equal(estadoPagina(sel, [a, b]), "alguns");
  sel = marcarPagina(sel, [a, b]);
  assert.deepEqual(sel.map((x) => x.codigo), ["BOI-001", "BOI-002"]);
  assert.equal(estadoPagina(sel, [a, b]), "todos");
  sel = [...sel, c];
  sel = marcarPagina(sel, [a, b]);
  assert.deepEqual(sel.map((x) => x.codigo), ["BOI-003"], "desmarca só a página");
  assert.equal(estadoPagina(sel, [a, b]), "nenhum");
  assert.equal(estadoPagina(sel, []), "nenhum");
  assert.deepEqual(alternarSelecao(sel, c), []);
  assert.equal(textoSelecionados(1), "1 selecionado");
  assert.equal(textoSelecionados(3), "3 selecionados");
});

test("perfil: sem login é administrador (como a API); Campo é campo", () => {
  assert.equal(perfilDaSessao(null), "administrador");
  assert.equal(perfilDaSessao({ login: false, usuario: { perfil: "campo" } }), "administrador");
  assert.equal(perfilDaSessao({ login: true, usuario: { perfil: "campo" } }), "campo");
  assert.equal(perfilDaSessao({ login: true, usuario: { perfil: "administrador" } }), "administrador");
});

test("⋯ do animal: Vender só para o administrador; animal não ativo só tem Ver ficha", () => {
  const admin = acoesDoAnimal(animal("BOI-001"), "administrador");
  assert.deepEqual(admin.map((x) => x.chave), ["ficha", "pesagem", "manejo", "transferir", "vender"]);
  assert.deepEqual(
    admin.map((x) => x.href),
    ["/animais/BOI-001", "/pesagens/registrar?animal=BOI-001", "/manejo/sanidade/novo?animal=BOI-001", "/animais/transferir?animais=BOI-001", "/vendas/nova?animais=BOI-001"],
  );
  assert.deepEqual(acoesDoAnimal(animal("BOI-001"), "campo").map((x) => x.chave), ["ficha", "pesagem", "manejo", "transferir"]);
  assert.deepEqual(acoesDoAnimal(animal("BOI-001", { status: "vendido" }), "administrador").map((x) => x.chave), ["ficha"]);
});

test("barra de seleção: só ativos vão para Transferir/Vender; Campo não vende", () => {
  const sel = [animal("BOI-001"), animal("BOI-002", { status: "vendido" }), animal("OVI-003")];
  const admin = acoesDaSelecao(sel, "administrador");
  assert.deepEqual(admin.ativos, ["BOI-001", "OVI-003"]);
  assert.equal(admin.foraDasAcoes, 1);
  assert.equal(admin.transferir, "/animais/transferir?animais=BOI-001,OVI-003");
  assert.equal(admin.vender, "/vendas/nova?animais=BOI-001,OVI-003");
  const campo = acoesDaSelecao(sel, "campo");
  assert.equal(campo.vender, null);
  assert.equal(campo.transferir, admin.transferir);
  const soVendido = acoesDaSelecao([animal("BOI-002", { status: "vendido" })], "administrador");
  assert.equal(soVendido.transferir, null);
  assert.equal(soVendido.vender, null);
});

test("CSV: BOM, ';', vírgula decimal, datas em DD/MM/AAAA e proteção contra fórmula", () => {
  const csv = csvAnimais([
    animal("BOI-001", { brinco: "BR-1", nome: "=HYPERLINK(1)", loteNome: "Engorda; 1", localNome: "Pasto 2", pesoAtualKg: 412.5, gmdKgDia: 1.2804, dataUltimaPesagem: "2026-11-28" }),
    animal("OVI-002", { especie: "ovino", sexo: "F", categoria: "ovelha", status: "vendido" }),
  ]);
  assert.ok(csv.startsWith("﻿Código;Brinco;Nome;Espécie"));
  const linhas = csv.slice(1).trimEnd().split("\r\n");
  assert.equal(linhas.length, 3);
  assert.equal(linhas[1], "BOI-001;BR-1;'=HYPERLINK(1);Bovino;Nelore;Macho;Garrote;\"Engorda; 1\";Pasto 2;Ativo;412,5;1,28;28/11/2026;10/01/2026");
  assert.equal(linhas[2], "OVI-002;;;Ovino;Nelore;Fêmea;Ovelha;Sem lote;;Vendido;;;;10/01/2026");
  assert.ok(!csv.includes("R$"));
  assert.equal(celulaCsv(-0.5), "-0,5");
  assert.equal(celulaCsv('a"b'), '"a""b"');
  assert.equal(celulaCsv('a"b;'), '"a""b;"');
  assert.equal(nomeArquivoCsv("2026-11-30"), "animais-2026-11-30.csv");
  assert.equal(nomeArquivoCsv("2026-11-30", true), "animais-selecionados-2026-11-30.csv");
});
