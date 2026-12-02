// Grava os dados do gerador no banco, numa única transação. Apaga tudo antes.
import { bancoVazio } from "../db/abrir.mjs";
import { gerarDadosDemo } from "./gerar.mjs";
import { criarUsuariosDemo } from "../auth.mjs";

// Ordem de gravação e colunas de cada tabela. Os nomes são fixos aqui no código
// (nunca vêm de fora); os valores vão sempre por parâmetro.
const TABELAS = [
  ["fazenda", "fazenda", ["id", "nome", "municipio", "uf", "area_ha", "ficticio", "data_referencia"]],
  ["locais", "locais", ["id", "nome", "tipo", "capacidade", "area_ha", "status", "observacoes"]],
  ["lotes", "lotes", ["id", "nome", "especie", "objetivo", "data_formacao", "local_id", "responsavel", "observacoes", "status"]],
  ["produtos", "produtos", ["id", "nome", "categoria", "unidade", "estoque_minimo", "status", "observacoes"]],
  ["movimentacoes", "movimentacoes_estoque", ["id", "produto_id", "tipo", "quantidade", "custo_unitario_centavos", "custo_centavos", "data", "lote_id", "animais_no_lote", "fornecedor", "documento", "responsavel", "observacao", "descricao", "usuario", "registrado_em"]],
  ["entradas", "entradas", ["id", "tipo", "data", "especie", "lote_id", "local_id", "fornecedor", "responsavel", "documento", "observacoes", "valor_total_centavos", "usuario", "registrado_em"]],
  ["vendas", "vendas", ["id", "data", "comprador", "documento", "responsavel", "observacoes", "modo_preco", "preco_unitario_centavos", "valor_total_centavos", "despesas_centavos", "despesas_descricao", "recebimento", "usuario", "registrado_em"]],
  ["lancamentos", "lancamentos", ["id", "tipo", "categoria", "descricao", "valor_centavos", "data_competencia", "origem", "movimentacao_id", "animal_id", "lote_id", "entrada_id", "status", "data_pagamento", "forma_pagamento", "contraparte", "observacao", "venda_id", "usuario", "registrado_em"]],
  ["animais", "animais", ["id", "codigo", "brinco", "nome", "especie", "raca", "sexo", "categoria", "nascimento", "nascimento_estimado", "data_entrada", "origem_entrada", "status", "data_saida", "motivo_saida", "lote_id", "local_id", "pai_id", "mae_id", "observacoes", "compra_lancamento_id", "entrada_id", "custo_aquisicao_centavos"]],
  ["vendaAnimais", "venda_animais", ["venda_id", "animal_id", "peso_kg", "valor_centavos", "despesas_centavos"]],
  ["fornecedores", "fornecedores", ["id", "nome", "documento", "contato", "telefone", "email", "categoria", "observacoes", "status"]],
  ["pesagens", "pesagens", ["id", "animal_id", "data", "peso_kg", "tipo", "equipamento", "responsavel", "observacao", "origem_dado", "usuario", "registrado_em", "discrepancia_confirmada", "anulada_em", "anulada_motivo", "anulada_por"]],
  ["movimentacoesAnimal", "movimentacoes_animal", ["id", "animal_id", "data", "lote_origem_id", "local_origem_id", "lote_destino_id", "local_destino_id", "motivo", "usuario", "registrado_em"]],
  ["funcionarios", "funcionarios", ["id", "nome", "funcao", "telefone", "email", "perfil", "status", "admissao", "observacoes"]],
  ["ponto", "ponto", ["id", "funcionario_id", "data", "entrada", "saida", "observacao", "usuario"]],
  ["tarefas", "tarefas", ["id", "titulo", "tipo", "data", "hora", "responsavel_id", "animal_id", "lote_id", "local_id", "descricao", "status", "concluida_em", "concluida_por", "usuario", "registrado_em"]],
  ["eventosSanitarios", "eventos_sanitarios", ["id", "data", "tipo", "produto", "dose", "unidade_dose", "animal_id", "lote_id", "animais_no_lote", "responsavel", "veterinario", "custo_centavos", "movimentacao_id", "proxima_data", "observacao", "usuario", "registrado_em", "anulado_em", "anulado_motivo", "anulado_por"]],
  ["eventosReprodutivos", "eventos_reprodutivos", ["id", "femea_id", "macho_id", "tipo", "data", "resultado", "previsao_parto", "filhote_id", "responsavel", "observacao", "usuario", "registrado_em"]],
  ["alertas", "alertas", ["id", "tipo", "titulo", "status", "data_prevista", "criado_em", "produto_id", "animal_id", "lote_id", "evento_sanitario_id", "evento_reprodutivo_id", "tarefa_id", "chave", "atualizado_em", "atualizado_por"]],
];

// senhas = { admin, campo } do ambiente (servidor, Parte 10); sem elas, as senhas de demo.
export function aplicarSeed(db, dados, { senhas = null } = {}) {
  db.exec("BEGIN");
  try {
    // Lançamento de venda aponta para o animal e o animal comprado aponta para o
    // lançamento: as chaves estrangeiras são conferidas no COMMIT.
    db.exec("PRAGMA defer_foreign_keys = ON");
    // A auditoria é das alterações feitas na demo: o reset volta ao estado inicial, sem histórico.
    db.exec("DELETE FROM auditoria");
    // Login (Parte 8): o reset derruba as sessões e recria os 2 usuários da demo.
    db.exec("DELETE FROM sessoes");
    db.exec("DELETE FROM usuarios");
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
    criarUsuariosDemo(db, senhas);
    db.exec("COMMIT");
  } catch (err) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw err;
  }
}

// Usado ao subir a API: banco vazio (novo ou recriado por mudança de esquema) recebe os
// dados fictícios da data informada. Devolve true se gerou os dados.
export function prepararDemo(db, data, senhas = null) {
  if (!bancoVazio(db)) return false;
  aplicarSeed(db, gerarDadosDemo(data), { senhas });
  return true;
}

// Parte 11: a fazenda do cliente nasce vazia, só com a linha da fazenda (ficticio = 0, sem
// inventar município/UF/área) e os 2 usuários (sem funcionário ligado). Nunca usa o gerador
// do seed. Banco já preparado não é tocado. Devolve true se criou.
export function prepararCliente(db, data, senhas = null) {
  if (!bancoVazio(db)) return false;
  db.exec("BEGIN");
  try {
    db.prepare("INSERT INTO fazenda (id, nome, municipio, uf, area_ha, ficticio, data_referencia) VALUES (1, ?, NULL, NULL, NULL, 0, ?)").run(
      "Minha fazenda",
      data,
    );
    criarUsuariosDemo(db, senhas);
    db.exec("COMMIT");
  } catch (err) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw err;
  }
  return true;
}
