// Menu lateral da demo: uma fonte só para o menu, as páginas "Em construção"
// e o 404 (endereço fora desta lista não existe).
// TypeScript apagável: roda direto no Node nos testes (sem enum/namespace).

import type { NomeIcone } from "./painel.ts";

export type ItemMenu = {
  rotulo: string;
  href: string;
  /** Parte do plano em que o item ganha tela própria. */
  parte: number;
  /** Uma frase do que a tela vai ter (mostrada na página "Em construção"). */
  resumo: string;
  /** Ícone de traço (só nos itens de primeiro nível). */
  icone?: NomeIcone;
  /** Item com filhos é um grupo que abre e fecha: não tem página própria (o href só identifica). */
  filhos?: ItemMenu[];
};

// Visual novo (moldura verde-escura): 9 itens de primeiro nível, como na imagem aprovada.
// O que não cabe neles entra nos grupos Manejo e Financeiro; nenhum item antigo some.
export const MENU: ItemMenu[] = [
  { rotulo: "Visão geral", href: "/", parte: 1, icone: "inicio", resumo: "Visão geral do rebanho, do estoque e do financeiro." },
  { rotulo: "Animais", href: "/animais", parte: 3, icone: "rebanho", resumo: "Lista de animais, cadastro e ficha individual com linha do tempo." },
  { rotulo: "Lotes", href: "/lotes", parte: 4, icone: "lote", resumo: "Lotes e grupos de animais, com transferência entre eles." },
  { rotulo: "Pesagens", href: "/pesagens", parte: 5, icone: "pesagem", resumo: "Pesagem manual, evolução de peso e ganho médio diário." },
  { rotulo: "Estoque", href: "/estoque", parte: 6, icone: "estoque", resumo: "Entradas, consumo e saldo de ração, suplementos e insumos." },
  {
    rotulo: "Manejo",
    href: "/manejo",
    parte: 6,
    icone: "manejo",
    resumo: "Alimentação, sanidade, reprodução e atividades do dia a dia.",
    filhos: [
      // Home do manejo (agenda do mês): o 1º subitem leva o grupo Manejo para /manejo.
      { rotulo: "Agenda", href: "/manejo", parte: 8, resumo: "Calendário do mês com as atividades, manejos e partos previstos." },
      { rotulo: "Alimentação", href: "/manejo/alimentacao", parte: 6, resumo: "Fornecimento de ração e suplemento por lote, com custo." },
      { rotulo: "Sanidade", href: "/manejo/sanidade", parte: 8, resumo: "Vacinas, vermifugações e tratamentos de cada animal." },
      { rotulo: "Reprodução", href: "/manejo/reproducao", parte: 8, resumo: "Coberturas, prenhezes, previsão de parto e genealogia." },
      { rotulo: "Atividades", href: "/manejo/atividades", parte: 8, resumo: "Tarefas da equipe e registro do que foi feito no campo." },
      { rotulo: "Alertas", href: "/alertas", parte: 8, resumo: "Avisos de vacina, pesagem pendente, estoque baixo e parto previsto." },
      { rotulo: "Locais", href: "/locais", parte: 4, resumo: "Pastos, piquetes, currais e confinamento da fazenda." },
      { rotulo: "Equipe", href: "/equipe", parte: 8, resumo: "Funcionários, funções e atividades de cada um." },
    ],
  },
  {
    rotulo: "Financeiro",
    href: "/financeiro",
    parte: 7,
    icone: "dinheiro",
    resumo: "Receitas, despesas, compras e vendas.",
    filhos: [
      { rotulo: "Lançamentos", href: "/financeiro", parte: 7, resumo: "Receitas, despesas e resultado simplificado do período." },
      { rotulo: "Compras", href: "/compras", parte: 7, resumo: "Compras de insumos e animais, com fornecedores." },
      { rotulo: "Vendas", href: "/vendas", parte: 7, resumo: "Venda e saída de animais, sem contar o valor duas vezes." },
    ],
  },
  { rotulo: "Relatórios", href: "/relatorios", parte: 8, icone: "relatorio", resumo: "Relatórios do rebanho, do estoque e do financeiro para exportar." },
  { rotulo: "Configurações", href: "/configuracoes", parte: 9, icone: "configuracoes", resumo: "Dados da fazenda e integrações com balança, RFID e uso offline." },
];

/** Páginas que já têm tela própria (não passam pela página "Em construção"). */
export const PAGINAS_PRONTAS: readonly string[] = ["/", "/animais", "/lotes", "/pesagens", "/locais", "/estoque", "/manejo", "/manejo/alimentacao", "/financeiro", "/compras", "/vendas", "/manejo/sanidade", "/manejo/reproducao", "/manejo/atividades", "/equipe", "/relatorios", "/alertas", "/configuracoes"];

/** Parte 8 (D4): o perfil Campo não vê estas telas (a API também recusa). */
export const SO_ADMINISTRADOR: readonly string[] = ["/financeiro", "/compras", "/vendas", "/equipe"];

/** Menu do perfil logado: o Campo não vê o que é de dinheiro e cadastro de equipe (grupo vazio some). */
export function menuDoPerfil(perfil: string | null): ItemMenu[] {
  if (perfil !== "campo") return MENU;
  const filtrar = (itens: ItemMenu[]): ItemMenu[] =>
    itens.flatMap((item) => {
      if (item.filhos) {
        const filhos = filtrar(item.filhos);
        return filhos.length ? [{ ...item, filhos }] : [];
      }
      return SO_ADMINISTRADOR.includes(item.href) ? [] : [item];
    });
  return filtrar(MENU);
}

/**
 * O link é a página aberta (ou uma página dentro dela: /animais/BOI-001 acende "Animais").
 * Página com outras do menu dentro dela (a Agenda, /manejo) não acende junto com elas.
 */
export function linkAtivo(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  return !folhasDoMenu().some((f) => f.href.startsWith(`${href}/`) && (pathname === f.href || pathname.startsWith(`${f.href}/`)));
}

/** O grupo tem a página aberta: começa aberto e com o destaque. */
export function grupoAtivo(item: ItemMenu, pathname: string): boolean {
  return (item.filhos ?? []).some((f) => linkAtivo(f.href, pathname));
}

/** Todas as páginas do menu (folhas), sem os títulos de grupo. */
export function folhasDoMenu(itens: ItemMenu[] = MENU): ItemMenu[] {
  return itens.flatMap((item) => (item.filhos ? folhasDoMenu(item.filhos) : [item]));
}

/** "Marina Alves (fictícia)" -> "Marina Alves". */
export function nomeSemNota(nome: string): string {
  return nome.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

/** Iniciais do avatar: "Marina Alves (fictícia)" -> "MA"; "João" -> "J"; vazio -> "?". */
export function iniciais(nome: string): string {
  const partes = nomeSemNota(nome).split(" ").filter(Boolean);
  if (!partes.length) return "?";
  const letras = partes.length === 1 ? [partes[0]] : [partes[0], partes[partes.length - 1]];
  return letras.map((p) => p[0].toUpperCase()).join("");
}

/** Para onde voltar depois do login: só caminho interno ("/x"), nunca "//site" nem "/login". */
export function destinoDoLogin(v: unknown): string {
  const t = typeof v === "string" ? v : "";
  return /^\/(?!\/)[\w\-/?=&.%,]*$/.test(t) && !t.startsWith("/login") && !t.startsWith("/api") && t.length <= 200 ? t : "/";
}

export type RotaEmConstrucao = { slug: string[]; rotulo: string; parte: number; resumo: string };

/** Todas as páginas do menu que ainda não têm tela própria (tudo menos as PAGINAS_PRONTAS). */
export function rotasEmConstrucao(): RotaEmConstrucao[] {
  return folhasDoMenu(MENU)
    .filter((item) => !PAGINAS_PRONTAS.includes(item.href))
    .map(({ href, rotulo, parte, resumo }) => ({ slug: href.slice(1).split("/"), rotulo, parte, resumo }));
}

export function encontrarPorSlug(slug: string[]): { rotulo: string; parte: number; resumo: string } | null {
  const caminho = slug.join("/");
  const rota = rotasEmConstrucao().find((r) => r.slug.join("/") === caminho);
  return rota ? { rotulo: rota.rotulo, parte: rota.parte, resumo: rota.resumo } : null;
}

/** "0.1.0" -> "v0.1.0 · Parte 1". O número do meio da versão é a parte entregue. */
export function rotuloVersao(versao: string): string {
  const parte = Number(versao.split(".")[1]);
  return `v${versao} · Parte ${parte}`;
}
