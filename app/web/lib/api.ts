// Chamadas do servidor do Next para a API local (nunca rodam no navegador).
// Sem cache: cada abertura do Dashboard lê o banco de novo.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { urlDaApi } from "./config.ts";
import { COOKIE_MODO, cabecalhoCookie } from "./modo.ts";
import { montarQuery } from "./filtros.ts";
import type { Filtros } from "./filtros.ts";
import { queryDosFiltros, FILTROS_ANIMAIS_PADRAO } from "./animais.ts";
import type { FiltrosAnimais } from "./animais.ts";
import type {
  Configuracoes,
  Dashboard,
  DetalheLocal,
  DetalheLote,
  FichaAnimal,
  ListaAnimais,
  ListaLocais,
  ListaLotes,
  DetalheEntrada,
  DetalheProduto,
  ListaAlimentacao,
  ListaEstoque,
  ListaPesagens,
  OpcoesEstoque,
  OpcoesAnimais,
  OpcoesEntradas,
  OpcoesFiltro,
  OpcoesLotes,
  OpcoesPesagens,
  DetalheFornecedor,
  DetalheLancamento,
  DetalheVenda,
  ListaCompras,
  ListaFinanceiro,
  ListaFornecedores,
  ListaVendas,
  OpcoesFinanceiro,
  OpcoesVendas,
  Sessao,
  Inicio,
  DetalheFuncionario,
  DetalheManejo,
  ListaAlertasCompleta,
  ListaAtividades,
  ListaEquipe,
  ListaManejos,
  ListaReproducao,
  OpcoesAtividades,
  OpcoesManejo,
  OpcoesReproducao,
  InfoRelatorio,
  Relatorio,
} from "./tipos.ts";
import { queryApiFinanceiro } from "./financeiro.ts";
import type { FiltrosFinanceiro, PeriodoFinanceiro } from "./financeiro.ts";

const API = urlDaApi(process.env.API_URL);
const ESPERA_MS = 5000;

type Resultado<T> = { dados: T } | { naoEncontrado: true } | null;

// Parte 8: o servidor do Next repassa o cookie da sessão para a API. Sem sessão (401) vai para o
// login; perfil sem acesso (403) vai para "Sem acesso". O redirect fica fora do try (ele lança).
// Parte 11: repassa também o cookie do modo (fazenda do cliente ou demonstração).
async function cabecalhos(): Promise<Record<string, string> | null> {
  const c = await cookies();
  const sessao = c.get(COOKIE_SESSAO)?.value;
  if (!sessao) return null;
  const cookie = cabecalhoCookie(sessao, c.get(COOKIE_MODO)?.value);
  return cookie ? { cookie } : null;
}

async function chamar(caminho: string): Promise<Response | null> {
  const headers = (await cabecalhos()) ?? {};
  let resposta: Response;
  try {
    resposta = await fetch(`${API}${caminho}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(ESPERA_MS),
      headers,
    });
  } catch (erro) {
    console.error(`[web] API não respondeu em ${caminho}: ${(erro as Error).message}`);
    return null;
  }
  if (resposta.status === 401) redirect("/login");
  if (resposta.status === 403) redirect("/sem-acesso");
  return resposta;
}

export const COOKIE_SESSAO = "fazenda_sessao";

/** Quem está logado (null = sem sessão ou API fora). Não redireciona: o layout usa em toda página. */
/** Telas de cadastro (B3): quem não é administrador vai para "Sem acesso" antes de ver o formulário. */
export async function exigirAdministrador(): Promise<void> {
  const s = await buscarSessao();
  if (s?.login && s.usuario.perfil !== "administrador") redirect("/sem-acesso");
}

export async function buscarSessao(): Promise<Sessao | null> {
  const headers = await cabecalhos();
  if (!headers) return null;
  try {
    const r = await fetch(`${API}/api/sessao`, { cache: "no-store", signal: AbortSignal.timeout(ESPERA_MS), headers });
    return r.ok ? ((await r.json()) as Sessao) : null;
  } catch {
    return null;
  }
}

/** GET na API. null se ela estiver desligada, demorar ou responder erro; 404 vem separado. */
async function buscarComStatus<T>(caminho: string): Promise<Resultado<T>> {
  const resposta = await chamar(caminho);
  if (!resposta) return null;
  try {
    if (resposta.status === 404) return { naoEncontrado: true };
    if (!resposta.ok) {
      console.error(`[web] API respondeu ${resposta.status} em ${caminho}`);
      return null;
    }
    return { dados: (await resposta.json()) as T };
  } catch (erro) {
    console.error(`[web] API não respondeu em ${caminho}: ${(erro as Error).message}`);
    return null;
  }
}

/** GET na API; null se ela estiver desligada, demorar ou responder erro. */
async function buscar<T>(caminho: string): Promise<T | null> {
  const resposta = await chamar(caminho);
  if (!resposta) return null;
  try {
    if (!resposta.ok) {
      console.error(`[web] API respondeu ${resposta.status} em ${caminho}`);
      return null;
    }
    return (await resposta.json()) as T;
  } catch (erro) {
    console.error(`[web] API não respondeu em ${caminho}: ${(erro as Error).message}`);
    return null;
  }
}

/** Parte 11 (D12): modo e contagens para as boas-vindas; null = API fora (ou antiga): sem boas-vindas. */
export function buscarInicio(): Promise<Inicio | null> {
  return buscar<Inicio>("/api/inicio");
}

export function buscarFiltros(): Promise<OpcoesFiltro | null> {
  return buscar<OpcoesFiltro>("/api/filtros");
}

export function buscarDashboard(filtros: Filtros): Promise<Dashboard | null> {
  // Mesmos parâmetros da URL da tela: "/?periodo=90" -> "/api/dashboard?periodo=90".
  return buscar<Dashboard>(`/api/dashboard${montarQuery(filtros).slice(1)}`);
}

// ---------- Animais (Parte 3) ----------

export function buscarOpcoesAnimais(): Promise<OpcoesAnimais | null> {
  return buscar<OpcoesAnimais>("/api/animais/opcoes");
}

export function buscarAnimais(filtros: FiltrosAnimais): Promise<ListaAnimais | null> {
  return buscar<ListaAnimais>(`/api/animais${queryDosFiltros(filtros)}`);
}

/** Todos os animais (inclusive vendidos e mortos), para escolher pai e mãe no formulário. */
export function buscarTodosAnimais(): Promise<ListaAnimais | null> {
  return buscarAnimais({ ...FILTROS_ANIMAIS_PADRAO, status: "todos" });
}

/** Ficha do animal: { dados }, { naoEncontrado } ou null (API fora do ar). */
export function buscarFicha(codigo: string): Promise<Resultado<FichaAnimal>> {
  return buscarComStatus<FichaAnimal>(`/api/animais/${encodeURIComponent(codigo)}`);
}

// ---------- Lotes e locais (Parte 4) ----------

export function buscarLotes(): Promise<ListaLotes | null> {
  return buscar<ListaLotes>("/api/lotes");
}

export function buscarOpcoesLotes(): Promise<OpcoesLotes | null> {
  return buscar<OpcoesLotes>("/api/lotes/opcoes");
}

/** Detalhe do lote: { dados }, { naoEncontrado } ou null (API fora do ar). */
export function buscarLote(id: number): Promise<Resultado<DetalheLote>> {
  return buscarComStatus<DetalheLote>(`/api/lotes/${encodeURIComponent(String(id))}`);
}

export function buscarLocais(): Promise<ListaLocais | null> {
  return buscar<ListaLocais>("/api/locais");
}

/** Detalhe do local: { dados }, { naoEncontrado } ou null (API fora do ar). */
export function buscarLocal(id: number): Promise<Resultado<DetalheLocal>> {
  return buscarComStatus<DetalheLocal>(`/api/locais/${encodeURIComponent(String(id))}`);
}

// ---------- Entrada e pesagem (Parte 5) ----------

export function buscarOpcoesEntradas(): Promise<OpcoesEntradas | null> {
  return buscar<OpcoesEntradas>("/api/entradas/opcoes");
}

/** Resumo da entrada: { dados }, { naoEncontrado } ou null (API fora do ar). */
export function buscarEntrada(id: number): Promise<Resultado<DetalheEntrada>> {
  return buscarComStatus<DetalheEntrada>(`/api/entradas/${encodeURIComponent(String(id))}`);
}

export function buscarOpcoesPesagens(): Promise<OpcoesPesagens | null> {
  return buscar<OpcoesPesagens>("/api/pesagens/opcoes");
}

export function buscarPesagens(filtros: Filtros, pagina = 1, busca = ""): Promise<ListaPesagens | null> {
  // Mesmos parâmetros da URL da tela: "/pesagens?periodo=90" -> "/api/pesagens?periodo=90".
  // A API pagina no banco (20 por página): a tela nunca recebe a lista inteira.
  const p = new URLSearchParams(montarQuery(filtros).slice(2));
  if (pagina > 1) p.set("pagina", String(pagina));
  if (busca) p.set("q", busca);
  const q = p.toString();
  return buscar<ListaPesagens>(`/api/pesagens${q ? `?${q}` : ""}`);
}

// ---------- Estoque e alimentação (Parte 6) ----------

export function buscarEstoque(): Promise<ListaEstoque | null> {
  return buscar<ListaEstoque>("/api/estoque");
}

export function buscarOpcoesEstoque(): Promise<OpcoesEstoque | null> {
  return buscar<OpcoesEstoque>("/api/estoque/opcoes");
}

/** Produto e histórico: { dados }, { naoEncontrado } ou null (API fora do ar). */
export function buscarProduto(id: number): Promise<Resultado<DetalheProduto>> {
  return buscarComStatus<DetalheProduto>(`/api/estoque/produtos/${encodeURIComponent(String(id))}`);
}

/** Fornecimentos e custo por lote no período (a espécie não filtra aqui). */
export function buscarAlimentacao(filtros: Filtros): Promise<ListaAlimentacao | null> {
  return buscar<ListaAlimentacao>(`/api/alimentacao${montarQuery({ ...filtros, especie: null }).slice(1)}`);
}

// ---------- Financeiro, vendas e compras (Parte 7) ----------

export function buscarFinanceiro(f: FiltrosFinanceiro): Promise<ListaFinanceiro | null> {
  return buscar<ListaFinanceiro>(`/api/financeiro${queryApiFinanceiro(f)}`);
}

export function buscarOpcoesFinanceiro(): Promise<OpcoesFinanceiro | null> {
  return buscar<OpcoesFinanceiro>("/api/financeiro/opcoes");
}

/** Painel do Financeiro: só o período vale (variação, 6 meses, últimas e a vencer). */
export function buscarPainelFinanceiro(periodo: PeriodoFinanceiro): Promise<import("./tipos.ts").PainelFinanceiro | null> {
  return buscar<import("./tipos.ts").PainelFinanceiro>(`/api/financeiro/painel?periodo=${encodeURIComponent(String(periodo))}`);
}

/** Lançamento: { dados }, { naoEncontrado } ou null (API fora do ar). */
export function buscarLancamento(id: number): Promise<Resultado<DetalheLancamento>> {
  return buscarComStatus<DetalheLancamento>(`/api/financeiro/lancamentos/${encodeURIComponent(String(id))}`);
}

export function buscarVendas(): Promise<ListaVendas | null> {
  return buscar<ListaVendas>("/api/vendas");
}

export function buscarOpcoesVendas(): Promise<OpcoesVendas | null> {
  return buscar<OpcoesVendas>("/api/vendas/opcoes");
}

export function buscarVenda(id: number): Promise<Resultado<DetalheVenda>> {
  return buscarComStatus<DetalheVenda>(`/api/vendas/${encodeURIComponent(String(id))}`);
}

export function buscarCompras(periodo: PeriodoFinanceiro): Promise<ListaCompras | null> {
  return buscar<ListaCompras>(`/api/compras?periodo=${encodeURIComponent(String(periodo))}`);
}

export function buscarFornecedores(): Promise<ListaFornecedores | null> {
  return buscar<ListaFornecedores>("/api/fornecedores");
}

export function buscarFornecedor(id: number): Promise<Resultado<DetalheFornecedor>> {
  return buscarComStatus<DetalheFornecedor>(`/api/fornecedores/${encodeURIComponent(String(id))}`);
}

// ---------- Parte 8 ----------

const q = (params: Record<string, string | null | undefined>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) u.set(k, v);
  const t = u.toString();
  return t ? `?${t}` : "";
};

export const buscarManejos = (tipo: string | null) => buscar<ListaManejos>(`/api/manejo/sanidade${q({ tipo })}`);
export const buscarOpcoesManejo = () => buscar<OpcoesManejo>("/api/manejo/sanidade/opcoes");
export const buscarManejo = (id: number) => buscarComStatus<DetalheManejo>(`/api/manejo/sanidade/${id}`);
export const buscarReproducao = () => buscar<ListaReproducao>("/api/manejo/reproducao");
export const buscarOpcoesReproducao = () => buscar<OpcoesReproducao>("/api/manejo/reproducao/opcoes");
export const buscarAtividades = (status: string | null) => buscar<ListaAtividades>(`/api/atividades${q({ status })}`);
export const buscarOpcoesAtividades = () => buscar<OpcoesAtividades>("/api/atividades/opcoes");
export const buscarEquipe = () => buscar<ListaEquipe>("/api/equipe");
export const buscarFuncionario = (id: number) => buscarComStatus<DetalheFuncionario>(`/api/equipe/${id}`);
export const buscarAlertas = (status: string | null, tipo: string | null) => buscar<ListaAlertasCompleta>(`/api/alertas${q({ status, tipo })}`);
export const buscarRelatorios = () => buscar<{ relatorios: InfoRelatorio[] }>("/api/relatorios");
export const buscarRelatorio = (chave: string, periodo: string | null) => buscarComStatus<Relatorio>(`/api/relatorios/${encodeURIComponent(chave)}${q({ periodo })}`);
export const buscarConfiguracoes = () => buscar<Configuracoes>("/api/configuracoes");

/**
 * Sino do cabeçalho: quantos alertas novos há. Não redireciona (roda no layout de toda página);
 * null = sem sessão, API fora ou resposta estranha (o sino fica sem o ponto).
 */
export async function contarAlertasNovos(): Promise<number | null> {
  const headers = await cabecalhos();
  if (!headers) return null;
  try {
    const r = await fetch(`${API}/api/alertas?status=novo`, { cache: "no-store", signal: AbortSignal.timeout(ESPERA_MS), headers });
    if (!r.ok) return null;
    const n = ((await r.json()) as Partial<ListaAlertasCompleta>).contagem?.novo;
    return typeof n === "number" && Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}
