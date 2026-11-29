// Endereço da API usado pelo servidor do Next (busca dos dados e repasse de /api/*).
// Pode ser trocado com API_URL, mas só para outra porta nesta mesma máquina.

export const API_PADRAO = "http://127.0.0.1:4000";

const RE_LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):(\d{2,5})\/?$/;

export function urlDaApi(valor: string | undefined): string {
  const m = RE_LOCAL.exec(valor ?? "");
  if (!m || Number(m[2]) > 65535) return API_PADRAO;
  return `http://${m[1]}:${m[2]}`;
}
