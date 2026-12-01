// Busca global do cabeçalho (Ctrl+K): animais, lotes, produtos e, só para quem vê dinheiro,
// lançamentos e movimentações de estoque. SQL parametrizado; % e _ do texto viram literais.

export const BUSCA_MINIMO = 2;
export const BUSCA_MAXIMO = 60;
export const POR_GRUPO = 8;

const ESPECIE = { bovino: "Bovino", ovino: "Ovino", equino: "Equino" };
const TIPO_LANC = { receita: "Receita", despesa: "Despesa" };
const dataBr = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const juntar = (...partes) => partes.filter(Boolean).join(" · ");

/** q cru da query -> { ok, texto } (texto null = devolve vazio) ou { ok: false, erro }. */
export function validarBusca(q) {
  if (typeof q !== "string") return { ok: true, texto: null };
  const texto = q.trim();
  if (texto.length > BUSCA_MAXIMO) return { ok: false, erro: `A busca aceita até ${BUSCA_MAXIMO} caracteres.` };
  return { ok: true, texto: texto.length < BUSCA_MINIMO ? null : texto };
}

// LIKE do SQLite já ignora maiúsculas (letras sem acento); "\" escapa \, % e _.
const padrao = (texto) => `%${texto.replace(/[\\%_]/g, "\\$&")}%`;

export function buscar(db, texto, { comDinheiro }) {
  if (texto === null) return { resultados: [] };
  const p = { q: padrao(texto), n: POR_GRUPO };
  const L = (col) => `${col} LIKE :q ESCAPE '\\'`;

  const animais = db
    .prepare(
      `SELECT a.codigo, a.brinco, a.nome, a.especie, a.status, l.nome AS lote
         FROM animais a LEFT JOIN lotes l ON l.id = a.lote_id
        WHERE ${L("a.codigo")} OR ${L("a.brinco")} OR ${L("a.nome")}
        ORDER BY a.status <> 'ativo', a.codigo LIMIT :n`,
    )
    .all(p)
    .map((a) => ({
      tipo: "animal",
      titulo: a.nome ? `${a.codigo} · ${a.nome}` : a.codigo,
      subtitulo: juntar(ESPECIE[a.especie], a.brinco && `Brinco ${a.brinco}`, a.lote, a.status !== "ativo" && a.status),
      href: `/animais/${encodeURIComponent(a.codigo)}`,
    }));

  const lotes = db
    .prepare(`SELECT id, nome, especie, status FROM lotes WHERE ${L("nome")} ORDER BY status <> 'ativo', nome LIMIT :n`)
    .all(p)
    .map((l) => ({
      tipo: "lote",
      titulo: l.nome,
      subtitulo: juntar("Lote", ESPECIE[l.especie], l.status !== "ativo" && l.status),
      href: `/lotes/${l.id}`,
    }));

  const produtos = db
    .prepare(`SELECT id, nome, categoria, unidade, status FROM produtos WHERE ${L("nome")} ORDER BY status <> 'ativo', nome LIMIT :n`)
    .all(p)
    .map((pr) => ({
      tipo: "produto",
      titulo: pr.nome,
      subtitulo: juntar("Estoque", pr.categoria, pr.unidade, pr.status !== "ativo" && pr.status),
      href: `/estoque/produtos/${pr.id}`,
    }));

  // Lançamentos pela descrição e consumos de estoque (que não têm lançamento: a entrada já
  // tem a despesa dela). Um grupo só, no máximo 8, mais recentes primeiro.
  const lancamentos = comDinheiro
    ? db
        .prepare(
          `SELECT * FROM (
             SELECT 'lanc' AS fonte, l.id, l.descricao, l.data_competencia AS data, l.tipo, l.categoria, l.status
               FROM lancamentos l WHERE ${L("l.descricao")}
             UNION ALL
             SELECT 'mov', m.produto_id, m.descricao, m.data, 'consumo', pr.nome, NULL
               FROM movimentacoes_estoque m JOIN produtos pr ON pr.id = m.produto_id
              WHERE m.tipo = 'consumo' AND m.descricao IS NOT NULL AND ${L("m.descricao")}
           ) ORDER BY data DESC, fonte, id DESC LIMIT :n`,
        )
        .all(p)
        .map((r) =>
          r.fonte === "lanc"
            ? {
                tipo: "lancamento",
                titulo: r.descricao,
                subtitulo: juntar(TIPO_LANC[r.tipo], r.categoria, dataBr(r.data), r.status === "cancelado" && "cancelado"),
                href: `/financeiro/${r.id}`,
              }
            : { tipo: "lancamento", titulo: r.descricao, subtitulo: juntar("Consumo", r.categoria, dataBr(r.data)), href: `/estoque/produtos/${r.id}` },
        )
    : [];

  return { resultados: [...animais, ...lotes, ...produtos, ...lancamentos] };
}
