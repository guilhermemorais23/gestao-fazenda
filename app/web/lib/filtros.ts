// Filtros do Dashboard na URL: /?periodo=90&especie=bovino&lote=2.
// Função pura: o que não for válido volta ao padrão (a tela nunca quebra por causa da URL).
import type { Especie, Lote, OpcoesFiltro, Periodo } from "./tipos.ts";

export type Filtros = { periodo: Periodo; especie: Especie | null; lote: number | null };
export type CampoFiltro = keyof Filtros;
export type ParametrosUrl = Record<string, string | string[] | undefined>;

export const FILTROS_PADRAO: Filtros = { periodo: 30, especie: null, lote: null };

const PERIODOS: readonly Periodo[] = [30, 90, 365];
const ESPECIES: readonly Especie[] = ["bovino", "ovino", "equino"];

function lerPeriodo(v: unknown): Periodo {
  return PERIODOS.find((p) => String(p) === v) ?? FILTROS_PADRAO.periodo;
}

function lerEspecie(v: unknown): Especie | null {
  return ESPECIES.find((e) => e === v) ?? null;
}

function lerLote(v: unknown, lotesExistentes: readonly number[] | null): number | null {
  if (typeof v !== "string" || !/^[1-9]\d{0,8}$/.test(v)) return null;
  const id = Number(v);
  return lotesExistentes === null || lotesExistentes.includes(id) ? id : null;
}

/**
 * Lê os filtros da URL. `lotesExistentes` = ids vindos de /api/filtros; null = a API não
 * respondeu e não dá para conferir: o lote da URL fica só para o select desligado mostrar.
 */
export function lerFiltros(params: ParametrosUrl, lotesExistentes: readonly number[] | null): Filtros {
  return {
    periodo: lerPeriodo(params.periodo),
    especie: lerEspecie(params.especie),
    lote: lerLote(params.lote, lotesExistentes),
  };
}

/** "/?periodo=90&especie=ovino&lote=3", só com o que difere do padrão; "/" se tudo for padrão. */
export function montarQuery(f: Filtros): string {
  const p = new URLSearchParams();
  if (f.periodo !== FILTROS_PADRAO.periodo) p.set("periodo", String(f.periodo));
  if (f.especie) p.set("especie", f.especie);
  if (f.lote !== null) p.set("lote", String(f.lote));
  const q = p.toString();
  return q ? `/?${q}` : "/";
}

/** A mesma query em outra página: "/pesagens?periodo=90". */
export function montarQueryEm(base: string, f: Filtros): string {
  const q = montarQuery(f);
  return base === "/" ? q : base + q.slice(1);
}

/** Novo conjunto de filtros depois de trocar um select. Trocar a espécie limpa o lote. */
export function trocarFiltro(atual: Filtros, campo: CampoFiltro, valor: string): Filtros {
  if (campo === "periodo") return { ...atual, periodo: lerPeriodo(valor) };
  if (campo === "especie") return { ...atual, especie: lerEspecie(valor), lote: null };
  const lote = /^[1-9]\d{0,8}$/.test(valor) ? Number(valor) : null;
  return { ...atual, lote };
}

/** Lotes que aparecem no select: todos, ou só os da espécie escolhida. */
export function lotesDaEspecie(lotes: readonly Lote[], especie: Especie | null): Lote[] {
  return especie ? lotes.filter((l) => l.especie === especie) : [...lotes];
}

// Mesmos rótulos de /api/filtros (app/api/src/regras.mjs), para os selects desligados.
const ROTULO_PERIODO: Record<Periodo, string> = { 30: "Últimos 30 dias", 90: "Últimos 90 dias", 365: "Últimos 12 meses" };
const ROTULO_ESPECIE: Record<Especie, string> = { bovino: "Bovinos", ovino: "Ovinos", equino: "Equinos" };

export type OpcoesSemApi = Omit<OpcoesFiltro, "lotes"> & { lotes: { id: number; nome: string }[] };

/** API fora do ar: opções para os selects desligados mostrarem o filtro que está na URL. */
export function opcoesSemApi(f: Filtros): OpcoesSemApi {
  return {
    periodos: PERIODOS.map((valor) => ({ valor, rotulo: ROTULO_PERIODO[valor] })),
    especies: ESPECIES.map((valor) => ({ valor, rotulo: ROTULO_ESPECIE[valor] })),
    lotes: f.lote === null ? [] : [{ id: f.lote, nome: `Lote ${f.lote}` }],
  };
}
