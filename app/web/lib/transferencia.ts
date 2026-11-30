// Transferência de animais (Parte 4): códigos da URL, formulário -> JSON e textos.
// Funções puras. A API confere tudo e grava tudo ou nada (D1).

/** Mesmo limite da API (LIMITES_TRANSFERENCIA.animais). */
export const LIMITE_ANIMAIS = 200;
export const LIMITE_MOTIVO = 200;

const RE_CODIGO = /^[A-Z]{3}-\d{3,6}$/;

/**
 * ?animais=BOI-001,BOI-002 (ou repetido) -> códigos válidos, em maiúsculas e sem repetir.
 * Lê no máximo LIMITE_ANIMAIS itens; o que não tem o formato e o que passa do limite só são
 * contados em `ignorados` (o texto não volta para a tela).
 */
export function lerCodigos(v: string | string[] | undefined): { codigos: string[]; ignorados: number } {
  const partes = (Array.isArray(v) ? v : v === undefined ? [] : [v]).flatMap((x) => x.split(","));
  const codigos: string[] = [];
  let lidos = 0;
  let ignorados = 0;
  for (const p of partes) {
    const c = p.trim().toUpperCase();
    if (c === "") continue;
    if (lidos >= LIMITE_ANIMAIS) {
      ignorados++;
      continue;
    }
    lidos++;
    if (!RE_CODIGO.test(c)) ignorados++;
    else if (!codigos.includes(c)) codigos.push(c);
  }
  return { codigos, ignorados };
}

/** Aviso dos códigos ignorados: só a quantidade. */
export function textoIgnorados(n: number): string | null {
  if (n <= 0) return null;
  return `${n} ${n === 1 ? "código ignorado" : "códigos ignorados"} (fora do formato BOI-001).`;
}

/** Endereço da tela de transferência; `lote` = o lote de onde a pessoa veio (para voltar). */
export function hrefTransferir(codigos: readonly string[], origem?: { lote?: number }): string {
  const lista = codigos.map((c) => encodeURIComponent(c)).join(",");
  const lote = origem?.lote !== undefined ? `&lote=${encodeURIComponent(String(origem.lote))}` : "";
  return `/animais/transferir?animais=${lista}${lote}`;
}

/** Marca ou desmarca um código, mantendo a ordem. */
export function alternar(selecionados: readonly string[], codigo: string): string[] {
  return selecionados.includes(codigo) ? selecionados.filter((c) => c !== codigo) : [...selecionados, codigo];
}

/**
 * lote: "" = continua no lote atual, "sem" = sai do lote, "4" = vai para o lote 4.
 * local: "" = o local do lote de destino (ou o atual, se o lote não muda), "2" = o local 2.
 */
export type ValoresTransferencia = { lote: string; local: string; data: string; motivo: string };

export const CAMPOS_FORM_TRANSFERENCIA = ["animais", "loteDestinoId", "semLote", "localDestinoId", "data", "motivo"] as const;

const RE_ID = /^[1-9]\d{0,8}$/;
const vazioNull = (v: string): string | null => (v.trim() === "" ? null : v.trim());

/** Corpo do POST /api/movimentacoes. Sem destino, nenhuma chave de destino vai (a API recusa). */
export function corpoDaTransferencia(codigos: readonly string[], v: ValoresTransferencia): Record<string, unknown> {
  const corpo: Record<string, unknown> = { animais: [...codigos] };
  if (v.lote === "sem") corpo.semLote = true;
  else if (v.lote !== "") corpo.loteDestinoId = RE_ID.test(v.lote) ? Number(v.lote) : v.lote;
  if (v.local !== "") corpo.localDestinoId = RE_ID.test(v.local) ? Number(v.local) : v.local;
  corpo.data = vazioNull(v.data);
  corpo.motivo = vazioNull(v.motivo);
  return corpo;
}

/** Erro de cada animal na resposta 400 ({ animais: { "BOI-001": "..." } }); só textos. */
export function errosDosAnimais(json: unknown): Record<string, string> {
  const saida: Record<string, string> = Object.create(null);
  if (!json || typeof json !== "object") return saida;
  const mapa = (json as { animais?: unknown }).animais;
  if (!mapa || typeof mapa !== "object" || Array.isArray(mapa)) return saida;
  for (const [codigo, msg] of Object.entries(mapa)) if (typeof msg === "string") saida[codigo] = msg;
  return saida;
}

export function textoTransferidos(n: number): string {
  return n === 1 ? "1 animal transferido." : `${n} animais transferidos.`;
}

/** Resumo do destino escolhido, para o botão de confirmar e o resultado. */
export function textoDestino({ loteNome, localNome, semLote }: { loteNome: string | null; localNome: string | null; semLote: boolean }): string {
  const lote = semLote ? "Sem lote" : loteNome ? `Lote ${loteNome}` : "Mesmo lote";
  const local = localNome ?? (loteNome && !semLote ? "local do lote" : "mesmo local");
  return `${lote} · ${local}`;
}
