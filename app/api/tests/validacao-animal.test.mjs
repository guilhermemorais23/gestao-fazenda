// Regras do cadastro e da edição de animal (validarAnimal, sem banco).
import { test } from "node:test";
import assert from "node:assert/strict";
import { validarAnimal, CATEGORIAS, LIMITES } from "../src/regras.mjs";

const HOJE = "2026-12-02";

// Rebanho de mentira para o contexto da validação.
const ANIMAIS = {
  "OVI-018": { id: 58, codigo: "OVI-018", especie: "ovino", sexo: "M", nascimento: "2024-08-01" },
  "OVI-016": { id: 56, codigo: "OVI-016", especie: "ovino", sexo: "F", nascimento: "2024-07-10" },
  "OVI-007": { id: 47, codigo: "OVI-007", especie: "ovino", sexo: "F", nascimento: "2025-12-04" },
  "BOI-001": { id: 1, codigo: "BOI-001", especie: "bovino", sexo: "M", nascimento: "2025-07-06" },
  "OVI-050": { id: 90, codigo: "OVI-050", especie: "ovino", sexo: "M", nascimento: null },
};

function ctx(extra = {}) {
  return {
    modo: "criar",
    hoje: HOJE,
    atual: null,
    lotes: [
      { id: 1, nome: "Recria bovinos", especie: "bovino" },
      { id: 3, nome: "Ovinos", especie: "ovino" },
    ],
    locais: [
      { id: 3, nome: "Piquete dos ovinos", tipo: "piquete" },
      { id: 6, nome: "Galpão/depósito", tipo: "deposito" },
    ],
    brincoEmUso: (b) => b === "BR-0001",
    buscarAnimal: (codigo) => ANIMAIS[codigo] ?? null,
    filhos: [],
    ultimaPesagem: null,
    ...extra,
  };
}

const ovino = (extra = {}) => ({
  especie: "ovino",
  sexo: "F",
  categoria: "cordeira",
  raca: "Dorper",
  nascimento: "2026-10-01",
  origem: "transferencia",
  dataEntrada: "2026-11-20",
  pesoEntradaKg: 18.4,
  loteId: 3,
  localId: 3,
  ...extra,
});

const erros = (dados, c = ctx()) => {
  const r = validarAnimal(dados, c);
  assert.equal(r.ok, false, "devia recusar");
  return r.erros;
};

test("dados válidos passam e voltam normalizados (texto aparado, vazio vira null, brinco em maiúsculas)", () => {
  const r = validarAnimal(ovino({ nome: "  Mimosa ", observacoes: "", brinco: " br-0100 ", raca: " Dorper " }), ctx());
  assert.equal(r.ok, true, JSON.stringify(r.erros));
  assert.equal(r.valores.nome, "Mimosa");
  assert.equal(r.valores.observacoes, null);
  assert.equal(r.valores.brinco, "BR-0100");
  assert.equal(r.valores.raca, "Dorper");
  assert.equal(r.valores.pesoEntradaKg, 18.4);
  assert.equal(r.valores.nascimentoEstimado, false);
  assert.equal(r.valores.status, "ativo");
});

test("obrigatórios: espécie, sexo, categoria, origem, data de entrada e local — mensagem por campo", () => {
  const e = erros({});
  for (const campo of ["especie", "sexo", "categoria", "origem", "dataEntrada", "localId"]) {
    assert.equal(typeof e[campo], "string", campo);
  }
  assert.match(e.especie, /espécie/i);
  assert.match(e.dataEntrada, /entrada/i);
});

test("espécie e sexo fora da lista são recusados", () => {
  assert.match(erros(ovino({ especie: "gato" })).especie, /bovino, ovino ou equino/);
  assert.match(erros(ovino({ sexo: "X" })).sexo, /macho|fêmea/i);
});

test("categoria precisa ser da espécie e do sexo", () => {
  assert.match(erros(ovino({ categoria: "vaca" })).categoria, /ovino/);
  assert.match(erros(ovino({ categoria: "cordeiro" })).categoria, /fêmea/);
  for (const [especie, lista] of Object.entries(CATEGORIAS)) {
    for (const c of lista) assert.ok(["M", "F"].includes(c.sexo), `${especie} ${c.valor}`);
  }
  assert.deepEqual(CATEGORIAS.equino.map((c) => c.valor), ["potro", "potra", "egua", "cavalo", "garanhao"]);
});

test("datas: inválida, entrada no futuro, nascimento depois da entrada", () => {
  assert.match(erros(ovino({ dataEntrada: "2026-02-30" })).dataEntrada, /data/i);
  assert.match(erros(ovino({ dataEntrada: "2026-12-03" })).dataEntrada, /futuro/);
  assert.match(erros(ovino({ nascimento: "2026-11-21" })).nascimento, /depois da (data de )?entrada/);
  assert.match(erros(ovino({ nascimento: "01/10/2026" })).nascimento, /data/i);
  assert.match(erros(ovino({ nascimento: null, nascimentoEstimado: true })).nascimento, /estimada/);
  assert.equal(validarAnimal(ovino({ nascimento: null }), ctx()).ok, true, "nascimento é opcional");
});

test("origem: nascimento, transferência ou outro; compra vai para a Entrada de animal (Parte 5)", () => {
  assert.match(erros(ovino({ origem: "compra" })).origem, /use a Entrada de animal \(Parte 5\)/);
  assert.match(erros(ovino({ origem: "inicial" })).origem, /nascimento, transferência ou outro/);
  assert.equal(validarAnimal(ovino({ origem: "outro" }), ctx()).ok, true);
  // Nascido na fazenda: nasce no dia em que entra.
  assert.match(erros(ovino({ origem: "nascimento" })).nascimento, /mesma data da entrada/);
  assert.equal(validarAnimal(ovino({ origem: "nascimento", nascimento: "2026-11-20" }), ctx()).ok, true);
});

test("peso de entrada: número maior que 0 e até 1.500 kg", () => {
  assert.match(erros(ovino({ pesoEntradaKg: 0 })).pesoEntradaKg, /maior que 0/);
  assert.match(erros(ovino({ pesoEntradaKg: -3 })).pesoEntradaKg, /maior que 0/);
  assert.match(erros(ovino({ pesoEntradaKg: 1500.1 })).pesoEntradaKg, /1\.500/);
  assert.match(erros(ovino({ pesoEntradaKg: "18,4" })).pesoEntradaKg, /número/);
  assert.equal(validarAnimal(ovino({ pesoEntradaKg: 1500 }), ctx()).ok, true);
  assert.equal(validarAnimal(ovino({ pesoEntradaKg: null }), ctx()).ok, true, "peso é opcional");
  assert.equal(validarAnimal(ovino({ pesoEntradaKg: 18.44 }), ctx()).valores.pesoEntradaKg, 18.4, "uma casa decimal");
});

test("lote da mesma espécie (ou sem lote); local existente e que não é depósito", () => {
  assert.match(erros(ovino({ loteId: 1 })).loteId, /bovinos/);
  assert.match(erros(ovino({ loteId: 99 })).loteId, /não existe/);
  assert.match(erros(ovino({ loteId: "3" })).loteId, /lote/i);
  assert.equal(validarAnimal(ovino({ loteId: null }), ctx()).ok, true);
  assert.match(erros(ovino({ localId: 99 })).localId, /não existe/);
  assert.match(erros(ovino({ localId: 6 })).localId, /depósito/);
});

test("brinco único e textos com tamanho máximo", () => {
  assert.match(erros(ovino({ brinco: "br-0001" })).brinco, /já está em uso/);
  assert.match(erros(ovino({ brinco: "BR 01;" })).brinco, /letras, números e hífen/);
  assert.match(erros(ovino({ brinco: "B".repeat(LIMITES.brinco + 1) })).brinco, /30/);
  assert.match(erros(ovino({ nome: "N".repeat(LIMITES.nome + 1) })).nome, /60/);
  assert.match(erros(ovino({ raca: "R".repeat(LIMITES.raca + 1) })).raca, /40/);
  assert.match(erros(ovino({ observacoes: "o".repeat(LIMITES.observacoes + 1) })).observacoes, /500/);
  assert.match(erros(ovino({ nome: 42 })).nome, /texto/);
  assert.equal(validarAnimal(ovino({ observacoes: "o".repeat(500) }), ctx()).ok, true);
});

test("pai e mãe: existem, mesma espécie, pai macho, mãe fêmea, nasceram antes", () => {
  assert.equal(validarAnimal(ovino({ paiCodigo: "OVI-018", maeCodigo: "OVI-016" }), ctx()).ok, true);
  assert.match(erros(ovino({ paiCodigo: "OVI-999" })).paiCodigo, /não encontrado/);
  assert.match(erros(ovino({ paiCodigo: "BOI-001" })).paiCodigo, /bovino/);
  assert.match(erros(ovino({ paiCodigo: "OVI-016" })).paiCodigo, /macho/);
  assert.match(erros(ovino({ maeCodigo: "OVI-018" })).maeCodigo, /fêmea/);
  assert.match(erros(ovino({ maeCodigo: "OVI-007", nascimento: "2025-11-01", dataEntrada: "2026-11-20" })).maeCodigo, /antes/);
  assert.match(erros(ovino({ paiCodigo: "OVI-018", nascimento: null })).nascimento, /genealogia/);
  assert.match(erros(ovino({ paiCodigo: "OVI-050" })).paiCodigo, /nascimento/);
});

test("campos que só existem na edição ou não são aceitos no cadastro", () => {
  assert.match(erros(ovino({ codigo: "OVI-123" })).codigo, /automaticamente/);
  assert.match(erros(ovino({ status: "morto" })).status, /ativo/);
  assert.match(erros(ovino({ cor: "branca" })).cor, /não reconhecido/);
});

// ---------- Edição ----------

// Forma "atual" = como o animal está no banco, já no formato do corpo da API.
const ATUAL = {
  id: 47,
  codigo: "OVI-007",
  especie: "ovino",
  sexo: "F",
  categoria: "borrega",
  raca: "Santa Inês x Dorper",
  brinco: "BR-0047",
  nome: null,
  nascimento: "2025-12-04",
  nascimentoEstimado: false,
  origem: "inicial",
  dataEntrada: "2026-08-14",
  loteId: 3,
  localId: 3,
  paiCodigo: "OVI-018",
  maeCodigo: "OVI-016",
  observacoes: null,
  status: "ativo",
  dataSaida: null,
  motivoSaida: null,
};
const ed = (extra = {}) => ctx({ modo: "editar", atual: { ...ATUAL, ...extra }, ultimaPesagem: "2026-11-24" });

test("edição: mudar só o nome passa e mantém o resto; brinco do próprio animal não conta como repetido", () => {
  const r = validarAnimal({ nome: "Mimosa" }, ed());
  assert.equal(r.ok, true, JSON.stringify(r.erros));
  assert.equal(r.valores.nome, "Mimosa");
  assert.equal(r.valores.raca, ATUAL.raca);
  const c = ed();
  c.brincoEmUso = (b, excetoId) => b === "BR-0047" && excetoId !== 47;
  assert.equal(validarAnimal({ brinco: "BR-0047" }, c).ok, true);
});

test("edição: código, espécie, origem, data de entrada, lote e local não mudam", () => {
  const e = erros(
    { codigo: "OVI-099", especie: "bovino", origem: "outro", dataEntrada: "2026-08-15", loteId: null, localId: 1 },
    ed(),
  );
  assert.match(e.codigo, /não pode ser alterado/);
  assert.match(e.especie, /não pode ser alterad/);
  assert.match(e.origem, /não pode ser alterad/);
  assert.match(e.dataEntrada, /não pode ser alterad/);
  assert.match(e.loteId, /Transferir/);
  assert.match(e.localId, /Transferir/);
  // Mandar o mesmo valor (o formulário inteiro) é aceito.
  const { id: _id, ...formulario } = ATUAL;
  assert.equal(validarAnimal({ ...formulario, nome: "Mimosa" }, ed()).ok, true);
  assert.match(erros({ id: 99 }, ed()).id, /não reconhecido/);
});

test("edição: peso de entrada só no cadastro", () => {
  assert.match(erros({ pesoEntradaKg: 30 }, ed()).pesoEntradaKg, /Parte 5/);
});

test("edição: morto ou baixado exigem data e motivo; data entre a última pesagem e hoje", () => {
  const e = erros({ status: "morto" }, ed());
  assert.match(e.dataSaida, /data/i);
  assert.match(e.motivoSaida, /motivo/i);
  assert.match(erros({ status: "baixado", dataSaida: "2026-12-03", motivoSaida: "Sumiu" }, ed()).dataSaida, /futuro/);
  assert.match(erros({ status: "morto", dataSaida: "2026-11-20", motivoSaida: "Picada de cobra" }, ed()).dataSaida, /pesagem/);
  assert.match(erros({ status: "morto", dataSaida: "2026-12-01", motivoSaida: "M".repeat(201) }, ed()).motivoSaida, /200/);
  const r = validarAnimal({ status: "morto", dataSaida: "2026-12-01", motivoSaida: "Picada de cobra" }, ed());
  assert.equal(r.ok, true, JSON.stringify(r.erros));
  assert.equal(r.valores.status, "morto");
});

test("edição: vendido só pela Venda; morto não volta a ativo; baixado pode voltar", () => {
  assert.match(erros({ status: "vendido", dataSaida: "2026-12-01", motivoSaida: "x" }, ed()).status, /Venda \(Parte 7\)/);
  const morto = ed({ status: "morto", dataSaida: "2026-12-01", motivoSaida: "Doença" });
  assert.match(erros({ status: "ativo" }, morto).status, /não volta/);
  assert.match(erros({ status: "baixado" }, morto).status, /não volta|morto/);
  const baixado = ed({ status: "baixado", dataSaida: "2026-12-01", motivoSaida: "Perdida" });
  const r = validarAnimal({ status: "ativo" }, baixado);
  assert.equal(r.ok, true, JSON.stringify(r.erros));
  assert.equal(r.valores.dataSaida, null, "volta a ativo limpa a saída");
  assert.equal(r.valores.motivoSaida, null);
  // Data e motivo de saída sem status de saída.
  assert.match(erros({ dataSaida: "2026-12-01" }, ed()).dataSaida, /morto ou baixado/);
  // Animal vendido: dá para corrigir o nome, mas não a data da venda nem o status.
  const vendido = ed({ status: "vendido", dataSaida: "2026-11-28", motivoSaida: null });
  assert.equal(validarAnimal({ nome: "Vendida" }, vendido).ok, true);
  assert.match(erros({ status: "ativo" }, vendido).status, /vendido/i);
  assert.match(erros({ dataSaida: "2026-11-27" }, vendido).dataSaida, /venda/i);
});

test("edição: genealogia — não é pai/mãe de si mesmo; nascimento antes dos filhos; sexo de quem tem filhos", () => {
  assert.match(erros({ maeCodigo: "OVI-007" }, ed()).maeCodigo, /próprio animal/);
  const comFilho = ed();
  comFilho.filhos = [{ codigo: "OVI-030", nascimento: "2026-11-01", papel: "mae" }];
  assert.match(erros({ nascimento: "2026-11-05", dataEntrada: ATUAL.dataEntrada }, { ...comFilho, atual: { ...comFilho.atual, dataEntrada: "2026-11-10" } }).nascimento, /OVI-030/);
  assert.match(erros({ sexo: "M", categoria: "borrego" }, comFilho).sexo, /mãe de OVI-030/);
});
