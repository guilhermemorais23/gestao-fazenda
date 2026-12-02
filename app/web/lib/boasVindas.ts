// Parte 11 (D12, D13): boas-vindas das telas vazias da fazenda do cliente. Puro (testado no Node).
// A regra de "tela vazia" usa só as contagens de /api/inicio; em modo demonstração nunca há
// boas-vindas, e com filtro na URL é a mensagem de "nada encontrado" de sempre.

import type { ContagensInicio, Inicio, Perfil } from "./tipos.ts";

export type TelaBoasVindas = "visao" | "animais" | "lotes" | "pesagens" | "estoque" | "financeiro";
export type Passo = { texto: string; href: string | null; rotuloLink: string | null };
export type Botao = { rotulo: string; href: string };
export type TextoTela = { nome: string; oQueFaz: string; botao: Botao; passos: [Passo, Passo, Passo] };

const passo = (texto: string, href: string | null = null, rotuloLink: string | null = null): Passo => ({ texto, href, rotuloLink });

const CADASTRAR_ANIMAL: Botao = { rotulo: "Cadastrar primeiro animal", href: "/animais/novo" };

export const TEXTOS: Record<TelaBoasVindas, TextoTela> = {
  visao: {
    nome: "Visão geral",
    oQueFaz: "A Visão geral resume o rebanho, o peso, o estoque e o dinheiro da fazenda. Ela se preenche sozinha conforme você cadastra.",
    botao: CADASTRAR_ANIMAL,
    passos: [
      passo("Cadastre um local: pasto, piquete, curral ou confinamento.", "/locais/novo", "Cadastrar local"),
      passo("Crie um lote para agrupar os animais.", "/lotes/novo", "Criar lote"),
      passo("Cadastre os animais um a um ou dê entrada em grupo.", "/animais/entrada", "Dar entrada em grupo"),
    ],
  },
  animais: {
    nome: "Animais",
    oQueFaz: "Aqui fica o rebanho: cada animal com a ficha, o peso, o lote e a linha do tempo.",
    botao: CADASTRAR_ANIMAL,
    passos: [
      passo("Cadastre os animais um a um.", "/animais/novo", "Cadastrar animal"),
      passo("Ou dê entrada em grupo, como numa compra.", "/animais/entrada", "Dar entrada em grupo"),
      passo("Ou importe uma planilha com o rebanho.", "/animais/importar", "Importar planilha"),
    ],
  },
  lotes: {
    nome: "Lotes",
    oQueFaz: "Os lotes agrupam os animais por objetivo, com peso médio, GMD e custo de cada grupo.",
    botao: { rotulo: "Criar primeiro lote", href: "/lotes/novo" },
    passos: [
      passo("Cadastre os locais onde os animais ficam.", "/locais/novo", "Cadastrar local"),
      passo("Crie o lote e escolha o local dele.", "/lotes/novo", "Criar lote"),
      passo("Transfira os animais para o lote.", "/animais/transferir", "Transferir animais"),
    ],
  },
  pesagens: {
    nome: "Pesagens",
    oQueFaz: "As pesagens mostram a evolução de peso de cada animal e o ganho médio diário (GMD).",
    botao: { rotulo: "Registrar primeira pesagem", href: "/pesagens/registrar" },
    passos: [
      passo("Tenha os animais cadastrados.", "/animais", "Ver animais"),
      passo("Pese os animais e registre o peso.", "/pesagens/registrar", "Registrar pesagem"),
      passo("O GMD aparece a partir da 2ª pesagem de cada animal."),
    ],
  },
  estoque: {
    nome: "Estoque",
    oQueFaz: "O estoque controla ração, suplementos e insumos: o saldo, o valor e o custo por lote.",
    botao: { rotulo: "Cadastrar primeiro produto", href: "/estoque/produtos/novo" },
    passos: [
      passo("Cadastre o produto.", "/estoque/produtos/novo", "Cadastrar produto"),
      passo("Registre a entrada (compra) do produto.", "/estoque/entrada", "Registrar entrada"),
      passo("Registre o consumo por lote.", "/estoque/consumo", "Registrar consumo"),
    ],
  },
  financeiro: {
    nome: "Financeiro",
    oQueFaz: "O financeiro junta receitas e despesas da fazenda e mostra o resultado do período.",
    botao: { rotulo: "Lançar primeira receita ou despesa", href: "/financeiro/novo" },
    passos: [
      passo("Lance as despesas da fazenda.", "/financeiro/novo", "Lançar despesa"),
      passo("Registre as compras e as vendas de animais.", "/vendas/nova", "Registrar venda"),
      passo("Acompanhe o resultado no painel do Financeiro."),
    ],
  },
};

/**
 * Páginas em que o perfil Campo não pode cadastrar (a página manda para "Sem acesso" e a API recusa).
 * O teste confere com o código: toda página com exigirAdministrador() usada aqui está na lista.
 */
export const ROTAS_SO_ADMIN: readonly string[] = [
  "/animais/novo",
  "/animais/entrada",
  "/animais/importar",
  "/lotes/novo",
  "/locais/novo",
  "/estoque/produtos/novo",
  "/estoque/entrada",
  "/financeiro/novo",
  "/vendas/nova",
];

export const SEM_PERMISSAO = "Peça ao administrador para fazer o primeiro cadastro.";

const podeAbrir = (perfil: Perfil, href: string) => perfil === "administrador" || !ROTAS_SO_ADMIN.includes(href);

/** Zero conta como vazio; null (contagem de dinheiro escondida do Campo) não atrapalha a Visão geral. */
const zero = (n: number | null) => n === 0;
const zeroOuOculto = (n: number | null) => n === 0 || n === null;

/** D12: quando a tela conta como vazia. Com filtro na URL nunca é boas-vindas. */
export function telaVazia(tela: TelaBoasVindas, c: ContagensInicio, temFiltro: boolean): boolean {
  if (temFiltro) return false;
  switch (tela) {
    case "visao":
      return zero(c.animais) && zero(c.lotes) && zero(c.produtos) && zeroOuOculto(c.lancamentos);
    case "animais":
      return zero(c.animais);
    case "lotes":
      return zero(c.lotes);
    case "pesagens":
      return zero(c.pesagens);
    case "estoque":
      return zero(c.produtos);
    case "financeiro":
      return zero(c.lancamentos);
  }
}

/** Mostra boas-vindas só na fazenda do cliente; sem /api/inicio (API fora) mostra a tela de sempre. */
export function mostrarBoasVindas(tela: TelaBoasVindas, inicio: Inicio | null, temFiltro: boolean): boolean {
  return !!inicio && inicio.modo === "cliente" && telaVazia(tela, inicio.contagens, temFiltro);
}

/** Botão de começar; null quando o perfil não pode cadastrar (a tela mostra SEM_PERMISSAO). */
export function botaoComecar(tela: TelaBoasVindas, perfil: Perfil, c: ContagensInicio): Botao | null {
  // Pesagens sem animais: primeiro é preciso cadastrar o animal.
  const botao = tela === "pesagens" && c.animais === 0 ? CADASTRAR_ANIMAL : TEXTOS[tela].botao;
  return podeAbrir(perfil, botao.href) ? botao : null;
}

/** Os 3 passos; para o Campo o link some onde ele não pode cadastrar (o texto fica). */
export function passosDaTela(tela: TelaBoasVindas, perfil: Perfil): Passo[] {
  return TEXTOS[tela].passos.map((p) => (p.href && !podeAbrir(perfil, p.href) ? { ...p, href: null, rotuloLink: null } : p));
}

/**
 * Há filtro na URL? Parâmetros que só paginam, ordenam ou avisam que algo foi salvo não contam.
 * Valor vazio também não conta.
 */
const NAO_FILTRAM = new Set(["pagina", "por", "ordem", "salvo", "aba"]);
export function temFiltroNaUrl(params: Record<string, string | string[] | undefined>): boolean {
  return Object.entries(params).some(([k, v]) => !NAO_FILTRAM.has(k) && (Array.isArray(v) ? v.some((x) => x !== "") : v !== undefined && v !== ""));
}

// ---------- Vazio simples (D13): as outras telas ----------

export type TelaSimples = "manejo" | "sanidade" | "reproducao" | "alimentacao" | "atividades" | "alertas" | "locais" | "equipe" | "compras" | "vendas" | "relatorios";

/** Cada tela olha a contagem que a alimenta (reprodução e alertas só existem com animais/estoque/tarefas). */
export function vazioSimples(tela: TelaSimples, c: ContagensInicio): boolean {
  switch (tela) {
    case "manejo":
      return zero(c.manejos) && zero(c.tarefas) && zero(c.animais);
    case "sanidade":
      return zero(c.manejos);
    case "reproducao":
      return zero(c.animais);
    case "alimentacao":
      return zero(c.produtos);
    case "atividades":
      return zero(c.tarefas);
    case "alertas":
      return zero(c.animais) && zero(c.produtos) && zero(c.tarefas);
    case "locais":
      return zero(c.locais);
    case "equipe":
      return zero(c.funcionarios);
    case "compras":
      return zero(c.lancamentos);
    case "vendas":
      return zero(c.vendas);
    case "relatorios":
      return zero(c.animais) && zero(c.produtos) && zeroOuOculto(c.lancamentos);
  }
}

export function mostrarVazioSimples(tela: TelaSimples, inicio: Inicio | null): boolean {
  return !!inicio && inicio.modo === "cliente" && vazioSimples(tela, inicio.contagens);
}
