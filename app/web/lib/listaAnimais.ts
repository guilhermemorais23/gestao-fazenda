// Lista de Animais (visual da imagem aprovada): cores de categoria e do avatar, ordenação pelo
// cabeçalho, seleção de linhas, ações do "⋯" por perfil e CSV da lista. Funções puras, testadas no Node.
import { FILTROS_ANIMAIS_PADRAO, ROTULO_ESPECIE, ROTULO_SEXO, ROTULO_STATUS, queryDosFiltros, rotuloCategoria } from "./animais.ts";
import type { FiltrosAnimais, OrdemAnimais } from "./animais.ts";
import { hrefNovaVenda } from "./financeiro.ts";
import { hrefRegistrarPesagem } from "./pesagens.ts";
import { LIMITE_ANIMAIS, hrefTransferir } from "./transferencia.ts";
import type { AnimalDaLista, Especie, StatusAnimal } from "./tipos.ts";

// ---------- Cores ----------

/** Tons suaves das etiquetas de categoria (classes .cat-<tom> no globals.css). */
export const TONS_CATEGORIA = ["azul", "laranja", "roxo", "rosa", "agua", "amarelo", "ardosia", "verde"] as const;
export type TomCategoria = (typeof TONS_CATEGORIA)[number];

// Fixas por categoria: jovem macho azul, jovem fêmea rosa, recria amarelo/água, engorda
// laranja, matriz roxo e reprodutor ardósia. Sempre a mesma cor para a mesma categoria.
const TOM_FIXO: Record<string, TomCategoria> = {
  bezerro: "azul", bezerra: "rosa", garrote: "amarelo", novilha: "agua", boi: "laranja", vaca: "roxo", touro: "ardosia",
  cordeiro: "azul", cordeira: "rosa", borrego: "amarelo", borrega: "agua", ovelha: "roxo", carneiro: "ardosia",
  potro: "azul", potra: "rosa", egua: "roxo", cavalo: "laranja", garanhao: "ardosia",
};

/** Número estável de um texto (FNV-1a de 32 bits). */
export function hashTexto(t: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Tom da etiqueta de uma categoria; categoria criada pelo usuário ganha um tom estável pelo nome. */
export function tomCategoria(categoria: string | null | undefined): TomCategoria {
  if (!categoria) return "ardosia";
  if (Object.hasOwn(TOM_FIXO, categoria)) return TOM_FIXO[categoria];
  return TONS_CATEGORIA[hashTexto(categoria) % TONS_CATEGORIA.length];
}

export type CoresAvatar = { fundo: string; pelagem: string; detalhe: string };

const FUNDO_ESPECIE: Record<Especie, string> = { bovino: "#fbeee0", ovino: "#e8f0fa", equino: "#f1ebe3" };

// Pelagem típica das raças da demo (aproximada). Raça desconhecida usa um tom estável da espécie.
const PELAGEM_RACA: Record<string, { pelagem: string; detalhe: string }> = {
  nelore: { pelagem: "#ece6da", detalhe: "#a99f90" },
  "angus x nelore": { pelagem: "#5a504a", detalhe: "#2d2724" },
  angus: { pelagem: "#3a3431", detalhe: "#1e1a18" },
  hereford: { pelagem: "#9a4b2b", detalhe: "#f1e7da" },
  "santa ines": { pelagem: "#6b4a36", detalhe: "#3e2a1e" },
  dorper: { pelagem: "#f2ede2", detalhe: "#2f2b29" },
  "santa ines x dorper": { pelagem: "#9a7a5e", detalhe: "#4a3626" },
  "quarto de milha": { pelagem: "#b0623a", detalhe: "#5e2e17" },
  crioulo: { pelagem: "#c9a46b", detalhe: "#5b4426" },
  "mangalarga marchador": { pelagem: "#7b5a44", detalhe: "#2e2018" },
};

const PELAGENS_ESPECIE: Record<Especie, { pelagem: string; detalhe: string }[]> = {
  bovino: [
    { pelagem: "#e6dccb", detalhe: "#9c8f7a" },
    { pelagem: "#8a5a3c", detalhe: "#43291a" },
    { pelagem: "#4c4541", detalhe: "#221d1a" },
  ],
  ovino: [
    { pelagem: "#f1ece1", detalhe: "#6d5a48" },
    { pelagem: "#cdb79b", detalhe: "#5a4532" },
    { pelagem: "#7a5c45", detalhe: "#3a2a1e" },
  ],
  equino: [
    { pelagem: "#a8643d", detalhe: "#4d2a16" },
    { pelagem: "#6e4e3a", detalhe: "#2a1c14" },
    { pelagem: "#cfc4b6", detalhe: "#6a5f53" },
  ],
};

/** "Santa Inês" -> "santa ines": minúsculas, sem acento e com espaços simples. */
export function normalizarTexto(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Cores do avatar ilustrado: fundo pela espécie, pelagem pela raça (ou estável pela raça/código). */
export function coresAvatar(especie: Especie, raca: string | null, codigo = ""): CoresAvatar {
  const fundo = FUNDO_ESPECIE[especie] ?? "#eef3ec";
  const chave = raca ? normalizarTexto(raca) : "";
  if (chave && Object.hasOwn(PELAGEM_RACA, chave)) return { fundo, ...PELAGEM_RACA[chave] };
  const lista = PELAGENS_ESPECIE[especie] ?? PELAGENS_ESPECIE.bovino;
  return { fundo, ...lista[hashTexto(chave || codigo) % lista.length] };
}

/** Classe do status na lista: ativo verde, vendido cinza, morto cinza-escuro, baixado âmbar. */
export function tomStatus(status: StatusAnimal): "verde" | "cinza" | "escuro" | "ambar" {
  if (status === "ativo") return "verde";
  if (status === "vendido") return "cinza";
  if (status === "morto") return "escuro";
  return "ambar";
}

// ---------- Ordenação pelo cabeçalho ----------

/** Colunas que ordenam: Animal (código) e Peso atual. A 1ª vez do peso é do mais pesado. */
export function filtrosOrdenados(f: FiltrosAnimais, ordem: OrdemAnimais): FiltrosAnimais {
  if (f.ordem === ordem) return { ...f, ordem, dir: f.dir === "asc" ? "desc" : "asc" };
  return { ...f, ordem, dir: ordem === "codigo" ? "asc" : "desc" };
}

export function hrefOrdenar(f: FiltrosAnimais, ordem: OrdemAnimais): string {
  return `/animais${queryDosFiltros(filtrosOrdenados(f, ordem))}`;
}

export function ariaSort(f: FiltrosAnimais, ordem: OrdemAnimais): "ascending" | "descending" | undefined {
  if (f.ordem !== ordem) return undefined;
  return f.dir === "asc" ? "ascending" : "descending";
}

/** Algum filtro além da ordenação? (mostra o "Limpar filtros" ativo). */
export function temFiltro(f: FiltrosAnimais): boolean {
  return queryDosFiltros({ ...f, ordem: FILTROS_ANIMAIS_PADRAO.ordem, dir: FILTROS_ANIMAIS_PADRAO.dir }) !== "";
}

/** Quantos filtros do "Mais filtros" (sexo, local, ordem diferente do padrão) estão ligados. */
export function contarMaisFiltros(f: FiltrosAnimais): number {
  const ordem = f.ordem !== FILTROS_ANIMAIS_PADRAO.ordem || f.dir !== FILTROS_ANIMAIS_PADRAO.dir;
  return (f.sexo ? 1 : 0) + (f.local !== null ? 1 : 0) + (ordem ? 1 : 0);
}

// ---------- Seleção ----------

export type Selecionado = Pick<AnimalDaLista, "codigo" | "status">;

/** Marca ou desmarca um animal, mantendo a ordem em que foram marcados. */
export function alternarSelecao<T extends Selecionado>(sel: readonly T[], a: T): T[] {
  return sel.some((s) => s.codigo === a.codigo) ? sel.filter((s) => s.codigo !== a.codigo) : [...sel, a];
}

export type EstadoPagina = "todos" | "alguns" | "nenhum";

/** Situação da caixa "marcar todos da página". */
export function estadoPagina(sel: readonly Selecionado[], pagina: readonly Selecionado[]): EstadoPagina {
  if (pagina.length === 0) return "nenhum";
  const n = pagina.filter((a) => sel.some((s) => s.codigo === a.codigo)).length;
  return n === 0 ? "nenhum" : n === pagina.length ? "todos" : "alguns";
}

/** "Marcar todos da página": com todos marcados, desmarca a página; senão, marca o que falta. */
export function marcarPagina<T extends Selecionado>(sel: readonly T[], pagina: readonly T[]): T[] {
  if (estadoPagina(sel, pagina) === "todos") return sel.filter((s) => !pagina.some((a) => a.codigo === s.codigo));
  return [...sel, ...pagina.filter((a) => !sel.some((s) => s.codigo === a.codigo))];
}

export function textoSelecionados(n: number): string {
  return `${n} ${n === 1 ? "selecionado" : "selecionados"}`;
}

// ---------- Perfil e ações ----------

export type Perfil = "administrador" | "campo";

/** Perfil da sessão; sem login (demo sem autenticação) é o administrador, como na API. */
export function perfilDaSessao(s: { login: boolean; usuario: { perfil: string } } | null): Perfil {
  return s?.login && s.usuario.perfil !== "administrador" ? "campo" : "administrador";
}

export type ChaveAcao = "ficha" | "pesagem" | "manejo" | "transferir" | "vender";
export type AcaoAnimal = { chave: ChaveAcao; rotulo: string; href: string };

const ficha = (codigo: string) => `/animais/${encodeURIComponent(codigo)}`;

/**
 * Itens do "⋯" de um animal. Pesagem, manejo, transferência e venda só para animal ativo.
 * Vender é só do administrador (a API recusa /api/vendas para o Campo); transferir, pesar e
 * registrar manejo o Campo também faz (podeAcessar na API).
 */
export function acoesDoAnimal(a: Selecionado, perfil: Perfil): AcaoAnimal[] {
  const acoes: AcaoAnimal[] = [{ chave: "ficha", rotulo: "Ver ficha", href: ficha(a.codigo) }];
  if (a.status !== "ativo") return acoes;
  acoes.push(
    { chave: "pesagem", rotulo: "Registrar pesagem", href: hrefRegistrarPesagem(a.codigo) },
    { chave: "manejo", rotulo: "Registrar manejo", href: `/manejo/sanidade/novo?animal=${encodeURIComponent(a.codigo)}` },
    { chave: "transferir", rotulo: "Transferir", href: hrefTransferir([a.codigo]) },
  );
  if (perfil === "administrador") acoes.push({ chave: "vender", rotulo: "Vender", href: hrefNovaVenda([a.codigo]) });
  return acoes;
}

export type AcoesSelecao = {
  /** Animais ativos marcados (os únicos que podem ser transferidos ou vendidos), até 200. */
  ativos: string[];
  /** Marcados que não estão ativos (vendidos, mortos, baixados): ficam fora de Transferir/Vender. */
  foraDasAcoes: number;
  transferir: string | null;
  vender: string | null;
};

/** Barra "N selecionados": endereços das telas que já aceitam vários animais (?animais=A,B). */
export function acoesDaSelecao(sel: readonly Selecionado[], perfil: Perfil): AcoesSelecao {
  const ativos = sel.filter((s) => s.status === "ativo").map((s) => s.codigo).slice(0, LIMITE_ANIMAIS);
  const foraDasAcoes = sel.filter((s) => s.status !== "ativo").length;
  return {
    ativos,
    foraDasAcoes,
    transferir: ativos.length ? hrefTransferir(ativos) : null,
    vender: ativos.length && perfil === "administrador" ? hrefNovaVenda(ativos) : null,
  };
}

// ---------- CSV da lista ----------

const PERIGOSO = /^[=+\-@\t\r]/;

/** Célula do CSV (";", Excel em português): aspas quando precisa e apóstrofo antes de fórmula. */
export function celulaCsv(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  let t = typeof v === "number" ? String(v).replace(".", ",") : String(v);
  if (typeof v !== "number" && PERIGOSO.test(t)) t = `'${t}`;
  return /[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
}

const COLUNAS_CSV = [
  "Código", "Brinco", "Nome", "Espécie", "Raça", "Sexo", "Categoria", "Lote", "Local", "Status",
  "Peso atual (kg)", "GMD (kg/dia)", "Última pesagem", "Entrada",
] as const;

const dataBR = (iso: string | null) => {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};

/** CSV dos animais (UTF-8 com BOM, ";" e vírgula decimal). Sem nenhum valor em R$. */
export function csvAnimais(itens: readonly AnimalDaLista[]): string {
  const linhas = itens.map((a) =>
    [
      a.codigo,
      a.brinco,
      a.nome,
      ROTULO_ESPECIE[a.especie] ?? a.especie,
      a.raca,
      ROTULO_SEXO[a.sexo] ?? a.sexo,
      rotuloCategoria(a.categoria),
      a.loteNome ?? "Sem lote",
      a.localNome,
      ROTULO_STATUS[a.status] ?? a.status,
      a.pesoAtualKg,
      typeof a.gmdKgDia === "number" && Number.isFinite(a.gmdKgDia) ? Number(a.gmdKgDia.toFixed(3)) : null,
      dataBR(a.dataUltimaPesagem),
      dataBR(a.dataEntrada),
    ]
      .map(celulaCsv)
      .join(";"),
  );
  return `﻿${[COLUNAS_CSV.map(celulaCsv).join(";"), ...linhas].join("\r\n")}\r\n`;
}

/** "animais-2026-11-30.csv" ou "animais-selecionados-2026-11-30.csv". */
export function nomeArquivoCsv(hoje: string, selecionados = false): string {
  return `animais${selecionados ? "-selecionados" : ""}-${hoje}.csv`;
}
