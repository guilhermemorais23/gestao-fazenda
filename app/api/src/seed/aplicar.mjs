// Grava os dados do gerador no banco, numa única transação. Apaga tudo antes.

// Ordem de gravação e colunas de cada tabela. Os nomes são fixos aqui no código
// (nunca vêm de fora); os valores vão sempre por parâmetro.
const TABELAS = [
  ["fazenda", "fazenda", ["id", "nome", "municipio", "uf", "area_ha", "ficticio", "data_referencia"]],
  ["locais", "locais", ["id", "nome", "tipo", "uso"]],
  ["lotes", "lotes", ["id", "nome", "especie", "local_id"]],
  ["produtos", "produtos", ["id", "nome", "unidade", "estoque_minimo"]],
  ["movimentacoes", "movimentacoes_estoque", ["id", "produto_id", "tipo", "quantidade", "custo_unitario_centavos", "data", "lote_id", "descricao"]],
  ["lancamentos", "lancamentos", ["id", "tipo", "categoria", "descricao", "valor_centavos", "data_competencia", "origem", "movimentacao_id", "animal_id", "lote_id"]],
  ["animais", "animais", ["id", "codigo", "especie", "raca", "sexo", "nascimento", "data_entrada", "origem_entrada", "status", "data_saida", "lote_id", "local_id", "compra_lancamento_id"]],
  ["pesagens", "pesagens", ["id", "animal_id", "data", "peso_kg"]],
  ["alertas", "alertas", ["id", "tipo", "titulo", "status", "data_prevista", "criado_em", "produto_id", "animal_id", "lote_id"]],
];

export function aplicarSeed(db, dados) {
  db.exec("BEGIN");
  try {
    // Lançamento de venda aponta para o animal e o animal comprado aponta para o
    // lançamento: as chaves estrangeiras são conferidas no COMMIT.
    db.exec("PRAGMA defer_foreign_keys = ON");
    for (const [, tabela] of [...TABELAS].reverse()) db.exec(`DELETE FROM ${tabela}`);
    for (const [chave, tabela, colunas] of TABELAS) {
      const linhas = chave === "fazenda" ? [dados.fazenda] : dados[chave];
      const insert = db.prepare(
        `INSERT INTO ${tabela} (${colunas.join(", ")}) VALUES (${colunas.map(() => "?").join(", ")})`,
      );
      for (const linha of linhas) {
        insert.run(...colunas.map((c) => {
          if (!(c in linha)) throw new Error(`seed: ${tabela}.${c} ausente`);
          return linha[c];
        }));
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw err;
  }
}
