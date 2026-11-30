// Categorias novas ("+ Nova categoria" nos campos Categoria): além das fixas de cada cadastro,
// o usuário pode criar uma que a demo não conhece. Ficam na tabela categorias_extras e valem
// para o cadastro, a validação e os filtros daquele contexto. O valor gravado é o próprio rótulo.
import { CATEGORIAS, CATEGORIAS_PRODUTO } from "./regras.mjs";
import { CATEGORIAS_DESPESA, CATEGORIAS_FORNECEDOR, CATEGORIAS_RECEITA } from "./regras-financeiro.mjs";
import { USUARIO_DEMO, emTransacao, gravarAuditoria } from "./auditoria.mjs";

export const CONTEXTOS_CATEGORIA = ["animal", "produto", "fornecedor", "receita", "despesa"];
const ESPECIES = Object.keys(CATEGORIAS);
// O animal guarda a categoria em até 20 caracteres (schema); os outros em até 30.
const MAX = { animal: 20, produto: 30, fornecedor: 30, receita: 30, despesa: 30 };
const MIN = 2;

const chave = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Extras de um contexto (e espécie, para animal): [{ valor, rotulo, extra: true }]. */
export function categoriasExtras(db, contexto, especie = null) {
  return db
    .prepare("SELECT rotulo FROM categorias_extras WHERE contexto = ? AND (? IS NULL OR especie = ?) ORDER BY rotulo")
    .all(contexto, especie, especie)
    .map((r) => ({ valor: r.rotulo, rotulo: r.rotulo, extra: true }));
}

/** Categorias de animal por espécie, fixas + extras (extra vale para os dois sexos: sexo null). */
export function categoriasAnimalComExtras(db) {
  const r = {};
  for (const e of ESPECIES) r[e] = [...CATEGORIAS[e].map((c) => ({ ...c })), ...categoriasExtras(db, "animal", e).map((c) => ({ ...c, sexo: null }))];
  return r;
}

export const categoriasProdutoComExtras = (db) => [...CATEGORIAS_PRODUTO.map((c) => ({ ...c })), ...categoriasExtras(db, "produto")];
export const categoriasFornecedorComExtras = (db) => [...CATEGORIAS_FORNECEDOR.map((c) => ({ ...c })), ...categoriasExtras(db, "fornecedor")];
export const categoriasLancamentoComExtras = (db) => ({
  receita: [...CATEGORIAS_RECEITA, ...categoriasExtras(db, "receita").map((c) => c.valor)],
  despesa: [...CATEGORIAS_DESPESA, ...categoriasExtras(db, "despesa").map((c) => c.valor)],
});

// O que já existe no contexto (valor e rótulo), para não criar repetida.
function existentes(db, contexto, especie) {
  if (contexto === "animal") return categoriasAnimalComExtras(db)[especie];
  if (contexto === "produto") return categoriasProdutoComExtras(db);
  if (contexto === "fornecedor") return categoriasFornecedorComExtras(db);
  return categoriasLancamentoComExtras(db)[contexto].map((c) => ({ valor: c, rotulo: c }));
}

/** POST /api/categorias { contexto, especie?, rotulo }. Devolve { ok, categoria } | { ok: false, erros, status }. */
export function criarCategoria(db, entrada, { agora, usuario = USUARIO_DEMO }) {
  const erros = {};
  const permitidos = new Set(["contexto", "especie", "rotulo"]);
  const desconhecido = Object.keys(entrada).find((k) => !permitidos.has(k));
  if (desconhecido) return { ok: false, status: 400, erros: { [desconhecido.slice(0, 40)]: "Campo não reconhecido." } };
  const { contexto, especie, rotulo } = entrada;
  if (!CONTEXTOS_CATEGORIA.includes(contexto)) erros.contexto = `Contexto inválido: use ${CONTEXTOS_CATEGORIA.join(", ")}.`;
  const comEspecie = contexto === "animal";
  if (comEspecie && !ESPECIES.includes(especie)) erros.especie = "Escolha a espécie antes de criar a categoria.";
  if (!comEspecie && especie !== undefined && especie !== null) erros.especie = "Espécie só vale para categoria de animal.";
  let r = null;
  if (typeof rotulo !== "string") erros.rotulo = "Escreva o nome da categoria.";
  else {
    r = rotulo.replace(/\s+/g, " ").trim();
    const max = MAX[contexto] ?? 30;
    if (/[\r\n\t]/.test(rotulo)) erros.rotulo = "O nome da categoria fica numa linha só.";
    else if (r.length < MIN) erros.rotulo = `O nome precisa de pelo menos ${MIN} letras.`;
    else if (r.length > max) erros.rotulo = `O nome pode ter no máximo ${max} caracteres.`;
    else if (!/^[\p{L}\p{N}][\p{L}\p{N} /().,+&-]*$/u.test(r)) erros.rotulo = "Use letras, números, espaço e / ( ) . , + & -.";
  }
  if (Object.keys(erros).length) return { ok: false, status: 400, erros };

  const k = chave(r);
  const igual = existentes(db, contexto, comEspecie ? especie : null).find((c) => chave(c.valor) === k || chave(c.rotulo) === k);
  if (igual) return { ok: false, status: 409, erros: { rotulo: `Já existe a categoria ${igual.rotulo}.` }, categoria: { valor: igual.valor, rotulo: igual.rotulo } };

  return emTransacao(db, () => {
    const { lastInsertRowid } = db
      .prepare("INSERT INTO categorias_extras (contexto, especie, rotulo, criado_em, usuario) VALUES (?, ?, ?, ?, ?)")
      .run(contexto, comEspecie ? especie : null, r, agora, usuario);
    const id = Number(lastInsertRowid);
    gravarAuditoria(db, { entidade: "categoria", acao: "criado", registroId: id, mudancas: { contexto, especie: comEspecie ? especie : null, rotulo: r }, agora, usuario });
    return { ok: true, categoria: { valor: r, rotulo: r, extra: true, ...(comEspecie ? { sexo: null } : {}) } };
  });
}
