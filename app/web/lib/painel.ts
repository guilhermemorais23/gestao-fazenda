// Acerto da demo (30/11): topo do Dashboard = "Semáforo do dia" + manchete (propostas 1 e 2).
// Funções puras, testadas no Node: só leem o que a API do Dashboard já devolve (nada novo na API).
import { moeda, numero, prazo } from "./formato.ts";
import { valoresDosCards } from "./dashboard.ts";
import type { ValorCard } from "./dashboard.ts";
import type { Alerta, Dashboard, SeriePeso } from "./tipos.ts";

export type Luz = { chave: "rebanho" | "estoque" | "caixa"; rotulo: string; estado: "ok" | "atencao"; valor: string; frase: string; href: string };
export type Tarefa = { id: number; titulo: string; quando: string; urgente: boolean };

/** Lotes cujo último mês ficou abaixo do mês anterior (só séries com 2 pontos ou mais). */
export function lotesQuePerderamPeso(series: readonly SeriePeso[]): string[] {
  return series.filter((s) => s.pontos.length >= 2 && s.pontos[s.pontos.length - 1].pesoMedioKg < s.pontos[s.pontos.length - 2].pesoMedioKg).map((s) => s.rotulo);
}

/** "R$ 2.983,48" sem quebra de linha entre o "R$" e o número. */
const reais = (centavos: number) => moeda(centavos).replace(/R\$\s/, "R$\u00a0");

const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

export function semaforo(d: Dashboard): Luz[] {
  const c = d.cards;
  const series = d.blocos.peso.series;
  const perderam = lotesQuePerderamPeso(series);
  const comTendencia = series.filter((s) => s.pontos.length >= 2).length;
  const rebanho: Luz = {
    chave: "rebanho",
    rotulo: "Rebanho",
    estado: perderam.length ? "atencao" : "ok",
    valor: plural(c.animaisAtivos.total, "animal", "animais"),
    frase: perderam.length
      ? `${perderam.join(", ")} ${perderam.length === 1 ? "perdeu" : "perderam"} peso no último mês.`
      : comTendencia
        ? "Todos os lotes ganharam peso no último mês."
        : "Ainda sem pesagens para comparar os meses.",
    href: "/pesagens",
  };
  const criticos = d.blocos.estoqueCritico;
  const estoque: Luz = criticos.length
    ? {
        chave: "estoque",
        rotulo: "Estoque",
        estado: "atencao",
        valor: plural(criticos.length, "produto", "produtos"),
        frase: criticos.length === 1 ? `${criticos[0].nome} abaixo do mínimo (faltam ${numero(criticos[0].faltaKg)} ${criticos[0].unidade}).` : `${criticos.map((p) => p.nome).join(", ")} abaixo do mínimo.`,
        href: "/estoque",
      }
    : { chave: "estoque", rotulo: "Estoque", estado: "ok", valor: "Em dia", frase: "Todos os produtos acima do mínimo.", href: "/estoque" };
  const r = c.resultado;
  // Perfil sem dinheiro: o semáforo mostra só Rebanho e Estoque.
  if (d.semDinheiro) return [rebanho, estoque];
  const caixa: Luz = {
    chave: "caixa",
    rotulo: "Caixa",
    estado: r.negativo ? "atencao" : "ok",
    valor: moeda(r.valorCentavos),
    frase: r.negativo
      ? `Despesas acima das receitas nos últimos ${d.periodo.dias} dias.`
      : r.valorCentavos === 0
        ? `Receitas e despesas empatadas nos últimos ${d.periodo.dias} dias.`
        : `Receitas acima das despesas nos últimos ${d.periodo.dias} dias.`,
    href: "/financeiro",
  };
  return [rebanho, estoque, caixa];
}

/** "O que fazer agora": alertas em aberto, os vencidos e sem data primeiro, depois pelo prazo. */
export function oQueFazer(alertas: readonly Alerta[], maximo = 4): Tarefa[] {
  const ordem = (a: Alerta) => (a.diasParaPrazo === null ? -0.5 : a.diasParaPrazo);
  return [...alertas]
    .sort((a, b) => ordem(a) - ordem(b))
    .slice(0, maximo)
    .map((a) => ({ id: a.id, titulo: a.titulo, quando: prazo(a.diasParaPrazo), urgente: a.diasParaPrazo === null || a.diasParaPrazo <= 7 }));
}

/** Uma frase com o principal do período, para ler antes dos números. */
export function manchete(d: Dashboard): string {
  const perderam = lotesQuePerderamPeso(d.blocos.peso.series);
  const temSerie = d.blocos.peso.series.some((s) => s.pontos.length >= 2);
  const peso = !temSerie ? "Ainda faltam pesagens para ver a evolução" : perderam.length ? `${perderam.join(" e ")} ${perderam.length === 1 ? "perdeu" : "perderam"} peso no último mês` : "Os lotes ganharam peso no último mês";
  const r = d.cards.resultado;
  const n0 = d.blocos.estoqueCritico.length;
  if (d.semDinheiro) return `${peso}${n0 ? `; ${plural(n0, "produto está", "produtos estão")} abaixo do estoque mínimo` : ""}.`;
  const caixa = r.negativo ? `as despesas passaram as receitas em ${reais(-r.valorCentavos)}` : r.valorCentavos === 0 ? "o caixa do período ficou empatado" : `o caixa do período fechou positivo em ${reais(r.valorCentavos)}`;
  const n = d.blocos.estoqueCritico.length;
  const estoque = n ? `; ${plural(n, "produto está", "produtos estão")} abaixo do estoque mínimo` : "";
  return `${peso}, e ${caixa}${estoque}.`;
}

/** Rebanho por espécie: no máximo 6 linhas, as maiores primeiro (o card cresce com o número de espécies). */
export const LIMITE_REBANHO = 6;
export function rebanhoVisivel<T extends { quantidade: number }>(itens: readonly T[], limite = LIMITE_REBANHO): T[] {
  return [...itens].sort((a, b) => b.quantidade - a.quantidade).slice(0, limite);
}

// ---------- Visual novo da Visão geral (plano 2026-11-30) ----------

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
  | "confinamento";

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

export type CardTopo = {
  chave: "rebanho" | "estoque" | "resultado" | "confinamento" | "pendencias";
  rotulo: string;
  icone: NomeIcone;
  valor: ValorCard;
  /** Estado do semáforo (D1); null = card sem estado (Confinamento, API fora do ar). */
  estado: Luz["estado"] | null;
  frase: string | null;
  href: string;
};

/**
 * D2: os 4 cards de cara: Rebanho, Estoque, Resultado (Confinamento para quem não vê dinheiro)
 * e Pendências. Valores de valoresDosCards; estado e frase do semáforo (D1). d null = API fora.
 */
export function cardsDoTopo(d: Dashboard | null): CardTopo[] {
  const v = valoresDosCards(d);
  const luzes = d && !d.semResultado ? semaforo(d) : [];
  const luz = (chave: Luz["chave"]) => luzes.find((l) => l.chave === chave);
  const comLuz = (chave: Luz["chave"]) => ({ estado: luz(chave)?.estado ?? null, frase: luz(chave)?.frase ?? null });
  const rebanho: CardTopo = { chave: "rebanho", rotulo: "Rebanho", icone: "rebanho", valor: { ...v.animaisAtivos, aux: "animais ativos" }, ...comLuz("rebanho"), href: "/animais" };
  const estoque: CardTopo = { chave: "estoque", rotulo: "Estoque de ração", icone: "estoque", valor: v.estoque, ...comLuz("estoque"), href: "/estoque" };
  const terceiro: CardTopo = d?.semDinheiro
    ? { chave: "confinamento", rotulo: "Em confinamento", icone: "confinamento", valor: { ...v.confinamento, aux: "animais no confinamento agora" }, estado: null, frase: null, href: "/lotes" }
    : { chave: "resultado", rotulo: "Resultado do período", icone: "dinheiro", valor: v.resultado, ...comLuz("caixa"), href: "/financeiro" };
  const abertos = d?.blocos.alertas ?? [];
  const urgentes = abertos.filter((a) => a.diasParaPrazo === null || a.diasParaPrazo <= 7).length;
  const pendencias: CardTopo = {
    chave: "pendencias",
    rotulo: "Pendências",
    icone: "alerta",
    valor: d ? { valor: numero(abertos.length), aux: abertos.length === 1 ? "alerta em aberto" : "alertas em aberto", fazendaToda: false } : { valor: null, fazendaToda: false },
    estado: d ? (urgentes ? "atencao" : "ok") : null,
    frase: d ? (urgentes ? `${plural(urgentes, "urgente", "urgentes")} para resolver (vencido, sem data ou em até 7 dias).` : "Nada vencendo nos próximos 7 dias.") : null,
    href: "/alertas",
  };
  return [rebanho, estoque, terceiro, pendencias];
}

/** Tipos de alerta da API (api/src/regras-manejo.mjs, TIPOS_ALERTA). */
export const TIPOS_ALERTA = ["estoque_minimo", "vacina", "vermifugacao", "manejo", "sem_pesagem", "parto", "atividade", "despesa_limite"] as const;

export type EtiquetaAlerta = { chave: "estoque" | "manejo" | "pesagem" | "reproducao" | "tarefa" | "financeiro" | "outro"; rotulo: string; icone: NomeIcone };

const ETIQUETA_DO_TIPO: Record<(typeof TIPOS_ALERTA)[number], EtiquetaAlerta> = {
  estoque_minimo: { chave: "estoque", rotulo: "Estoque", icone: "estoque" },
  vacina: { chave: "manejo", rotulo: "Manejo", icone: "manejo" },
  vermifugacao: { chave: "manejo", rotulo: "Manejo", icone: "manejo" },
  manejo: { chave: "manejo", rotulo: "Manejo", icone: "manejo" },
  sem_pesagem: { chave: "pesagem", rotulo: "Pesagem", icone: "pesagem" },
  parto: { chave: "reproducao", rotulo: "Reprodução", icone: "rebanho" },
  atividade: { chave: "tarefa", rotulo: "Tarefa", icone: "tarefa" },
  despesa_limite: { chave: "financeiro", rotulo: "Financeiro", icone: "dinheiro" },
};

/** Etiqueta do assunto do alerta ("Estoque", "Manejo"...); tipo desconhecido vira "Outro". */
export function etiquetaDoAlerta(tipo: string): EtiquetaAlerta {
  return Object.hasOwn(ETIQUETA_DO_TIPO, tipo) ? ETIQUETA_DO_TIPO[tipo as keyof typeof ETIQUETA_DO_TIPO] : { chave: "outro", rotulo: "Outro", icone: "alerta" };
}

export type AcaoRapida = { rotulo: string; href: string; icone: NomeIcone; soAdmin: boolean };

/** D5: 3 ações para todos e 3 só para o administrador, todas com tela real. */
export const ACOES_RAPIDAS: readonly AcaoRapida[] = [
  { rotulo: "Registrar pesagem", href: "/pesagens/registrar", icone: "pesagem", soAdmin: false },
  { rotulo: "Registrar manejo", href: "/manejo/sanidade/novo", icone: "manejo", soAdmin: false },
  { rotulo: "Lançar consumo", href: "/estoque/consumo", icone: "consumo", soAdmin: false },
  { rotulo: "Novo animal", href: "/animais/novo", icone: "mais", soAdmin: true },
  { rotulo: "Criar lote", href: "/lotes/novo", icone: "lote", soAdmin: true },
  { rotulo: "Lançar financeiro", href: "/financeiro/novo", icone: "dinheiro", soAdmin: true },
];

export function acoesRapidas(semDinheiro: boolean): AcaoRapida[] {
  return ACOES_RAPIDAS.filter((a) => !semDinheiro || !a.soAdmin);
}
