// Hosts aceitos pelo site (proteção contra DNS rebinding, a mesma regra da API).
// Padrão fechado: sem FAZENDA_HOSTS, só os 3 endereços locais. No servidor (Parte 10),
// FAZENDA_HOSTS traz o domínio exato (ex.: nome.up.railway.app), separado por vírgula.
// Não há curinga nem sufixo genérico: entrada inválida, "*" ou vazia é descartada.

export const HOSTS_LOCAIS: readonly string[] = ["127.0.0.1", "localhost", "[::1]"];

// Mesma regra da API (app/api/src/producao.mjs): rótulos separados por um ponto, sem "." solto.
const RE_HOST_EXTRA = /^(?=.{1,100}$)[a-z0-9-]+(\.[a-z0-9-]+)*$/;
const RE_HOST_PEDIDO = /^(\[[0-9a-f:]+\]|[a-z0-9.-]+)(?::\d{1,5})?$/i;

// Lê FAZENDA_HOSTS: minúsculas, sem espaços e sem porta; o que não passar na regra sai.
export function lerHostsExtras(env: Record<string, string | undefined>): string[] {
  const bruto = env.FAZENDA_HOSTS;
  if (typeof bruto !== "string") return [];
  const hosts = new Set<string>();
  for (const parte of bruto.split(",")) {
    const host = parte.trim().toLowerCase().replace(/:\d{1,5}$/, "");
    if (RE_HOST_EXTRA.test(host)) hosts.add(host);
  }
  return [...hosts];
}

// Confere o cabeçalho Host do pedido (com ou sem porta) contra os locais e os extras.
export function hostPermitido(host: string | null | undefined, extras: readonly string[] = []): boolean {
  if (typeof host !== "string" || host.length > 100) return false;
  const m = RE_HOST_PEDIDO.exec(host.trim());
  if (!m) return false;
  const nome = m[1].toLowerCase();
  return HOSTS_LOCAIS.includes(nome) || extras.includes(nome);
}
