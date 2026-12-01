// Manejo › Alimentação (visual novo): funções puras sobre GET /api/alimentacao (testadas no Node).
// O consumo NÃO é despesa: é a baixa no estoque e o custo (custo médio móvel do dia) atribuído ao
// lote. O R$ só aparece para o administrador; o Campo recebe os valores em R$ como null.
import { somarDias } from "./agenda.ts";
import { FILTROS_PADRAO } from "./filtros.ts";
import type { Filtros, ParametrosUrl } from "./filtros.ts";
import { dataCurta, kg } from "./formato.ts";
import { eixoY, posicoesX } from "./graficos.ts";
import type { Area } from "./graficos.ts";
import { corDaSerie } from "./peso.ts";
import type { CorSerie } from "./peso.ts";
import type { Especie, Fornecimento } from "./tipos.ts";

export const BASE_ALIMENTACAO = "/manejo/alimentacao";

/** R$ vindo da API: número (administrador) ou null/ausente (Campo, sem dinheiro). */
const centavos = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Soma de R$ que vira null se algum valor faltar (o Campo nunca vê um total parcial). */
function somaCentavos(valores: readonly unknown[]): number | null {
  let t = 0;
  for (const v of valores) {
    const c = centavos(v);
    if (c === null) return null;
    t += c;
  }
  return t;
}

const umDecimal = (n: number) => Math.round(n * 10) / 10;

// ---------- Filtros da URL ----------

/** ?produto=N: só id positivo; com a lista de ids conhecidos, só um deles. O resto vira null. */
export function lerProdutoUrl(v: ParametrosUrl[string], conhecidos: readonly number[] | null): number | null {
  if (typeof v !== "string" || !/^[1-9]\d{0,8}$/.test(v)) return null;
  const id = Number(v);
  return conhecidos === null || conhecidos.includes(id) ? id : null;
}

/** "/manejo/alimentacao?periodo=90&lote=2&produto=5", só com o que difere do padrão (sem página). */
export function hrefAlimentacao(f: Pick<Filtros, "periodo" | "lote">, produto: number | null): string {
  const p = new URLSearchParams();
  if (f.periodo !== FILTROS_PADRAO.periodo) p.set("periodo", String(f.periodo));
  if (f.lote !== null) p.set("lote", String(f.lote));
  if (produto !== null) p.set("produto", String(produto));
  const q = p.toString();
  return q ? `${BASE_ALIMENTACAO}?${q}` : BASE_ALIMENTACAO;
}

export type ProdutoConsumido = { id: number; nome: string; unidade: string };

/** Produtos que aparecem nos fornecimentos, por nome (as opções do filtro de produto). */
export function produtosConsumidos(fornecimentos: readonly Fornecimento[]): ProdutoConsumido[] {
  const porId = new Map<number, ProdutoConsumido>();
  for (const f of fornecimentos) if (!porId.has(f.produtoId)) porId.set(f.produtoId, { id: f.produtoId, nome: f.produtoNome, unidade: f.unidade });
  return [...porId.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export function filtrarPorProduto(fornecimentos: readonly Fornecimento[], produto: number | null): Fornecimento[] {
  return produto === null ? [...fornecimentos] : fornecimentos.filter((f) => f.produtoId === produto);
}

// ---------- Cards ----------

export type ResumoAlimentacao = {
  /** Soma das quantidades em kg (ração e suplemento são em kg; litro e unidade não entram). */
  kg: number;
  /** Quantidades em outras unidades, sem conversão (D2 do estoque). */
  outras: { unidade: string; quantidade: number }[];
  fornecimentos: number;
  lotes: number;
  /** Custo atribuído aos lotes; null para o Campo. */
  custoCentavos: number | null;
};

export function resumoAlimentacao(fornecimentos: readonly Fornecimento[]): ResumoAlimentacao {
  let total = 0;
  const outras = new Map<string, number>();
  for (const f of fornecimentos) {
    if (f.unidade === "kg") total += f.quantidade;
    else outras.set(f.unidade, (outras.get(f.unidade) ?? 0) + f.quantidade);
  }
  return {
    kg: umDecimal(total),
    outras: [...outras].map(([unidade, quantidade]) => ({ unidade, quantidade: umDecimal(quantidade) })),
    fornecimentos: fornecimentos.length,
    lotes: new Set(fornecimentos.map((f) => f.loteId)).size,
    custoCentavos: somaCentavos(fornecimentos.map((f) => f.custoCentavos)),
  };
}

// ---------- Por lote ----------

export type LoteAlimentado = {
  loteId: number;
  loteNome: string;
  especie: Especie | null;
  fornecimentos: number;
  kg: number;
  custoCentavos: number | null;
  produtos: { produtoId: number; nome: string; unidade: string; quantidade: number }[];
};

/** Lotes com fornecimento (como o porLote da API, mas depois do filtro de produto), por nome. */
export function lotesAlimentados(fornecimentos: readonly Fornecimento[], especiePorLote: ReadonlyMap<number, Especie>): LoteAlimentado[] {
  const grupos = new Map<number, Fornecimento[]>();
  for (const f of fornecimentos) grupos.set(f.loteId, [...(grupos.get(f.loteId) ?? []), f]);
  return [...grupos]
    .map(([loteId, doLote]): LoteAlimentado => {
      const produtos = new Map<number, LoteAlimentado["produtos"][number]>();
      for (const f of doLote) {
        const p = produtos.get(f.produtoId) ?? { produtoId: f.produtoId, nome: f.produtoNome, unidade: f.unidade, quantidade: 0 };
        p.quantidade = umDecimal(p.quantidade + f.quantidade);
        produtos.set(f.produtoId, p);
      }
      return {
        loteId,
        loteNome: doLote[0].loteNome,
        especie: especiePorLote.get(loteId) ?? null,
        fornecimentos: doLote.length,
        kg: umDecimal(doLote.reduce((t, f) => t + (f.unidade === "kg" ? f.quantidade : 0), 0)),
        custoCentavos: somaCentavos(doLote.map((f) => f.custoCentavos)),
        produtos: [...produtos.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
      };
    })
    .sort((a, b) => a.loteNome.localeCompare(b.loteNome, "pt-BR"));
}

// ---------- Por cabeça ----------

/** kg por cabeça do fornecimento (quantidade ÷ animais do lote no dia); null sem kg ou sem animais. */
export function kgPorCabeca(f: Pick<Fornecimento, "quantidade" | "unidade" | "animaisNoLote">): number | null {
  if (f.unidade !== "kg" || !(f.animaisNoLote > 0)) return null;
  return Math.round((f.quantidade / f.animaisNoLote) * 100) / 100;
}

/** "16,5 kg" ou "—". */
export function textoKgPorCabeca(f: Pick<Fornecimento, "quantidade" | "unidade" | "animaisNoLote">): string {
  const v = kgPorCabeca(f);
  return v === null ? "—" : kg(v);
}

// ---------- Gráfico: consumo por lote ----------

export type Balde = { inicio: string; fim: string };

/**
 * Semanas inteiras que cabem no período, terminando no último dia (30 dias -> 4 semanas; 90 -> 12).
 * No período de 12 meses, blocos de 4 semanas (13), para o gráfico não virar 52 pontos; o valor é
 * sempre a média por semana, então os três períodos falam a mesma unidade (kg/semana).
 */
export function baldesDoPeriodo(periodo: { dias: number; fim: string }): { baldes: Balde[]; semanasPorBalde: number } {
  const semanasPorBalde = periodo.dias > 90 ? 4 : 1;
  const tamanho = 7 * semanasPorBalde;
  const n = Math.max(1, Math.floor(periodo.dias / tamanho));
  const baldes = Array.from({ length: n }, (_, i) => {
    const fim = somarDias(periodo.fim, -tamanho * (n - 1 - i));
    return { inicio: somarDias(fim, -(tamanho - 1)), fim };
  });
  return { baldes, semanasPorBalde };
}

export type PontoConsumo = { chave: string; x: number; y: number; kgSemana: number; balde: Balde; titulo: string };

export type PainelConsumo = {
  chave: string;
  loteId: number;
  rotulo: string;
  cor: CorSerie;
  marcas: number[];
  yDe: (kg: number) => number;
  pontos: PontoConsumo[];
  /** kg/semana do último balde (o valor escrito no fim da linha). */
  ultimoKg: number;
  /** Média de kg/semana no período mostrado. */
  mediaKg: number;
};

export type GraficoConsumo = {
  baldes: Balde[];
  semanasPorBalde: number;
  rotulosX: { chave: string; x: number; texto: string }[];
  paineis: PainelConsumo[];
  /** Fornecimentos em kg que ficaram antes da 1ª semana inteira (fora do gráfico, dentro dos cards). */
  foraDoGrafico: number;
};

/** "semana de 03/11 a 09/11" ou "4 semanas de 06/10 a 02/11". */
export function textoBalde(b: Balde, semanasPorBalde: number): string {
  return `${semanasPorBalde === 1 ? "semana" : `${semanasPorBalde} semanas`} de ${dataCurta(b.inicio)} a ${dataCurta(b.fim)}`;
}

/**
 * Um painel por lote (pequenos múltiplos, como o peso por lote), cada um com o próprio eixo de
 * kg/semana a partir de 0. Só fornecimentos em kg. Lote sem kg no período não ganha painel.
 */
export function graficoConsumo(fornecimentos: readonly Fornecimento[], periodo: { dias: number; fim: string }, area: Area): GraficoConsumo {
  const { baldes, semanasPorBalde } = baldesDoPeriodo(periodo);
  const xs = posicoesX(baldes.length, area);
  const pulo = baldes.length > 6 ? Math.ceil(baldes.length / 5) : 1;
  const rotulosX = baldes.flatMap((b, i) => (i % pulo === (baldes.length - 1) % pulo ? [{ chave: b.inicio, x: xs[i], texto: dataCurta(b.inicio) }] : []));
  const primeiro = baldes[0].inicio;
  const emKg = fornecimentos.filter((f) => f.unidade === "kg");
  const foraDoGrafico = emKg.filter((f) => f.data < primeiro).length;

  const porLote = new Map<number, { nome: string; valores: number[] }>();
  for (const f of emKg) {
    const i = baldes.findIndex((b) => f.data >= b.inicio && f.data <= b.fim);
    if (i < 0) continue;
    const l = porLote.get(f.loteId) ?? { nome: f.loteNome, valores: baldes.map(() => 0) };
    l.valores[i] += f.quantidade;
    porLote.set(f.loteId, l);
  }

  const baseY = area.altura - area.base;
  const paineis = [...porLote]
    .sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt-BR"))
    .map(([loteId, l]): PainelConsumo => {
      const valores = l.valores.map((v) => umDecimal(v / semanasPorBalde));
      const eixo = eixoY(valores, true);
      const faixa = eixo.max - eixo.min;
      const yDe = (v: number) => (faixa > 0 ? baseY - ((Math.min(eixo.max, Math.max(0, v)) - eixo.min) / faixa) * (baseY - area.topo) : baseY);
      return {
        chave: `lote-${loteId}`,
        loteId,
        rotulo: l.nome,
        cor: corDaSerie(`lote-${loteId}`),
        marcas: eixo.marcas,
        yDe,
        pontos: valores.map((v, i) => ({
          chave: baldes[i].inicio,
          x: xs[i],
          y: yDe(v),
          kgSemana: v,
          balde: baldes[i],
          titulo: `${l.nome}, ${textoBalde(baldes[i], semanasPorBalde)}: ${kg(v)}${semanasPorBalde > 1 ? " por semana (média)" : ""}`,
        })),
        ultimoKg: valores[valores.length - 1],
        mediaKg: umDecimal(valores.reduce((t, v) => t + v, 0) / valores.length),
      };
    });
  return { baldes, semanasPorBalde, rotulosX, paineis, foraDoGrafico };
}
