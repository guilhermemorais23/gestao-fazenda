// Visão geral (visual da imagem aprovada em 30/11): funções puras, testadas no Node.
// Só leem o que a API do Dashboard devolve; os números não mudam, só a forma de mostrar.
import { mesCurto, moeda, numero, prazo } from "./formato.ts";
import type { Alerta, Dashboard, Especie, PontoFinanceiroTopo } from "./tipos.ts";

/** Nomes dos ícones de components/Icone.tsx (o tipo mora aqui para as libs puras usarem). */
export type NomeIcone =
  | "rebanho"
  | "bovino"
  | "ovino"
  | "equino"
  | "peso"
  | "estoque"
  | "dinheiro"
  | "alerta"
  | "calendario"
  | "olho"
  | "lapis"
  | "mais"
  | "download"
  | "pesagem"
  | "manejo"
  | "lote"
  | "consumo"
  | "tarefa"
  | "confinamento"
  | "inicio"
  | "relatorio"
  | "configuracoes"
  | "ajuda"
  | "suporte"
  | "busca"
  | "sino"
  | "seta-baixo"
  | "menu"
  | "seringa"
  | "colinas"
  | "sair"
  | "fechar"
  | "upload"
  | "reticencias"
  | "atualizar"
  | "filtro";

const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

// ---------- Saudação ----------

const HORA_BRASILIA = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" });

/** "Marina Alves (fictícia)" -> "Marina". Sem nome (ou só parênteses) -> null. */
export function primeiroNome(nome: string | null | undefined): string | null {
  const limpo = (nome ?? "").replace(/\([^)]*\)/g, " ").trim();
  return limpo ? limpo.split(/\s+/)[0] : null;
}

/** D9: "Bom dia" (5h–11h59), "Boa tarde" (12h–17h59), "Boa noite" (o resto), pela hora de Brasília. */
export function saudacao(agora: Date, nome: string | null): string {
  const hora = Number(HORA_BRASILIA.format(agora)) % 24;
  const parte = hora >= 5 && hora < 12 ? "Bom dia" : hora >= 12 && hora < 18 ? "Boa tarde" : "Boa noite";
  const quem = primeiroNome(nome);
  return quem ? `${parte}, ${quem}!` : `${parte}!`;
}

// ---------- Pílula de variação ----------

export type Variacao = { sinal: "alta" | "baixa" | "estavel"; seta: string; texto: string; leitura: string };

/** % com 1 casa e vírgula, sem ",0": 4.56 -> "4,6", 737.5 -> "737,5", 12 -> "12". */
function pctTexto(v: number): string {
  const r = Math.round(Math.abs(v) * 10) / 10;
  const [int, frac] = String(r).split(".");
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}${frac ? `,${frac}` : ""}%`;
}

/** Pílula "↑ 4,6%" (verde), "↓ 2,1%" (vermelha) ou "0%". null/NaN = sem base para comparar: sem pílula. */
export function variacao(pct: number | null | undefined): Variacao | null {
  if (typeof pct !== "number" || !Number.isFinite(pct)) return null;
  const texto = pctTexto(pct);
  if (texto === "0%") return { sinal: "estavel", seta: "→", texto, leitura: "Sem variação em relação ao período anterior" };
  return pct > 0
    ? { sinal: "alta", seta: "↑", texto, leitura: `Alta de ${texto} em relação ao período anterior` }
    : { sinal: "baixa", seta: "↓", texto, leitura: `Queda de ${texto} em relação ao período anterior` };
}

// ---------- 4 cards do topo ----------

/** "R$ 8.420" (reais inteiros, para o card); negativo "−R$ 1.200". */
export function reaisInteiros(centavos: number): string {
  return moeda(Math.round(centavos / 100) * 100).replace(/,\d{2}$/, "");
}

export type CardResumo = {
  chave: "rebanho" | "estoque" | "financeiro" | "confinamento" | "tarefas";
  titulo: string;
  icone: NomeIcone;
  tom: "verde" | "laranja" | "azul" | "amarelo";
  /** null = sem dado: a tela mostra o traço. */
  valor: string | null;
  negativo?: boolean;
  variacao: Variacao | null;
  href: string;
};

/**
 * Rebanho, Estoque, Financeiro (Confinamento para o Campo) e Tarefas. Os valores vêm do `topo`;
 * sem ele (API antiga), dos cards de sempre, que contam o mesmo (teste da API), e sem pílula.
 */
export function cardsResumo(d: Dashboard | null): CardResumo[] {
  const t = d?.topo;
  const c = d?.cards;
  const rebanhoN = t?.rebanho.atual ?? c?.animaisAtivos.total;
  const estoqueKg = t?.estoqueKg.atual ?? c?.estoque.saldoKg;
  const rebanho: CardResumo = {
    chave: "rebanho",
    titulo: "Rebanho",
    icone: "rebanho",
    tom: "verde",
    valor: rebanhoN === undefined ? null : plural(rebanhoN, "animal", "animais"),
    variacao: variacao(t?.rebanho.variacaoPct),
    href: "/animais",
  };
  const estoque: CardResumo = {
    chave: "estoque",
    titulo: "Estoque",
    icone: "estoque",
    tom: "laranja",
    valor: estoqueKg === undefined ? null : `${numero(Math.round(estoqueKg))} kg`,
    variacao: variacao(t?.estoqueKg.variacaoPct),
    href: "/estoque",
  };
  let terceiro: CardResumo;
  if (d?.semDinheiro) {
    terceiro = {
      chave: "confinamento",
      titulo: "Confinamento",
      icone: "confinamento",
      tom: "azul",
      valor: c ? plural(c.confinamento.total, "animal", "animais") : null,
      variacao: null,
      href: "/lotes",
    };
  } else {
    const r = t?.financeiro?.resultadoCentavos ?? c?.resultado.valorCentavos;
    terceiro = {
      chave: "financeiro",
      titulo: "Financeiro",
      icone: "dinheiro",
      tom: "verde",
      valor: typeof r === "number" ? reaisInteiros(r) : null,
      negativo: typeof r === "number" && r < 0,
      variacao: variacao(t?.financeiro?.variacaoPct),
      href: "/financeiro",
    };
  }
  const pendentes = t?.tarefas.pendentes;
  const tarefas: CardResumo = {
    chave: "tarefas",
    titulo: "Tarefas",
    icone: "tarefa",
    tom: "amarelo",
    valor: pendentes === undefined ? null : plural(pendentes, "pendente", "pendentes"),
    variacao: null,
    href: "/manejo/atividades",
  };
  return [rebanho, estoque, terceiro, tarefas];
}

// ---------- Rosca da composição do rebanho ----------

export type FatiaRosca = { rotulo: string; especie: Especie | null; quantidade: number; pct: number; inicioGraus: number; fimGraus: number };

/**
 * Fatias da rosca, maiores primeiro. Ângulos de 0 a 360 (0 = topo, sentido horário).
 * As % são inteiras e somam 100 (maiores restos), para a legenda não dar 99% nem 101%.
 */
export function fatiasRosca(itens: readonly { rotulo: string; quantidade: number; especie?: Especie }[]): { total: number; fatias: FatiaRosca[] } {
  const validos = itens.filter((i) => i.quantidade > 0).sort((a, b) => b.quantidade - a.quantidade);
  const total = validos.reduce((s, i) => s + i.quantidade, 0);
  if (total === 0) return { total: 0, fatias: [] };
  const brutos = validos.map((i) => (i.quantidade / total) * 100);
  const pcts = brutos.map(Math.floor);
  let falta = 100 - pcts.reduce((s, p) => s + p, 0);
  const porResto = brutos.map((b, i) => ({ i, resto: b - Math.floor(b) })).sort((a, b) => b.resto - a.resto);
  for (const { i } of porResto) {
    if (falta <= 0) break;
    pcts[i] += 1;
    falta -= 1;
  }
  let acumulado = 0;
  const fatias = validos.map((item, i) => {
    const inicio = (acumulado / total) * 360;
    acumulado += item.quantidade;
    return { rotulo: item.rotulo, especie: item.especie ?? null, quantidade: item.quantidade, pct: pcts[i], inicioGraus: inicio, fimGraus: (acumulado / total) * 360 };
  });
  return { total, fatias };
}

// ---------- Evolução do peso médio (uma linha só) ----------

/** Peso médio do rebanho por mês: média das séries por lote, pesada pelo número de pesagens. */
export function pesoMedioMensal(series: Dashboard["blocos"]["peso"]["series"]): { mes: string; kg: number }[] {
  const porMes = new Map<string, { soma: number; n: number }>();
  for (const s of series) {
    for (const p of s.pontos) {
      if (!(p.pesagens > 0)) continue;
      const m = porMes.get(p.mes) ?? { soma: 0, n: 0 };
      m.soma += p.pesoMedioKg * p.pesagens;
      m.n += p.pesagens;
      porMes.set(p.mes, m);
    }
  }
  return [...porMes.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([mes, m]) => ({ mes, kg: Math.round((m.soma / m.n) * 10) / 10 }));
}

// ---------- Receitas x Despesas ----------

export type Agrupamento = "semana" | "mes";

/** Séries do painel: do topo (semana e mês, com o seletor) ou, sem ele, as barras de sempre. */
export function seriesFinanceiras(d: Dashboard): { opcoes: Partial<Record<Agrupamento, PontoFinanceiroTopo[]>>; receitas: number; despesas: number } {
  const t = d.topo;
  if (t && (t.financeiroSemanal.length || t.financeiroMensal.length)) {
    const opcoes: Partial<Record<Agrupamento, PontoFinanceiroTopo[]>> = {};
    if (t.financeiroSemanal.length) opcoes.semana = t.financeiroSemanal;
    if (t.financeiroMensal.length) opcoes.mes = t.financeiroMensal;
    return { opcoes, receitas: t.receitasTotalCentavos ?? d.cards.receitas.valorCentavos, despesas: t.despesasTotalCentavos ?? d.cards.despesas.valorCentavos };
  }
  const f = d.blocos.financeiro;
  const pontos = f.barras.map((b) => ({
    rotulo: f.agrupamento === "semana" ? `${b.inicio.slice(8, 10)}/${b.inicio.slice(5, 7)}` : mesCurto(b.inicio.slice(0, 7)),
    receitasCentavos: b.receitasCentavos,
    despesasCentavos: b.despesasCentavos,
  }));
  return { opcoes: { [f.agrupamento]: pontos }, receitas: d.cards.receitas.valorCentavos, despesas: d.cards.despesas.valorCentavos };
}

// ---------- Alertas e tarefas do dia ----------

export type Tarefa = { id: number; titulo: string; quando: string; urgente: boolean };

/** Alertas em aberto, os vencidos e sem data primeiro, depois pelo prazo. */
export function oQueFazer(alertas: readonly Alerta[], maximo = 4): Tarefa[] {
  const ordem = (a: Alerta) => (a.diasParaPrazo === null ? -0.5 : a.diasParaPrazo);
  return [...alertas]
    .sort((a, b) => ordem(a) - ordem(b))
    .slice(0, maximo)
    .map((a) => ({ id: a.id, titulo: a.titulo, quando: prazo(a.diasParaPrazo), urgente: a.diasParaPrazo === null || a.diasParaPrazo <= 7 }));
}

/** Subtítulo do alerta: prazo e do que se trata ("Em 3 dias · Lote Recria"). */
export function subtituloDoAlerta(a: Pick<Alerta, "diasParaPrazo" | "loteNome" | "animalCodigo" | "produtoNome">): string {
  const sobre = a.produtoNome ?? a.animalCodigo ?? (a.loteNome ? `Lote ${a.loteNome}` : null);
  return [prazo(a.diasParaPrazo), sobre].filter(Boolean).join(" · ");
}

/** Tipos de alerta da API (api/src/regras-manejo.mjs, TIPOS_ALERTA). */
export const TIPOS_ALERTA = ["estoque_minimo", "vacina", "vermifugacao", "manejo", "sem_pesagem", "parto", "atividade", "despesa_limite"] as const;

export type EtiquetaAlerta = { chave: "estoque" | "manejo" | "pesagem" | "reproducao" | "tarefa" | "financeiro" | "outro"; rotulo: string; icone: NomeIcone };

const ETIQUETA_DO_TIPO: Record<(typeof TIPOS_ALERTA)[number], EtiquetaAlerta> = {
  estoque_minimo: { chave: "estoque", rotulo: "Estoque", icone: "alerta" },
  vacina: { chave: "manejo", rotulo: "Manejo", icone: "seringa" },
  vermifugacao: { chave: "manejo", rotulo: "Manejo", icone: "seringa" },
  manejo: { chave: "manejo", rotulo: "Manejo", icone: "seringa" },
  sem_pesagem: { chave: "pesagem", rotulo: "Pesagem", icone: "pesagem" },
  parto: { chave: "reproducao", rotulo: "Reprodução", icone: "rebanho" },
  atividade: { chave: "tarefa", rotulo: "Tarefa", icone: "calendario" },
  despesa_limite: { chave: "financeiro", rotulo: "Financeiro", icone: "dinheiro" },
};

/** Etiqueta do assunto do alerta ("Estoque", "Manejo"...); tipo desconhecido vira "Outro". */
export function etiquetaDoAlerta(tipo: string): EtiquetaAlerta {
  return Object.hasOwn(ETIQUETA_DO_TIPO, tipo) ? ETIQUETA_DO_TIPO[tipo as keyof typeof ETIQUETA_DO_TIPO] : { chave: "outro", rotulo: "Outro", icone: "alerta" };
}

// ---------- Ações rápidas ----------

export type AcaoRapida = { rotulo: string; href: string; icone: NomeIcone; soAdmin: boolean };

/** 3 ações para todos e 3 só para o administrador, todas com tela real. */
export const ACOES_RAPIDAS: readonly AcaoRapida[] = [
  { rotulo: "Registrar pesagem", href: "/pesagens/registrar", icone: "pesagem", soAdmin: false },
  { rotulo: "Registrar manejo", href: "/manejo/sanidade/novo", icone: "seringa", soAdmin: false },
  // Administrador: entrada (compra) de estoque; o Campo não lança entrada, então vai para o consumo.
  { rotulo: "Movimentar estoque", href: "/estoque/entrada", icone: "estoque", soAdmin: false },
  { rotulo: "Novo animal", href: "/animais/novo", icone: "bovino", soAdmin: true },
  { rotulo: "Criar lote", href: "/lotes/novo", icone: "lote", soAdmin: true },
  { rotulo: "Lançar financeiro", href: "/financeiro/novo", icone: "dinheiro", soAdmin: true },
];

export function acoesRapidas(semDinheiro: boolean): AcaoRapida[] {
  if (!semDinheiro) return [...ACOES_RAPIDAS];
  return ACOES_RAPIDAS.filter((a) => !a.soAdmin).map((a) => (a.href === "/estoque/entrada" ? { ...a, href: "/estoque/consumo" } : a));
}
