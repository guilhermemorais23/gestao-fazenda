// Chamadas do servidor do Next para a API local (nunca rodam no navegador).
// Sem cache: cada abertura do Dashboard lê o banco de novo.
import { urlDaApi } from "./config.ts";
import { montarQuery } from "./filtros.ts";
import type { Filtros } from "./filtros.ts";
import { queryDosFiltros, FILTROS_ANIMAIS_PADRAO } from "./animais.ts";
import type { FiltrosAnimais } from "./animais.ts";
import type {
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
} from "./tipos.ts";
import { queryApiFinanceiro } from "./financeiro.ts";
import type { FiltrosFinanceiro, PeriodoFinanceiro } from "./financeiro.ts";

const API = urlDaApi(process.env.API_URL);
const ESPERA_MS = 5000;

type Resultado<T> = { dados: T } | { naoEncontrado: true } | null;

/** GET na API. null se ela estiver desligada, demorar ou responder erro; 404 vem separado. */
async function buscarComStatus<T>(caminho: string): Promise<Resultado<T>> {
  try {
    const resposta = await fetch(`${API}${caminho}`, { cache: "no-store", signal: AbortSignal.timeout(ESPERA_MS) });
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
  try {
    const resposta = await fetch(`${API}${caminho}`, { cache: "no-store", signal: AbortSignal.timeout(ESPERA_MS) });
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

export function buscarPesagens(filtros: Filtros): Promise<ListaPesagens | null> {
  // Mesmos parâmetros da URL da tela: "/pesagens?periodo=90" -> "/api/pesagens?periodo=90".
  return buscar<ListaPesagens>(`/api/pesagens${montarQuery(filtros).slice(1)}`);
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
