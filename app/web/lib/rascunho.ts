// v1.1.2: rascunho do formulário enquanto a pessoa vai cadastrar um local/lote/produto pelo "+".
// Fica só neste navegador (sessionStorage) e só para a volta do "+": abrir a tela de novo, sem ser
// pela volta, começa em branco. Aqui ficam as regras puras (testadas no Node).

export const PARAM_CRIADO = "criado";

/** A tela do formulário, sem o ?criado= que a volta acrescenta. */
export function chaveTela(pathname: string, search: string): string {
  const p = new URLSearchParams(search);
  p.delete(PARAM_CRIADO);
  const s = p.toString();
  return s ? `${pathname}?${s}` : pathname;
}

export const chaveRascunho = (tela: string, parte: string) => `fazenda:rascunho:${parte}:${tela}`;
export const chaveVolta = (tela: string) => `fazenda:rascunho-volta:${tela}`;

/** Endereço de volta com o id do item criado, para o formulário já deixar escolhido. */
export function comCriado(volta: string, id: number | null | undefined): string {
  if (typeof id !== "number" || !Number.isInteger(id) || id < 1) return volta;
  const [caminho, busca = ""] = volta.split("?");
  const p = new URLSearchParams(busca);
  p.set(PARAM_CRIADO, String(id));
  return `${caminho}?${p.toString()}`;
}

/** Junta o rascunho guardado aos valores atuais (só chaves que existem e do mesmo tipo) e escolhe o item novo. */
export function restaurar<T extends object>(atual: T, guardado: unknown, campo: string | null, criado: string | null): T {
  const r = { ...atual } as Record<string, unknown>;
  if (guardado && typeof guardado === "object" && !Array.isArray(guardado)) {
    for (const [k, v] of Object.entries(guardado as Record<string, unknown>)) {
      if (Object.hasOwn(r, k) && typeof v === typeof r[k]) r[k] = v;
    }
  }
  if (campo && criado && /^\d{1,9}$/.test(criado) && Object.hasOwn(r, campo) && typeof r[campo] === "string") r[campo] = criado;
  return r as T;
}
