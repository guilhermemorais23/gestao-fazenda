// Envio de formulário para a API (pelo repasse /api/* do Next) e leitura da resposta.
// interpretarResposta é pura (testada); enviarJson só roda no navegador.

import { cabecalhosEscrita, modoDoBody } from "./modo.ts";
import type { ModoFazenda } from "./tipos.ts";

export type RespostaEnvio =
  | { tipo: "ok"; json: Record<string, unknown> }
  | { tipo: "campos"; erro: string; campos: Record<string, string>; json: Record<string, unknown> }
  | { tipo: "confirmar"; erro: string; avisos: Record<string, string> }
  | { tipo: "nao-encontrado" }
  | { tipo: "erro"; erro: string | null }
  | { tipo: "rede" };

const ehObjeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/** Resposta da API em um formato só. Erros por campo viram textos; o resto da resposta vai em json. */
export function interpretarResposta(status: number, corpo: unknown): RespostaEnvio {
  const json = ehObjeto(corpo) ? corpo : {};
  if (status >= 200 && status < 300) return { tipo: "ok", json };
  if (status === 404) return { tipo: "nao-encontrado" };
  const erro = typeof json.erro === "string" ? json.erro : null;
  if (status === 400 && ehObjeto(json.campos)) {
    const campos: Record<string, string> = Object.create(null);
    for (const [k, v] of Object.entries(json.campos)) if (typeof v === "string") campos[k] = v;
    return { tipo: "campos", erro: erro ?? "Confira os campos marcados.", campos, json };
  }
  // 409 da pesagem (D2): peso fora da faixa; a tela mostra os avisos e pede confirmação.
  if (status === 409 && json.precisaConfirmar === true && ehObjeto(json.avisos)) {
    const avisos: Record<string, string> = Object.create(null);
    for (const [k, v] of Object.entries(json.avisos)) if (typeof v === "string") avisos[k] = v;
    return { tipo: "confirmar", erro: erro ?? "Confira os pesos e confirme.", avisos };
  }
  // 400, 409 e 413 trazem uma mensagem em português; 415 e 5xx não dizem nada útil para a pessoa.
  return { tipo: "erro", erro: status === 400 || status === 409 || status === 413 ? erro : null };
}

export async function enviarJson(url: string, method: "POST" | "PUT" | "PATCH", corpo: unknown): Promise<RespostaEnvio> {
  let resposta: Response;
  try {
    resposta = await fetch(url, {
      method,
      headers: cabecalhosEscrita(modoDaPagina()),
      body: JSON.stringify(corpo),
    });
  } catch {
    return { tipo: "rede" };
  }
  const json: unknown = await resposta.json().catch(() => null);
  return interpretarResposta(resposta.status, json);
}

/**
 * Parte 11 (D7): modo da página aberta, lido do <body data-modo>. Vai em toda escrita: se outra aba
 * trocou o modo, a API responde 409 com a mensagem e nada é gravado no banco errado.
 */
export function modoDaPagina(): ModoFazenda | null {
  return typeof document === "undefined" ? null : modoDoBody(document.body.dataset.modo);
}

export const SEM_RESPOSTA = "Não foi possível salvar agora. A API está ligada? Tente de novo.";
