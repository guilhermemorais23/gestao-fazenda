import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ABAS_CONFIG,
  abasConfigDoPerfil,
  contagemIntegracoes,
  etiquetasDoPerfil,
  hrefAbaConfig,
  lerAbaConfig,
  nivelDoTexto,
  regrasDosAlertas,
  textoRegistros,
} from "../lib/configuracoes.ts";

const PERMISSOES = [
  { area: "Dashboard, animais, lotes, locais e pesagens", administrador: "Vê e altera tudo", campo: "Vê; registra pesagem e transferência" },
  { area: "Alertas e relatórios", administrador: "Todos", campo: "Sem os de dinheiro" },
  { area: "Financeiro, compras, vendas e equipe", administrador: "Vê e altera tudo", campo: "Sem acesso" },
];

test("abas: o Campo não recebe o Histórico; o Administrador recebe todas", () => {
  assert.equal(abasConfigDoPerfil("administrador").length, ABAS_CONFIG.length);
  assert.ok(!abasConfigDoPerfil("campo").some((a) => a.chave === "historico"));
  assert.equal(abasConfigDoPerfil("campo").length, ABAS_CONFIG.length - 1);
});

test("lerAbaConfig: valor desconhecido ou proibido volta para Fazenda", () => {
  assert.equal(lerAbaConfig(undefined, "administrador"), "fazenda");
  assert.equal(lerAbaConfig("xyz", "administrador"), "fazenda");
  assert.equal(lerAbaConfig(["integracoes"], "administrador"), "fazenda");
  assert.equal(lerAbaConfig("integracoes", "campo"), "integracoes");
  assert.equal(lerAbaConfig("historico", "administrador"), "historico");
  assert.equal(lerAbaConfig("historico", "campo"), "fazenda");
});

test("hrefAbaConfig: Fazenda é o endereço limpo", () => {
  assert.equal(hrefAbaConfig("fazenda"), "/configuracoes");
  assert.equal(hrefAbaConfig("demo"), "/configuracoes?aba=demo");
});

test("nivelDoTexto: total, parcial e sem acesso", () => {
  assert.equal(nivelDoTexto("Vê e altera tudo"), "total");
  assert.equal(nivelDoTexto("Todos"), "total");
  assert.equal(nivelDoTexto("Sem acesso"), "sem");
  assert.equal(nivelDoTexto("Vê e registra"), "parcial");
  assert.equal(nivelDoTexto("Sem os de dinheiro"), "parcial");
});

test("etiquetasDoPerfil: uma por área, com o texto do perfil", () => {
  const admin = etiquetasDoPerfil(PERMISSOES, "administrador");
  assert.deepEqual(
    admin.map((e) => e.nivel),
    ["total", "total", "total"],
  );
  const campo = etiquetasDoPerfil(PERMISSOES, "campo");
  assert.deepEqual(
    campo.map((e) => [e.texto, e.nivel]),
    [
      ["Vê; registra pesagem e transferência", "parcial"],
      ["Sem os de dinheiro", "parcial"],
      ["Sem acesso", "sem"],
    ],
  );
  assert.equal(campo[0].area, PERMISSOES[0].area);
});

test("contagemIntegracoes: nenhuma ligada na demo", () => {
  assert.deepEqual(contagemIntegracoes([{ situacao: "descoberta" }, { situacao: "futuro" }, { situacao: "futuro" }]), { ligadas: 0, descoberta: 1, futuro: 2 });
  assert.deepEqual(contagemIntegracoes([]), { ligadas: 0, descoberta: 0, futuro: 0 });
});

test("regrasDosAlertas: a regra em R$ só vai para o Administrador", () => {
  const regras = { limiteDespesaMesCentavos: 1500000, diasSemPesagem: 45 };
  const admin = regrasDosAlertas(regras, "administrador");
  const campo = regrasDosAlertas(regras, "campo");
  assert.equal(admin.length, campo.length + 1);
  assert.ok(admin.some((r) => r.assunto === "Despesas" && r.regra.includes("R$")));
  assert.ok(!campo.some((r) => r.regra.includes("R$") || r.assunto === "Despesas"));
  assert.ok(campo.some((r) => r.regra.includes("45 dias")));
});

test("textoRegistros: singular e milhar", () => {
  assert.equal(textoRegistros(1), "1 registro");
  assert.equal(textoRegistros(0), "0 registros");
  assert.equal(textoRegistros(1234), "1.234 registros");
});
