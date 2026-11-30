// "+ Nova categoria" (campos Categoria): regras puras, testadas no Node. A API confere de novo.

export type ContextoCategoria = "animal" | "produto" | "fornecedor" | "receita" | "despesa";
export type OpcaoCategoria = { valor: string; rotulo: string };

/** Valor da opção "+ Nova categoria" no select (nunca vai para a API). */
export const NOVA_CATEGORIA = "__nova__";
export const MIN_CATEGORIA = 2;
/** O animal guarda a categoria em até 20 caracteres; os outros cadastros em até 30. */
export const maxCategoria = (contexto: ContextoCategoria) => (contexto === "animal" ? 20 : 30);

/** Corpo do POST /api/categorias, ou o erro para mostrar sem chamar a API. */
export function corpoCategoria(
  contexto: ContextoCategoria,
  especie: string | null,
  texto: string,
): { corpo: { contexto: ContextoCategoria; especie?: string; rotulo: string } } | { erro: string } {
  const rotulo = texto.replace(/\s+/g, " ").trim();
  if (contexto === "animal" && !especie) return { erro: "Escolha a espécie antes de criar a categoria." };
  if (rotulo.length < MIN_CATEGORIA) return { erro: `Escreva o nome da categoria (pelo menos ${MIN_CATEGORIA} letras).` };
  if (rotulo.length > maxCategoria(contexto)) return { erro: `O nome pode ter no máximo ${maxCategoria(contexto)} caracteres.` };
  return { corpo: contexto === "animal" ? { contexto, especie: especie as string, rotulo } : { contexto, rotulo } };
}

/** Lista do select: as que vieram da API + as criadas agora nesta tela (sem repetir). */
export function juntarCategorias<T extends OpcaoCategoria>(base: readonly T[], novas: readonly T[]): T[] {
  return [...base, ...novas.filter((n) => !base.some((b) => b.valor === n.valor))];
}
