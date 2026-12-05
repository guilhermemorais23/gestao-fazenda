// "+ Novo local" e "+ Novo lote" direto no formulário (v1.1.0). Na fazenda nova do cliente não há
// local nem lote, e o Local é obrigatório no cadastro do animal: sem isto, não dava para salvar.
// Aqui ficam só as regras (testadas no Node); a API confere tudo de novo ao criar.

export const NOVO_ITEM = "__novo__";
export const MAX_NOME_ITEM = 60;

export type Opcao = { valor: string; rotulo: string };

/** Tipos de local que recebem animal (o galpão/depósito fica de fora, como na API). */
export const TIPOS_LOCAL_ANIMAL: readonly Opcao[] = [
  { valor: "pasto", rotulo: "Pasto" },
  { valor: "piquete", rotulo: "Piquete" },
  { valor: "curral", rotulo: "Curral" },
  { valor: "confinamento", rotulo: "Confinamento" },
  { valor: "baia", rotulo: "Baia" },
];

export const OBJETIVOS_LOTE: readonly Opcao[] = [
  { valor: "cria", rotulo: "Cria" },
  { valor: "recria", rotulo: "Recria" },
  { valor: "engorda", rotulo: "Engorda" },
  { valor: "confinamento", rotulo: "Confinamento" },
  { valor: "reproducao", rotulo: "Reprodução" },
  { valor: "outro", rotulo: "Outro" },
];

type Corpo = { corpo: Record<string, string | number> } | { erro: string };

function nomeLimpo(nome: string, oQue: string): string | { erro: string } {
  const n = nome.trim().replace(/\s+/g, " ");
  if (!n) return { erro: `Escreva o nome do ${oQue}.` };
  if (n.length > MAX_NOME_ITEM) return { erro: `Use até ${MAX_NOME_ITEM} caracteres.` };
  return n;
}

export function corpoNovoLocal(nome: string, tipo: string): Corpo {
  const n = nomeLimpo(nome, "local");
  if (typeof n !== "string") return n;
  if (!TIPOS_LOCAL_ANIMAL.some((t) => t.valor === tipo)) return { erro: "Escolha o tipo do local." };
  return { corpo: { nome: n, tipo } };
}

export function corpoNovoLote(nome: string, objetivo: string, especie: string | null, localId: string): Corpo {
  if (!especie) return { erro: "Escolha a espécie primeiro." };
  const id = Number(localId);
  if (!localId || !Number.isInteger(id) || id < 1) return { erro: "Escolha (ou crie) o local primeiro: o lote fica num local." };
  const n = nomeLimpo(nome, "lote");
  if (typeof n !== "string") return n;
  if (!OBJETIVOS_LOTE.some((o) => o.valor === objetivo)) return { erro: "Escolha o objetivo do lote." };
  return { corpo: { nome: n, especie, objetivo, localId: id } };
}

/** Lê a resposta do POST: 201 com { id } = criado; senão, a mensagem do campo "nome" ou a geral. */
export function lerCriado(status: number, json: unknown): { id: number } | { erro: string } {
  const c = json && typeof json === "object" ? (json as { id?: unknown; erro?: unknown; campos?: Record<string, unknown> }) : {};
  if (status === 201 && Number.isInteger(c.id)) return { id: c.id as number };
  const doCampo = c.campos && typeof c.campos === "object" ? Object.values(c.campos).find((v) => typeof v === "string") : undefined;
  if (typeof doCampo === "string") return { erro: doCampo };
  if (typeof c.erro === "string") return { erro: c.erro };
  return { erro: "Não foi possível criar agora. Tente de novo." };
}

// ---------- Botão "+" ao lado do campo (v1.1.1) ----------

/** Telas de cadastro para onde o "+" leva. */
export const CADASTRO_NOVO = {
  local: { href: "/locais/novo", rotulo: "Cadastrar novo local" },
  lote: { href: "/lotes/novo", rotulo: "Cadastrar novo lote" },
  produto: { href: "/estoque/produtos/novo", rotulo: "Cadastrar novo produto" },
} as const;
export type TipoNovo = keyof typeof CADASTRO_NOVO;

/** Link do "+" com a volta para a tela em que a pessoa estava. */
export function hrefNovo(tipo: TipoNovo, voltar: string): string {
  const v = destinoSeguro(voltar);
  return v ? `${CADASTRO_NOVO[tipo].href}?voltar=${encodeURIComponent(v)}` : CADASTRO_NOVO[tipo].href;
}

/** ?voltar= só aceita caminho deste site ("/..."), nunca outro endereço ("//x", "/\x", "https:"). */
export function destinoSeguro(v: string | null | undefined): string | null {
  if (typeof v !== "string" || v.length > 300) return null;
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(v)) return null;
  return v;
}

/** Depois de cadastrar pelo "+": o endereço seguro de volta (?voltar=), ou null. */
export function voltarDoCadastro(busca: string): string | null {
  return destinoSeguro(new URLSearchParams(busca).get("voltar"));
}
