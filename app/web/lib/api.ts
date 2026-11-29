// Chamadas do servidor do Next para a API local (nunca rodam no navegador).
// Sem cache: cada abertura do Dashboard lê o banco de novo.
import { urlDaApi } from "./config.ts";
import { montarQuery } from "./filtros.ts";
import type { Filtros } from "./filtros.ts";
import type { Dashboard, OpcoesFiltro } from "./tipos.ts";

const API = urlDaApi(process.env.API_URL);
const ESPERA_MS = 5000;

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
