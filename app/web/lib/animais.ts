// Animais (Parte 3): filtros da lista <-> URL, formulário -> JSON, abas da ficha e textos.
// Funções puras. A regra de verdade (o que é válido) fica na API: aqui o que não for
// válido na URL volta ao padrão, e o formulário manda o que a pessoa digitou para a API recusar.
import { data, kg } from "./formato.ts";
import type { ParametrosUrl } from "./filtros.ts";
import type { AnimalDaFicha, Especie, Sexo, StatusAnimal } from "./tipos.ts";

// ---------- Filtros da lista ----------

export type StatusFiltro = StatusAnimal | "todos";
export type OrdemAnimais = "codigo" | "entrada" | "peso";
export type Direcao = "asc" | "desc";

export type FiltrosAnimais = {
  q: string;
  especie: Especie | null;
  sexo: Sexo | null;
  /** id do lote, "sem" (animais sem lote) ou null (todos). */
  lote: number | "sem" | null;
  categoria: string | null;
  status: StatusFiltro;
  local: number | null;
  ordem: OrdemAnimais;
  dir: Direcao;
};
export type CampoFiltroAnimais = keyof FiltrosAnimais;

/** O que existe no banco (de /api/animais/opcoes); null = API fora do ar, só confere o formato. */
export type ContextoFiltros = { lotes: readonly number[]; locais: readonly number[]; categorias: readonly string[] } | null;

export const FILTROS_ANIMAIS_PADRAO: FiltrosAnimais = {
  q: "",
  especie: null,
  sexo: null,
  lote: null,
  categoria: null,
  status: "ativo",
  local: null,
  ordem: "codigo",
  dir: "asc",
};

/** Mesmo limite da API (LIMITES.busca). */
export const LIMITE_BUSCA = 60;

const ESPECIES: readonly Especie[] = ["bovino", "ovino", "equino"];
const SEXOS: readonly Sexo[] = ["M", "F"];
const STATUS_FILTRO: readonly StatusFiltro[] = ["ativo", "vendido", "morto", "baixado", "todos"];
const ORDENS: readonly OrdemAnimais[] = ["codigo", "entrada", "peso"];
const DIRECOES: readonly Direcao[] = ["asc", "desc"];
const RE_ID = /^[1-9]\d{0,8}$/;
const RE_CATEGORIA = /^[a-z]{2,20}$/;

const daLista = <T extends string>(lista: readonly T[], v: unknown): T | null => lista.find((x) => x === v) ?? null;

function lerId(v: unknown, existentes: readonly number[] | null): number | null {
  if (typeof v !== "string" || !RE_ID.test(v)) return null;
  const id = Number(v);
  return existentes === null || existentes.includes(id) ? id : null;
}

function lerBusca(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, LIMITE_BUSCA) : "";
}

export function lerFiltrosAnimais(params: ParametrosUrl, ctx: ContextoFiltros): FiltrosAnimais {
  const categoria = typeof params.categoria === "string" && RE_CATEGORIA.test(params.categoria) ? params.categoria : null;
  return {
    q: lerBusca(params.q),
    especie: daLista(ESPECIES, params.especie),
    sexo: daLista(SEXOS, params.sexo),
    lote: params.lote === "sem" ? "sem" : lerId(params.lote, ctx ? ctx.lotes : null),
    categoria: categoria !== null && (ctx === null || ctx.categorias.includes(categoria)) ? categoria : null,
    status: daLista(STATUS_FILTRO, params.status) ?? FILTROS_ANIMAIS_PADRAO.status,
    local: lerId(params.local, ctx ? ctx.locais : null),
    ordem: daLista(ORDENS, params.ordem) ?? FILTROS_ANIMAIS_PADRAO.ordem,
    dir: daLista(DIRECOES, params.dir) ?? FILTROS_ANIMAIS_PADRAO.dir,
  };
}

/** "?q=...&especie=..." só com o que difere do padrão; "" se tudo for padrão. Serve para a tela e para a API. */
export function queryDosFiltros(f: FiltrosAnimais): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.especie) p.set("especie", f.especie);
  if (f.sexo) p.set("sexo", f.sexo);
  if (f.lote !== null) p.set("lote", String(f.lote));
  if (f.categoria) p.set("categoria", f.categoria);
  if (f.status !== FILTROS_ANIMAIS_PADRAO.status) p.set("status", f.status);
  if (f.local !== null) p.set("local", String(f.local));
  if (f.ordem !== FILTROS_ANIMAIS_PADRAO.ordem) p.set("ordem", f.ordem);
  if (f.dir !== FILTROS_ANIMAIS_PADRAO.dir) p.set("dir", f.dir);
  const q = p.toString();
  return q ? `?${q}` : "";
}

/** Filtros depois de mudar um campo. Trocar a espécie limpa lote e categoria (dependem dela). */
export function trocarFiltroAnimais(atual: FiltrosAnimais, campo: CampoFiltroAnimais, valor: string): FiltrosAnimais {
  switch (campo) {
    case "q":
      return { ...atual, q: lerBusca(valor) };
    case "especie":
      return { ...atual, especie: daLista(ESPECIES, valor), lote: null, categoria: null };
    case "sexo":
      return { ...atual, sexo: daLista(SEXOS, valor) };
    case "lote":
      return { ...atual, lote: valor === "sem" ? "sem" : lerId(valor, null) };
    case "categoria":
      return { ...atual, categoria: RE_CATEGORIA.test(valor) ? valor : null };
    case "status":
      return { ...atual, status: daLista(STATUS_FILTRO, valor) ?? FILTROS_ANIMAIS_PADRAO.status };
    case "local":
      return { ...atual, local: lerId(valor, null) };
    case "ordem":
      return { ...atual, ordem: daLista(ORDENS, valor) ?? FILTROS_ANIMAIS_PADRAO.ordem };
    case "dir":
      return { ...atual, dir: daLista(DIRECOES, valor) ?? FILTROS_ANIMAIS_PADRAO.dir };
  }
}

// ---------- Formulário -> JSON ----------

/** Campos do formulário, na ordem em que aparecem na tela (é a ordem do resumo de erros e do foco). */
export const CAMPOS_FORM = [
  "especie",
  "brinco",
  "nome",
  "raca",
  "sexo",
  "categoria",
  "origem",
  "dataEntrada",
  "nascimento",
  "nascimentoEstimado",
  "pesoEntradaKg",
  "loteId",
  "localId",
  "paiCodigo",
  "maeCodigo",
  "status",
  "dataSaida",
  "motivoSaida",
  "observacoes",
] as const;
export type CampoForm = (typeof CAMPOS_FORM)[number];
export type ValoresForm = Record<Exclude<CampoForm, "nascimentoEstimado">, string> & { nascimentoEstimado: boolean };

/** Dados da ficha usados para preencher a edição. */
export type AnimalParaForm = Pick<
  AnimalDaFicha,
  | "codigo" | "brinco" | "nome" | "especie" | "raca" | "sexo" | "categoria" | "nascimento" | "nascimentoEstimado"
  | "origem" | "dataEntrada" | "loteId" | "localId" | "status" | "dataSaida" | "motivoSaida" | "observacoes" | "pai" | "mae"
>;

const texto = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

export function valoresIniciais(a: AnimalParaForm | null): ValoresForm {
  return {
    especie: texto(a?.especie),
    brinco: texto(a?.brinco),
    nome: texto(a?.nome),
    raca: texto(a?.raca),
    sexo: texto(a?.sexo),
    categoria: texto(a?.categoria),
    origem: texto(a?.origem),
    dataEntrada: texto(a?.dataEntrada),
    nascimento: texto(a?.nascimento),
    nascimentoEstimado: a?.nascimentoEstimado ?? false,
    pesoEntradaKg: "",
    loteId: texto(a?.loteId),
    localId: texto(a?.localId),
    paiCodigo: texto(a?.pai?.codigo),
    maeCodigo: texto(a?.mae?.codigo),
    status: a?.status ?? "ativo",
    dataSaida: texto(a?.dataSaida),
    motivoSaida: texto(a?.motivoSaida),
    observacoes: texto(a?.observacoes),
  };
}

/**
 * "412,5" -> 412.5; "1.234,5" -> 1234.5; "1.500" -> 1500; "412.5" -> 412.5; vazio -> null.
 * O que não for número volta como texto: a API recusa com a mensagem dela.
 */
export function numeroBR(entrada: string): number | string | null {
  const t = entrada.trim();
  if (t === "") return null;
  let normal: string;
  if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(t) && (t.includes(",") || t.includes("."))) {
    // Formato pt-BR: ponto de milhar e vírgula decimal ("1.500", "1.234,5", "412,5").
    normal = t.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d+([.,]\d+)?$/.test(t)) {
    normal = t.replace(",", ".");
  } else {
    return t;
  }
  const n = Number(normal);
  return Number.isFinite(n) ? n : t;
}

const vazioNull = (v: string): string | null => (v.trim() === "" ? null : v.trim());
/** Id de select: "" -> null, "3" -> 3; outra coisa vai como está (a API recusa). */
const idOuNull = (v: string): number | string | null => (v === "" ? null : RE_ID.test(v) ? Number(v) : v);

function comuns(v: ValoresForm) {
  return {
    brinco: vazioNull(v.brinco),
    nome: vazioNull(v.nome),
    raca: vazioNull(v.raca),
    sexo: vazioNull(v.sexo),
    categoria: vazioNull(v.categoria),
    nascimento: vazioNull(v.nascimento),
    nascimentoEstimado: v.nascimentoEstimado,
    paiCodigo: vazioNull(v.paiCodigo),
    maeCodigo: vazioNull(v.maeCodigo),
    observacoes: vazioNull(v.observacoes),
  };
}

/** Corpo do POST /api/animais. Nunca manda código (a API gera) nem status (entra ativo). */
export function corpoDoCadastro(v: ValoresForm): Record<string, unknown> {
  return {
    especie: vazioNull(v.especie),
    origem: vazioNull(v.origem),
    dataEntrada: vazioNull(v.dataEntrada),
    localId: idOuNull(v.localId),
    loteId: idOuNull(v.loteId),
    pesoEntradaKg: numeroBR(v.pesoEntradaKg),
    ...comuns(v),
  };
}

/**
 * Corpo do PUT /api/animais/:codigo: só os campos editáveis (código, espécie, origem, entrada,
 * lote e local não vão). Status ativo limpa data e motivo de saída. Animal vendido não muda
 * de status aqui (statusEditavel = false): status e saída nem vão.
 */
export function corpoDaEdicao(v: ValoresForm, { statusEditavel }: { statusEditavel: boolean }): Record<string, unknown> {
  const corpo: Record<string, unknown> = comuns(v);
  if (statusEditavel) {
    const ativo = v.status === "ativo";
    corpo.status = vazioNull(v.status);
    corpo.dataSaida = ativo ? null : vazioNull(v.dataSaida);
    corpo.motivoSaida = ativo ? null : vazioNull(v.motivoSaida);
  }
  return corpo;
}

/** Animal que pode ser escolhido como pai ou mãe no formulário. */
export type Candidato = { codigo: string; nome: string | null; especie: Especie; sexo: Sexo; status: StatusAnimal };

/** Só o que o formulário usa da lista (o resto não vai para o navegador). */
export function candidatos(itens: readonly Candidato[]): Candidato[] {
  return itens.map(({ codigo, nome, especie, sexo, status }) => ({ codigo, nome, especie, sexo, status }));
}

export type ErroDeCampo = { campo: string; mensagem: string };

/** Erros da API na ordem dos campos na tela; campos que a tela não tem vão no fim (só no resumo). */
export function ordenarErros(campos: Record<string, string>, ordem: readonly string[]): ErroDeCampo[] {
  const lista = Object.entries(campos).map(([campo, mensagem]) => ({ campo, mensagem: String(mensagem) }));
  const pos = (c: string) => (ordem.includes(c) ? ordem.indexOf(c) : ordem.length);
  return lista.sort((a, b) => pos(a.campo) - pos(b.campo));
}

// ---------- Ficha ----------

export const ABAS_FICHA = [
  { chave: "resumo", rotulo: "Resumo" },
  { chave: "pesagens", rotulo: "Pesagens" },
  { chave: "movimentacoes", rotulo: "Movimentações" },
  { chave: "genealogia", rotulo: "Reprodução/genealogia" },
  { chave: "manejo", rotulo: "Manejo e sanidade" },
  { chave: "custos", rotulo: "Alimentação/custos" },
  { chave: "documentos", rotulo: "Documentos e fotos" },
] as const;
export type ChaveAba = (typeof ABAS_FICHA)[number]["chave"];

export function lerAba(v: unknown): ChaveAba {
  return ABAS_FICHA.find((a) => a.chave === v)?.chave ?? "resumo";
}

export function hrefAba(codigo: string, aba: ChaveAba, lote: number | null = null): string {
  const base = `/animais/${encodeURIComponent(codigo)}`;
  const q = new URLSearchParams();
  if (aba !== "resumo") q.set("aba", aba);
  if (lote !== null) q.set("lote", String(lote));
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

/** Lote de onde a pessoa abriu a ficha (?lote=3), para o "Voltar" levar de volta a ele. */
export function lerLoteDeOrigem(v: unknown): number | null {
  return typeof v === "string" && /^[1-9]\d{0,8}$/.test(v) ? Number(v) : null;
}

/** Mesmo formato de código da API ("BOI-012"). */
export function codigoValido(c: string): boolean {
  return /^[A-Z]{3}-\d{3,6}$/.test(c);
}

export function textoIdade(meses: number | null): string {
  if (meses === null || !Number.isFinite(meses) || meses < 0) return "—";
  if (meses < 1) return "Menos de 1 mês";
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const txtMeses = resto === 1 ? "1 mês" : `${resto} meses`;
  if (anos === 0) return txtMeses;
  const txtAnos = anos === 1 ? "1 ano" : `${anos} anos`;
  return resto === 0 ? txtAnos : `${txtAnos} e ${txtMeses}`;
}

/** GMD sempre com 3 casas: "0,629 kg/dia". */
export function gmdTexto(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "—";
  const abs = Math.abs(v).toFixed(3).replace(".", ",");
  return `${v < 0 && Math.abs(v) >= 0.0005 ? "−" : ""}${abs} kg/dia`;
}

export function contagemAnimais(n: number): string {
  if (n === 0) return "Nenhum animal";
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ${n === 1 ? "animal" : "animais"}`;
}

/** Mensagem que a ficha mostra depois de salvar (?salvo=criado|editado|pesagem). */
export function avisoSalvo(v: unknown): string | null {
  if (v === "criado") return "Animal cadastrado.";
  if (v === "editado") return "Alterações salvas.";
  if (v === "pesagem") return "Pesagem registrada.";
  return null;
}

// ---------- Rótulos (os mesmos de app/api/src/regras.mjs) ----------

/** Rótulo de uma chave que veio da API: só chaves próprias do mapa ("constructor" não vira função). */
export function rotuloDe(mapa: Readonly<Record<string, string>>, chave: string | number, reserva: string): string {
  return Object.hasOwn(mapa, chave) ? mapa[chave] : reserva;
}

export const ROTULO_ESPECIE: Record<Especie, string> = { bovino: "Bovino", ovino: "Ovino", equino: "Equino" };
export const ROTULO_SEXO: Record<Sexo, string> = { M: "Macho", F: "Fêmea" };
export const ROTULO_STATUS: Record<StatusAnimal, string> = {
  ativo: "Ativo",
  vendido: "Vendido",
  morto: "Morto",
  baixado: "Baixado (perdido/inativo)",
};
const ROTULO_ORIGEM: Record<string, string> = {
  inicial: "Já estava na fazenda",
  compra: "Compra",
  nascimento: "Nascimento",
  transferencia: "Transferência",
  outro: "Outro",
};
const ROTULO_CATEGORIA: Record<string, string> = {
  bezerro: "Bezerro", bezerra: "Bezerra", garrote: "Garrote", novilha: "Novilha", boi: "Boi", vaca: "Vaca", touro: "Touro",
  cordeiro: "Cordeiro", cordeira: "Cordeira", borrego: "Borrego", borrega: "Borrega", ovelha: "Ovelha", carneiro: "Carneiro",
  potro: "Potro", potra: "Potra", egua: "Égua", cavalo: "Cavalo", garanhao: "Garanhão",
};

export function rotuloCategoria(v: string | null): string {
  if (!v) return "—";
  return rotuloDe(ROTULO_CATEGORIA, v, v.charAt(0).toUpperCase() + v.slice(1));
}

export const ROTULO_EVENTO: Record<string, string> = {
  entrada: "Entrada",
  pesagem: "Pesagem",
  venda: "Venda",
  morte: "Morte",
  baixa: "Baixa",
  alteracao: "Cadastro",
  transferencia: "Transferência",
};

/** "2026-11-29T17:05:00.000Z" -> "29/11/2026 às 14:05" no fuso dado (minutos de getTimezoneOffset). */
export function dataHora(iso: string, offsetMinutos?: number): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  const offset = offsetMinutos ?? new Date(ms).getTimezoneOffset();
  const d = new Date(ms - offset * 60_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} às ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export type NomesPorId = { lotes: Record<number, string>; locais: Record<number, string> };

const CAMPOS_DATA = new Set(["nascimento", "dataEntrada", "dataSaida"]);

/** Valor do "antes"/"depois" da auditoria em texto legível. */
export function valorDeAuditoria(campo: string, valor: unknown, nomes: NomesPorId): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  if (CAMPOS_DATA.has(campo) && typeof valor === "string") return data(valor);
  if (typeof valor === "number") {
    if (campo === "loteId") return rotuloDe(nomes.lotes, valor, `Lote ${valor}`);
    if (campo === "localId") return rotuloDe(nomes.locais, valor, `Local ${valor}`);
    if (campo === "pesoEntradaKg") return kg(valor);
    return String(valor);
  }
  const t = String(valor);
  if (campo === "sexo") return rotuloDe(ROTULO_SEXO, t, t);
  if (campo === "categoria") return rotuloCategoria(t);
  if (campo === "status") return rotuloDe(ROTULO_STATUS, t, t);
  if (campo === "origem") return rotuloDe(ROTULO_ORIGEM, t, t);
  if (campo === "especie") return rotuloDe(ROTULO_ESPECIE, t, t);
  return t;
}

// ---------- Visual novo da lista (plano 2026-11-30) ----------

export type ContagemEspecie = Record<"todos" | Especie, number>;

/** Abas por espécie (D7): quantos animais de cada espécie a lista tem. */
export function contagemPorEspecie(itens: readonly { especie: Especie }[]): ContagemEspecie {
  const c: ContagemEspecie = { todos: itens.length, bovino: 0, ovino: 0, equino: 0 };
  for (const a of itens) if (a.especie === "bovino" || a.especie === "ovino" || a.especie === "equino") c[a.especie] += 1;
  return c;
}

/** Coluna GMD (D6): "+0,850 kg/dia" (verde), "−0,120 kg/dia" (âmbar), "0,000 kg/dia" ou "—". */
export function textoGmd(g: number | null | undefined): { texto: string; sinal: "positivo" | "negativo" | null } {
  if (typeof g !== "number" || !Number.isFinite(g)) return { texto: "—", sinal: null };
  const abs = Math.abs(g).toFixed(3).replace(".", ",");
  if (Math.abs(g) < 0.0005) return { texto: `${abs} kg/dia`, sinal: null };
  return g > 0 ? { texto: `+${abs} kg/dia`, sinal: "positivo" } : { texto: `−${abs} kg/dia`, sinal: "negativo" };
}
