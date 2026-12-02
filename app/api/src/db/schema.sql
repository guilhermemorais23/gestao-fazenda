-- Esquema da demo (versão 6, Parte 7). Só dados fictícios: o banco é descartável.
-- Dinheiro em centavos inteiros; peso em kg (uma casa decimal); datas "AAAA-MM-DD".
-- Nada de saldo ou peso "pronto": tudo é calculado das movimentações e pesagens.

CREATE TABLE fazenda (
  id              INTEGER PRIMARY KEY CHECK (id = 1),
  nome            TEXT    NOT NULL,
  -- Parte 11: a fazenda do cliente (ficticio = 0) nasce só com o nome; o resto pode ficar vazio.
  municipio       TEXT,
  uf              TEXT    CHECK (uf IS NULL OR length(uf) = 2),
  area_ha         REAL    CHECK (area_ha IS NULL OR area_ha > 0),
  ficticio        INTEGER NOT NULL DEFAULT 1 CHECK (ficticio IN (0, 1)),
  data_referencia TEXT    NOT NULL CHECK (date(data_referencia) = data_referencia)
);

-- Local (spec 6.2). Nunca é apagado: sem uso, fica inativo. "deposito" (galpão/depósito)
-- guarda insumo e não recebe animal; a API confere.
CREATE TABLE locais (
  id          INTEGER PRIMARY KEY,
  nome        TEXT    NOT NULL UNIQUE CHECK (length(nome) BETWEEN 1 AND 60),
  tipo        TEXT    NOT NULL CHECK (tipo IN ('pasto', 'piquete', 'curral', 'confinamento', 'baia', 'deposito')),
  capacidade  INTEGER CHECK (capacidade IS NULL OR (typeof(capacidade) = 'integer' AND capacidade > 0)),
  area_ha     REAL    CHECK (area_ha IS NULL OR area_ha > 0),
  status      TEXT    NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'inativo')),
  observacoes TEXT    CHECK (observacoes IS NULL OR length(observacoes) <= 500)
);

-- Lote (spec 6.1). Nunca é apagado: vazio, pode ser encerrado. A espécie não muda.
CREATE TABLE lotes (
  id            INTEGER PRIMARY KEY,
  nome          TEXT NOT NULL UNIQUE CHECK (length(nome) BETWEEN 1 AND 60),
  especie       TEXT NOT NULL CHECK (especie IN ('bovino', 'ovino', 'equino')),
  objetivo      TEXT NOT NULL CHECK (objetivo IN ('cria', 'recria', 'engorda', 'confinamento', 'reproducao', 'outro')),
  data_formacao TEXT NOT NULL CHECK (date(data_formacao) = data_formacao),
  local_id      INTEGER REFERENCES locais (id),
  responsavel   TEXT CHECK (responsavel IS NULL OR length(responsavel) <= 60),
  observacoes   TEXT CHECK (observacoes IS NULL OR length(observacoes) <= 500),
  status        TEXT NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'encerrado'))
);

-- Entrada de animal (Parte 5, spec 12.1): um registro por evento (compra, nascimento ou
-- transferência de outra fazenda), de um ou de vários animais. Cada animal aponta para a sua
-- entrada. A compra tem valor total e exatamente UMA despesa (lancamentos.entrada_id).
CREATE TABLE entradas (
  id                   INTEGER PRIMARY KEY,
  tipo                 TEXT    NOT NULL CHECK (tipo IN ('compra', 'nascimento', 'transferencia')),
  data                 TEXT    NOT NULL CHECK (date(data) = data),
  especie              TEXT    NOT NULL CHECK (especie IN ('bovino', 'ovino', 'equino')),
  lote_id              INTEGER REFERENCES lotes (id),
  local_id             INTEGER NOT NULL REFERENCES locais (id),
  fornecedor           TEXT    CHECK (fornecedor IS NULL OR length(fornecedor) BETWEEN 1 AND 100),
  responsavel          TEXT    CHECK (responsavel IS NULL OR length(responsavel) BETWEEN 1 AND 60),
  documento            TEXT    CHECK (documento IS NULL OR length(documento) BETWEEN 1 AND 40),
  observacoes          TEXT    CHECK (observacoes IS NULL OR length(observacoes) <= 500),
  valor_total_centavos INTEGER CHECK (valor_total_centavos IS NULL OR (typeof(valor_total_centavos) = 'integer' AND valor_total_centavos > 0)),
  usuario              TEXT    NOT NULL,
  registrado_em        TEXT    NOT NULL,
  CHECK ((tipo = 'compra') = (valor_total_centavos IS NOT NULL))
);

CREATE TABLE lancamentos (
  id               INTEGER PRIMARY KEY,
  tipo             TEXT    NOT NULL CHECK (tipo IN ('receita', 'despesa')),
  categoria        TEXT    NOT NULL,
  descricao        TEXT    NOT NULL,
  valor_centavos   INTEGER NOT NULL CHECK (typeof(valor_centavos) = 'integer' AND valor_centavos >= 0),
  data_competencia TEXT    NOT NULL CHECK (date(data_competencia) = data_competencia),
  -- De onde veio (spec 29, item 11). Lançamento automático sempre aponta a origem.
  -- despesa_venda (Parte 7) = frete, comissão e taxas de uma venda, num lançamento só.
  origem           TEXT    NOT NULL CHECK (origem IN ('manual', 'compra_animais', 'compra_estoque', 'venda_animal', 'despesa_venda')),
  movimentacao_id  INTEGER REFERENCES movimentacoes_estoque (id),
  animal_id        INTEGER REFERENCES animais (id),
  lote_id          INTEGER REFERENCES lotes (id),
  -- Compra de animal: a despesa aponta a entrada (o lote é opcional desde a Parte 5).
  entrada_id       INTEGER REFERENCES entradas (id),
  -- Parte 7 (spec 13.3): status, pagamento, contraparte e a venda de origem. Nada é apagado:
  -- o lançamento errado é cancelado e sai das contas, mas continua na lista.
  status           TEXT    NOT NULL DEFAULT 'pago' CHECK (status IN ('previsto', 'pendente', 'pago', 'cancelado')),
  data_pagamento   TEXT    CHECK (data_pagamento IS NULL OR date(data_pagamento) = data_pagamento),
  forma_pagamento  TEXT    CHECK (forma_pagamento IS NULL OR forma_pagamento IN ('pix', 'boleto', 'transferencia', 'dinheiro', 'cartao', 'cheque', 'outro')),
  contraparte      TEXT    CHECK (contraparte IS NULL OR length(contraparte) BETWEEN 1 AND 100),
  observacao       TEXT    CHECK (observacao IS NULL OR length(observacao) <= 500),
  venda_id         INTEGER REFERENCES vendas (id),
  usuario          TEXT    NOT NULL DEFAULT 'demo',
  registrado_em    TEXT,
  CHECK (origem <> 'compra_estoque' OR (tipo = 'despesa' AND movimentacao_id IS NOT NULL)),
  CHECK (origem <> 'venda_animal'   OR (tipo = 'receita' AND venda_id IS NOT NULL)),
  CHECK (origem <> 'despesa_venda'  OR (tipo = 'despesa' AND venda_id IS NOT NULL)),
  CHECK (origem <> 'compra_animais' OR (tipo = 'despesa' AND entrada_id IS NOT NULL)),
  CHECK (entrada_id IS NULL OR origem = 'compra_animais'),
  CHECK (venda_id IS NULL OR origem IN ('venda_animal', 'despesa_venda')),
  -- Automático não é cancelado: a compra ou a venda continua valendo.
  CHECK (status <> 'cancelado' OR origem = 'manual'),
  CHECK (status = 'pago' OR data_pagamento IS NULL)
);
-- Sem dupla contagem (spec 13.4): uma entrada de estoque tem no máximo uma despesa,
-- e um animal tem no máximo uma receita de venda.
CREATE UNIQUE INDEX lancamentos_uma_despesa_por_entrada ON lancamentos (movimentacao_id) WHERE movimentacao_id IS NOT NULL;
CREATE UNIQUE INDEX lancamentos_uma_venda_por_animal ON lancamentos (animal_id) WHERE origem = 'venda_animal';
-- Uma compra (entrada) tem no máximo uma despesa (spec 29.9).
CREATE UNIQUE INDEX lancamentos_uma_despesa_por_compra ON lancamentos (entrada_id) WHERE entrada_id IS NOT NULL;
CREATE INDEX lancamentos_data ON lancamentos (data_competencia);
-- Parte 7: uma venda tem no máximo uma receita e uma despesa (frete/comissão/taxas).
CREATE UNIQUE INDEX lancamentos_uma_receita_por_venda ON lancamentos (venda_id) WHERE origem = 'venda_animal';
CREATE UNIQUE INDEX lancamentos_uma_despesa_por_venda ON lancamentos (venda_id) WHERE origem = 'despesa_venda';

-- Venda de animal (Parte 7, spec 12.2 e 15): um registro por venda, de um ou de vários animais.
-- Gera 1 receita (e 1 despesa se houver frete/comissão/taxas). O animal fica "vendido" e a ficha continua.
-- modo_preco: total, por cabeça ou por kg (preco_unitario_centavos = R$/cabeça ou R$/kg).
CREATE TABLE vendas (
  id                      INTEGER PRIMARY KEY,
  data                    TEXT    NOT NULL CHECK (date(data) = data),
  comprador               TEXT    NOT NULL CHECK (length(comprador) BETWEEN 1 AND 100),
  documento               TEXT    CHECK (documento IS NULL OR length(documento) BETWEEN 1 AND 40),
  responsavel             TEXT    CHECK (responsavel IS NULL OR length(responsavel) BETWEEN 1 AND 60),
  observacoes             TEXT    CHECK (observacoes IS NULL OR length(observacoes) <= 500),
  modo_preco              TEXT    NOT NULL CHECK (modo_preco IN ('total', 'cabeca', 'kg')),
  preco_unitario_centavos INTEGER CHECK (preco_unitario_centavos IS NULL OR (typeof(preco_unitario_centavos) = 'integer' AND preco_unitario_centavos > 0)),
  valor_total_centavos    INTEGER NOT NULL CHECK (typeof(valor_total_centavos) = 'integer' AND valor_total_centavos > 0),
  despesas_centavos       INTEGER NOT NULL DEFAULT 0 CHECK (typeof(despesas_centavos) = 'integer' AND despesas_centavos >= 0),
  despesas_descricao      TEXT    CHECK (despesas_descricao IS NULL OR length(despesas_descricao) BETWEEN 1 AND 100),
  recebimento             TEXT    NOT NULL CHECK (recebimento IN ('pendente', 'recebido')),
  usuario                 TEXT    NOT NULL,
  registrado_em           TEXT    NOT NULL,
  CHECK ((modo_preco = 'total') = (preco_unitario_centavos IS NULL))
);
-- Os animais de cada venda, com o peso de saída e a parte de cada um no valor (rateio exato).
CREATE TABLE venda_animais (
  venda_id       INTEGER NOT NULL REFERENCES vendas (id),
  animal_id      INTEGER NOT NULL UNIQUE REFERENCES animais (id),
  peso_kg        REAL    CHECK (peso_kg IS NULL OR peso_kg > 0),
  valor_centavos INTEGER NOT NULL CHECK (typeof(valor_centavos) = 'integer' AND valor_centavos >= 0),
  despesas_centavos INTEGER NOT NULL DEFAULT 0 CHECK (typeof(despesas_centavos) = 'integer' AND despesas_centavos >= 0),
  PRIMARY KEY (venda_id, animal_id)
);

-- Fornecedor (Parte 7, spec 14). Nunca é apagado: sem uso, fica inativo. As compras das Partes 5 e 6
-- guardam o fornecedor como texto; a tela Compras liga pelo nome.
CREATE TABLE fornecedores (
  id          INTEGER PRIMARY KEY,
  nome        TEXT NOT NULL UNIQUE CHECK (length(nome) BETWEEN 1 AND 100),
  documento   TEXT CHECK (documento IS NULL OR length(documento) BETWEEN 1 AND 20),
  contato     TEXT CHECK (contato IS NULL OR length(contato) BETWEEN 1 AND 60),
  telefone    TEXT CHECK (telefone IS NULL OR length(telefone) BETWEEN 1 AND 20),
  email       TEXT CHECK (email IS NULL OR length(email) BETWEEN 3 AND 100),
  -- Fixas em regras-financeiro.mjs (CATEGORIAS_FORNECEDOR) + as criadas em categorias_extras; a API confere.
  categoria   TEXT NOT NULL CHECK (length(categoria) BETWEEN 1 AND 30),
  observacoes TEXT CHECK (observacoes IS NULL OR length(observacoes) <= 500),
  status      TEXT NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'inativo'))
);

CREATE TABLE animais (
  id                   INTEGER PRIMARY KEY,
  codigo               TEXT NOT NULL UNIQUE,
  -- Brinco/RFID opcional, sempre em maiúsculas; único quando preenchido.
  brinco               TEXT CHECK (brinco IS NULL OR (length(brinco) BETWEEN 1 AND 30 AND brinco = upper(brinco))),
  nome                 TEXT CHECK (nome IS NULL OR length(nome) BETWEEN 1 AND 60),
  especie              TEXT NOT NULL CHECK (especie IN ('bovino', 'ovino', 'equino')),
  raca                 TEXT CHECK (raca IS NULL OR length(raca) <= 40),
  sexo                 TEXT NOT NULL CHECK (sexo IN ('M', 'F')),
  -- Lista de categorias por espécie e sexo: regras.mjs (CATEGORIAS); a API confere.
  categoria            TEXT NOT NULL CHECK (length(categoria) BETWEEN 1 AND 20),
  nascimento           TEXT CHECK (nascimento IS NULL OR date(nascimento) = nascimento),
  nascimento_estimado  INTEGER NOT NULL DEFAULT 0 CHECK (nascimento_estimado IN (0, 1)),
  data_entrada         TEXT NOT NULL CHECK (date(data_entrada) = data_entrada),
  -- 'inicial' = já estava na fazenda quando a demo começa; 'compra' só pela Entrada de animal (Parte 5).
  origem_entrada       TEXT NOT NULL CHECK (origem_entrada IN ('inicial', 'compra', 'nascimento', 'transferencia', 'outro')),
  -- Venda/baixa muda o status; a ficha nunca é apagada (spec 29, item 3).
  status               TEXT NOT NULL CHECK (status IN ('ativo', 'vendido', 'morto', 'baixado')),
  data_saida           TEXT CHECK (data_saida IS NULL OR date(data_saida) = data_saida),
  motivo_saida         TEXT CHECK (motivo_saida IS NULL OR length(motivo_saida) BETWEEN 1 AND 200),
  lote_id              INTEGER REFERENCES lotes (id),
  local_id             INTEGER REFERENCES locais (id),
  pai_id               INTEGER REFERENCES animais (id),
  mae_id               INTEGER REFERENCES animais (id),
  observacoes          TEXT CHECK (observacoes IS NULL OR length(observacoes) <= 500),
  compra_lancamento_id INTEGER REFERENCES lancamentos (id),
  -- Parte 5: a entrada de onde veio (null = cadastro direto ou já estava na fazenda) e a parte
  -- dele no valor da compra (rateio exato: a soma das partes é o total da despesa).
  entrada_id           INTEGER REFERENCES entradas (id),
  custo_aquisicao_centavos INTEGER CHECK (custo_aquisicao_centavos IS NULL OR (typeof(custo_aquisicao_centavos) = 'integer' AND custo_aquisicao_centavos >= 0)),
  CHECK ((status = 'ativo') = (data_saida IS NULL)),
  CHECK (status NOT IN ('morto', 'baixado') OR motivo_saida IS NOT NULL),
  CHECK (origem_entrada <> 'compra' OR (compra_lancamento_id IS NOT NULL AND entrada_id IS NOT NULL AND custo_aquisicao_centavos IS NOT NULL)),
  CHECK (custo_aquisicao_centavos IS NULL OR origem_entrada = 'compra'),
  CHECK (nascimento IS NULL OR nascimento <= data_entrada),
  CHECK (pai_id IS NULL OR pai_id <> id),
  CHECK (mae_id IS NULL OR mae_id <> id)
);
CREATE UNIQUE INDEX animais_brinco ON animais (brinco) WHERE brinco IS NOT NULL;
CREATE INDEX animais_pai ON animais (pai_id);
CREATE INDEX animais_mae ON animais (mae_id);
CREATE INDEX animais_entrada ON animais (entrada_id);

-- Pesagem (spec 7.1). Nunca é apagada: errada, é anulada com motivo (D3) e sai do GMD, do
-- peso atual e do Dashboard, mas continua na ficha. discrepancia_confirmada = a pessoa
-- confirmou um GMD fora da faixa da espécie (D2).
CREATE TABLE pesagens (
  id                      INTEGER PRIMARY KEY,
  animal_id               INTEGER NOT NULL REFERENCES animais (id),
  data                    TEXT    NOT NULL CHECK (date(data) = data),
  peso_kg                 REAL    NOT NULL CHECK (peso_kg > 0),
  -- 'entrada' = peso de entrada; 'acompanhamento' = pesagem do manejo.
  tipo                    TEXT    NOT NULL DEFAULT 'acompanhamento' CHECK (tipo IN ('entrada', 'acompanhamento', 'pre_venda', 'saida', 'outro')),
  equipamento             TEXT    CHECK (equipamento IS NULL OR length(equipamento) BETWEEN 1 AND 60),
  responsavel             TEXT    CHECK (responsavel IS NULL OR length(responsavel) BETWEEN 1 AND 60),
  observacao              TEXT    CHECK (observacao IS NULL OR length(observacao) <= 500),
  origem_dado             TEXT    NOT NULL DEFAULT 'manual' CHECK (origem_dado IN ('manual')),
  usuario                 TEXT    NOT NULL DEFAULT 'demo',
  registrado_em           TEXT,
  discrepancia_confirmada INTEGER NOT NULL DEFAULT 0 CHECK (discrepancia_confirmada IN (0, 1)),
  anulada_em              TEXT,
  anulada_motivo          TEXT    CHECK (anulada_motivo IS NULL OR length(anulada_motivo) BETWEEN 1 AND 200),
  anulada_por             TEXT,
  CHECK ((anulada_em IS NULL) = (anulada_motivo IS NULL) AND (anulada_em IS NULL) = (anulada_por IS NULL))
);
CREATE INDEX pesagens_animal_data ON pesagens (animal_id, data);
-- Lista de pesagens paginada: período + "mais nova primeiro" sem varrer a tabela inteira.
CREATE INDEX pesagens_data ON pesagens (data, id);
-- Uma pesagem válida por animal por dia (regra 29.4); a anulada libera o dia.
CREATE UNIQUE INDEX pesagens_uma_por_dia ON pesagens (animal_id, data) WHERE anulada_em IS NULL;

-- Produto do estoque (Parte 6, spec 8.1). Nunca é apagado: com saldo zero pode ser inativado.
-- D2: kg, litro ou unidade, sem conversão. A unidade não muda depois da 1ª movimentação (a API confere).
CREATE TABLE produtos (
  id             INTEGER PRIMARY KEY,
  nome           TEXT NOT NULL UNIQUE CHECK (length(nome) BETWEEN 1 AND 60),
  -- Fixas em regras.mjs (CATEGORIAS_PRODUTO) + as criadas em categorias_extras; a API confere.
  categoria      TEXT NOT NULL CHECK (length(categoria) BETWEEN 1 AND 30),
  unidade        TEXT NOT NULL CHECK (unidade IN ('kg', 'litro', 'unidade')),
  estoque_minimo REAL NOT NULL CHECK (estoque_minimo >= 0),
  status         TEXT NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'inativo')),
  observacoes    TEXT CHECK (observacoes IS NULL OR length(observacoes) <= 500)
);

-- Saldo = soma das movimentações (spec 9.3); nunca é guardado. A entrada (compra) tem UMA
-- despesa (lancamentos.movimentacao_id); o consumo baixa o estoque e vai para o lote, sem despesa.
-- custo_centavos: na entrada, o valor da compra (= a despesa); no consumo, quantidade × custo
-- médio móvel do produto naquele dia (D1), recalculado quando entra movimentação com data anterior.
-- animais_no_lote: quantos animais o lote tinha no dia, quando o consumo foi lançado.
CREATE TABLE movimentacoes_estoque (
  id                      INTEGER PRIMARY KEY,
  produto_id              INTEGER NOT NULL REFERENCES produtos (id),
  tipo                    TEXT    NOT NULL CHECK (tipo IN ('entrada', 'consumo')),
  quantidade              REAL    NOT NULL CHECK (quantidade > 0),
  custo_unitario_centavos INTEGER CHECK (custo_unitario_centavos IS NULL OR (typeof(custo_unitario_centavos) = 'integer' AND custo_unitario_centavos >= 0)),
  custo_centavos          INTEGER NOT NULL CHECK (typeof(custo_centavos) = 'integer' AND custo_centavos >= 0),
  data                    TEXT    NOT NULL CHECK (date(data) = data),
  lote_id                 INTEGER REFERENCES lotes (id),
  animais_no_lote         INTEGER CHECK (animais_no_lote IS NULL OR (typeof(animais_no_lote) = 'integer' AND animais_no_lote > 0)),
  fornecedor              TEXT    CHECK (fornecedor IS NULL OR length(fornecedor) BETWEEN 1 AND 100),
  documento               TEXT    CHECK (documento IS NULL OR length(documento) BETWEEN 1 AND 40),
  responsavel             TEXT    CHECK (responsavel IS NULL OR length(responsavel) BETWEEN 1 AND 60),
  observacao              TEXT    CHECK (observacao IS NULL OR length(observacao) <= 500),
  descricao               TEXT,
  usuario                 TEXT    NOT NULL,
  registrado_em           TEXT    NOT NULL,
  CHECK ((tipo = 'entrada') = (custo_unitario_centavos IS NOT NULL)),
  CHECK (tipo <> 'consumo' OR (lote_id IS NOT NULL AND animais_no_lote IS NOT NULL)),
  CHECK (tipo <> 'entrada' OR lote_id IS NULL),
  CHECK (tipo = 'entrada' OR (fornecedor IS NULL AND documento IS NULL))
);
CREATE INDEX movimentacoes_produto ON movimentacoes_estoque (produto_id, data);
CREATE INDEX movimentacoes_estoque_lote ON movimentacoes_estoque (lote_id, data);

-- ---------- Parte 8 ----------

-- Funcionário (spec 16). Nunca é apagado: sai, fica inativo.
CREATE TABLE funcionarios (
  id          INTEGER PRIMARY KEY,
  nome        TEXT NOT NULL CHECK (length(nome) BETWEEN 1 AND 60),
  funcao      TEXT NOT NULL CHECK (length(funcao) BETWEEN 1 AND 60),
  telefone    TEXT CHECK (telefone IS NULL OR length(telefone) BETWEEN 1 AND 20),
  email       TEXT CHECK (email IS NULL OR length(email) BETWEEN 3 AND 100),
  perfil      TEXT NOT NULL CHECK (perfil IN ('administrador', 'campo', 'nenhum')),
  status      TEXT NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'inativo')),
  admissao    TEXT CHECK (admissao IS NULL OR date(admissao) = admissao),
  observacoes TEXT CHECK (observacoes IS NULL OR length(observacoes) <= 500)
);

-- Usuários do login (2 perfis de demo). Só o hash scrypt da senha (sal próprio) fica no banco.
CREATE TABLE usuarios (
  id             INTEGER PRIMARY KEY,
  login          TEXT NOT NULL UNIQUE CHECK (length(login) BETWEEN 3 AND 30),
  nome           TEXT NOT NULL,
  perfil         TEXT NOT NULL CHECK (perfil IN ('administrador', 'campo')),
  senha_hash     TEXT NOT NULL,
  funcionario_id INTEGER REFERENCES funcionarios (id),
  ativo          INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1))
);

-- Sessão: o cookie leva um token aleatório; aqui fica só o SHA-256 dele.
CREATE TABLE sessoes (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios (id),
  criada_em  TEXT NOT NULL,
  expira_em  TEXT NOT NULL
);

-- Manejo sanitário (spec 10): de um animal OU de um lote. O custo é atribuído ao animal/lote
-- (custo consolidado) e não gera despesa: a compra do produto já foi lançada (D1). Registro errado
-- é anulado com motivo, nunca apagado.
CREATE TABLE eventos_sanitarios (
  id              INTEGER PRIMARY KEY,
  data            TEXT NOT NULL CHECK (date(data) = data),
  tipo            TEXT NOT NULL CHECK (tipo IN ('vacinacao', 'vermifugacao', 'medicamento', 'exame', 'ocorrencia', 'consulta', 'procedimento', 'outro')),
  produto         TEXT CHECK (produto IS NULL OR length(produto) BETWEEN 1 AND 100),
  dose            REAL CHECK (dose IS NULL OR dose > 0),
  unidade_dose    TEXT CHECK (unidade_dose IS NULL OR unidade_dose IN ('ml', 'mg', 'g', 'dose', 'comprimido', 'outro')),
  animal_id       INTEGER REFERENCES animais (id),
  lote_id         INTEGER REFERENCES lotes (id),
  animais_no_lote INTEGER CHECK (animais_no_lote IS NULL OR animais_no_lote > 0),
  responsavel     TEXT CHECK (responsavel IS NULL OR length(responsavel) BETWEEN 1 AND 60),
  veterinario     TEXT CHECK (veterinario IS NULL OR length(veterinario) BETWEEN 1 AND 60),
  custo_centavos  INTEGER NOT NULL DEFAULT 0 CHECK (typeof(custo_centavos) = 'integer' AND custo_centavos >= 0),
  movimentacao_id INTEGER REFERENCES movimentacoes_estoque (id),
  proxima_data    TEXT CHECK (proxima_data IS NULL OR (date(proxima_data) = proxima_data AND proxima_data > data)),
  observacao      TEXT CHECK (observacao IS NULL OR length(observacao) <= 500),
  usuario         TEXT NOT NULL DEFAULT 'demo',
  registrado_em   TEXT,
  anulado_em      TEXT,
  anulado_motivo  TEXT CHECK (anulado_motivo IS NULL OR length(anulado_motivo) BETWEEN 1 AND 200),
  anulado_por     TEXT,
  CHECK ((animal_id IS NULL) <> (lote_id IS NULL)),
  CHECK ((lote_id IS NULL) = (animais_no_lote IS NULL)),
  CHECK ((anulado_em IS NULL) = (anulado_motivo IS NULL) AND (anulado_em IS NULL) = (anulado_por IS NULL))
);
CREATE INDEX eventos_sanitarios_animal ON eventos_sanitarios (animal_id, data);
CREATE INDEX eventos_sanitarios_lote ON eventos_sanitarios (lote_id, data);

-- Reprodução (spec 11), só registro: sem cálculo reprodutivo. Previsão de parto informada por
-- quem registra (profissional), nunca calculada.
CREATE TABLE eventos_reprodutivos (
  id             INTEGER PRIMARY KEY,
  femea_id       INTEGER NOT NULL REFERENCES animais (id),
  macho_id       INTEGER REFERENCES animais (id),
  tipo           TEXT NOT NULL CHECK (tipo IN ('cobertura', 'inseminacao', 'diagnostico', 'parto', 'outro')),
  data           TEXT NOT NULL CHECK (date(data) = data),
  resultado      TEXT CHECK (resultado IS NULL OR resultado IN ('prenhe', 'vazia', 'inconclusivo', 'nascido_vivo', 'natimorto', 'aborto')),
  previsao_parto TEXT CHECK (previsao_parto IS NULL OR (date(previsao_parto) = previsao_parto AND previsao_parto > data)),
  filhote_id     INTEGER REFERENCES animais (id),
  responsavel    TEXT CHECK (responsavel IS NULL OR length(responsavel) BETWEEN 1 AND 60),
  observacao     TEXT CHECK (observacao IS NULL OR length(observacao) <= 500),
  usuario        TEXT NOT NULL DEFAULT 'demo',
  registrado_em  TEXT,
  CHECK (macho_id IS NULL OR macho_id <> femea_id)
);
CREATE INDEX eventos_reprodutivos_femea ON eventos_reprodutivos (femea_id, data);

-- Atividades da equipe (spec 16; "tarefas" para não confundir com as "Últimas atividades" do Dashboard).
CREATE TABLE tarefas (
  id             INTEGER PRIMARY KEY,
  titulo         TEXT NOT NULL CHECK (length(titulo) BETWEEN 1 AND 100),
  tipo           TEXT NOT NULL CHECK (tipo IN ('alimentacao', 'pesagem', 'sanidade', 'manutencao', 'movimentacao', 'limpeza', 'outro')),
  data           TEXT NOT NULL CHECK (date(data) = data),
  hora           TEXT CHECK (hora IS NULL OR (length(hora) = 5 AND time(hora || ':00') = hora || ':00')),
  responsavel_id INTEGER REFERENCES funcionarios (id),
  animal_id      INTEGER REFERENCES animais (id),
  lote_id        INTEGER REFERENCES lotes (id),
  local_id       INTEGER REFERENCES locais (id),
  descricao      TEXT CHECK (descricao IS NULL OR length(descricao) <= 500),
  status         TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'concluida')),
  concluida_em   TEXT,
  concluida_por  TEXT,
  usuario        TEXT NOT NULL DEFAULT 'demo',
  registrado_em  TEXT,
  CHECK ((status = 'concluida') = (concluida_em IS NOT NULL))
);
CREATE INDEX tarefas_data ON tarefas (status, data);

-- Ponto simplificado (spec 16): um registro por funcionário por dia, entrada e saída em HH:MM.
CREATE TABLE ponto (
  id             INTEGER PRIMARY KEY,
  funcionario_id INTEGER NOT NULL REFERENCES funcionarios (id),
  data           TEXT NOT NULL CHECK (date(data) = data),
  entrada        TEXT NOT NULL CHECK (length(entrada) = 5 AND time(entrada || ':00') = entrada || ':00'),
  saida          TEXT CHECK (saida IS NULL OR (length(saida) = 5 AND time(saida || ':00') = saida || ':00' AND saida <> entrada)),
  observacao     TEXT CHECK (observacao IS NULL OR length(observacao) <= 200),
  usuario        TEXT NOT NULL DEFAULT 'demo',
  UNIQUE (funcionario_id, data)
);

-- Alertas. O de estoque mínimo é automático (Parte 6, estoque.mjs): abre ("novo") quando o saldo
-- cai abaixo do mínimo e vira "resolvido" quando volta, na mesma transação da movimentação.
CREATE TABLE alertas (
  id           INTEGER PRIMARY KEY,
  tipo         TEXT NOT NULL CHECK (tipo IN ('estoque_minimo', 'vacina', 'vermifugacao', 'sem_pesagem', 'parto', 'manejo', 'atividade', 'despesa_limite')),
  titulo       TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('novo', 'visto', 'resolvido')),
  data_prevista TEXT CHECK (data_prevista IS NULL OR date(data_prevista) = data_prevista),
  criado_em    TEXT NOT NULL CHECK (date(criado_em) = criado_em),
  produto_id   INTEGER REFERENCES produtos (id),
  animal_id    INTEGER REFERENCES animais (id),
  lote_id      INTEGER REFERENCES lotes (id),
  -- Parte 8: de onde veio o alerta (manejo com próxima data, previsão de parto, atividade vencida)
  -- e a chave dos calculados (um por atividade / por mês), para não abrir o mesmo duas vezes.
  evento_sanitario_id   INTEGER REFERENCES eventos_sanitarios (id),
  evento_reprodutivo_id INTEGER REFERENCES eventos_reprodutivos (id),
  tarefa_id             INTEGER REFERENCES tarefas (id),
  chave        TEXT UNIQUE,
  atualizado_em TEXT,
  atualizado_por TEXT
);

-- Auditoria mínima (spec 21): quem, o quê, quando, qual registro e o antes/depois dos
-- campos que mudaram (JSON: [{campo, antes, depois}]). Só cresce: nada aqui é apagado.
-- Até existir login (Parte 8), o usuário é "demo".
CREATE TABLE auditoria (
  id          INTEGER PRIMARY KEY,
  data_hora   TEXT    NOT NULL,
  usuario     TEXT    NOT NULL,
  acao        TEXT    NOT NULL CHECK (acao IN ('criado', 'editado', 'anulado')),
  entidade    TEXT    NOT NULL CHECK (entidade IN ('animal', 'lote', 'local', 'entrada', 'pesagem', 'produto', 'lancamento', 'venda', 'fornecedor', 'manejo', 'reproducao', 'funcionario', 'tarefa', 'ponto', 'alerta', 'usuario', 'categoria')),
  registro_id INTEGER NOT NULL,
  mudancas    TEXT    NOT NULL CHECK (json_valid(mudancas))
);
CREATE INDEX auditoria_registro ON auditoria (entidade, registro_id, id);

-- Histórico de lote/local de cada animal (Parte 4). O animal guarda o lote e o local atuais;
-- a linha nova e a troca no animal são gravadas na mesma transação, então o atual é sempre
-- o destino da última movimentação (ou o do cadastro, se nunca foi movido). Só cresce.
CREATE TABLE movimentacoes_animal (
  id               INTEGER PRIMARY KEY,
  animal_id        INTEGER NOT NULL REFERENCES animais (id),
  data             TEXT    NOT NULL CHECK (date(data) = data),
  lote_origem_id   INTEGER REFERENCES lotes (id),
  local_origem_id  INTEGER REFERENCES locais (id),
  lote_destino_id  INTEGER REFERENCES lotes (id),
  local_destino_id INTEGER NOT NULL REFERENCES locais (id),
  motivo           TEXT    CHECK (motivo IS NULL OR length(motivo) BETWEEN 1 AND 200),
  usuario          TEXT    NOT NULL,
  registrado_em    TEXT    NOT NULL,
  CHECK (lote_origem_id IS NOT lote_destino_id OR local_origem_id IS NOT local_destino_id)
);
CREATE INDEX movimentacoes_animal_data ON movimentacoes_animal (animal_id, data, id);

-- "+ Nova categoria": categorias criadas pelo usuário além das fixas (categorias.mjs).
CREATE TABLE categorias_extras (
  id         INTEGER PRIMARY KEY,
  contexto   TEXT NOT NULL CHECK (contexto IN ('animal', 'produto', 'fornecedor', 'receita', 'despesa')),
  especie    TEXT CHECK ((contexto = 'animal' AND especie IN ('bovino', 'ovino', 'equino')) OR (contexto <> 'animal' AND especie IS NULL)),
  rotulo     TEXT NOT NULL CHECK (length(rotulo) BETWEEN 2 AND 30),
  criado_em  TEXT NOT NULL,
  usuario    TEXT NOT NULL
);
CREATE UNIQUE INDEX categorias_extras_unica ON categorias_extras (contexto, COALESCE(especie, ''), lower(rotulo));
