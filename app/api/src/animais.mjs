// Animais (Parte 3): lista, opções do formulário, ficha, cadastro e edição com auditoria.
// Toda consulta é parametrizada; filtros e corpo chegam validados por regras.mjs.
import { categoriasAnimalComExtras, categoriasExtras } from "./categorias.mjs";
import {
  CATEGORIAS,
  ESPECIES,
  LIMITES,
  ORIGENS,
  ORIGENS_CADASTRO,
  ROTULOS_CAMPOS,
  SEXOS,
  STATUS_ANIMAL,
  CAMPOS_EDITAVEIS,
  TIPOS_ENTRADA,
  hojeLocal,
  validarAnimal,
} from "./regras.mjs";
import { USUARIO_DEMO, emTransacao, gravarAuditoria as gravar, lerAuditoria as ler, mudancasCriacao, mudancasEdicao } from "./auditoria.mjs";
import { movimentacoesDoAnimal } from "./movimentacoes.mjs";
import { SQL_ULTIMA_PESAGEM, historicoPesagens, ultimoGmdPorAnimal } from "./pesagens.mjs";
import { custoAlimentacaoDoAnimal } from "./estoque.mjs";
import { custoDoAnimal } from "./custos.mjs";
import { listarManejos, listarReproducao } from "./manejo.mjs";
import { alimentacaoDoAnimal, proximasAcoesDoAnimal } from "./ficha-extra.mjs";

export { USUARIO_DEMO };

const PREFIXO = { bovino: "BOI", ovino: "OVI", equino: "EQU" };
const RE_CODIGO = /^[A-Z]{3}-\d{3,6}$/;
const ROTULO_ENTRADA = Object.fromEntries(TIPOS_ENTRADA.map((t) => [t.valor, t.rotulo]));
const kg = (n) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`;
const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Busca sem diferenciar maiúsculas e acentos: "trovao" acha "Trovão".
export const semAcento = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const comFuncoes = new WeakSet();
export function prepararFuncoes(db) {
  if (comFuncoes.has(db)) return;
  db.function("sem_acento", { deterministic: true }, (t) => (typeof t === "string" ? semAcento(t) : null));
  comFuncoes.add(db);
}
// % e _ do usuário viram texto (ESCAPE '\').
export const padraoLike = (q) => `%${semAcento(q).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export function idsDeLotesELocais(db) {
  return {
    categoriasExtras: categoriasExtras(db, "animal").map((c) => c.valor),
    lotes: db.prepare("SELECT id FROM lotes").all().map((r) => r.id),
    locais: db.prepare("SELECT id FROM locais").all().map((r) => r.id),
  };
}

// ---------- Lista ----------

// Colunas da ordenação vêm só desta tabela (nunca do usuário). Sem peso vai sempre para o fim.
const ORDEM_SQL = {
  codigo: (d) => `a.codigo ${d}`,
  entrada: (d) => `a.data_entrada ${d}, a.codigo`,
  peso: (d) => `(p.peso_kg IS NULL), p.peso_kg ${d}, a.codigo`,
};
const DIR_SQL = { asc: "ASC", desc: "DESC" };

export function listarAnimais(db, f) {
  prepararFuncoes(db);
  const linhas = db
    .prepare(
      `SELECT a.id, a.codigo, a.brinco, a.nome, a.especie, a.raca, a.sexo, a.categoria, a.lote_id, l.nome AS lote_nome,
              a.local_id, lo.nome AS local_nome, a.status, a.data_entrada, p.peso_kg, p.data AS data_pesagem
         FROM animais a
         LEFT JOIN lotes l ON l.id = a.lote_id
         LEFT JOIN locais lo ON lo.id = a.local_id
         LEFT JOIN pesagens p ON p.id = ${SQL_ULTIMA_PESAGEM}
        WHERE (:status IS NULL OR a.status = :status)
          AND (:especie IS NULL OR a.especie = :especie)
          AND (:sexo IS NULL OR a.sexo = :sexo)
          AND (:categoria IS NULL OR a.categoria = :categoria)
          AND (:semLote = 0 OR a.lote_id IS NULL)
          AND (:lote IS NULL OR a.lote_id = :lote)
          AND (:local IS NULL OR a.local_id = :local)
          AND (:q IS NULL OR sem_acento(a.codigo) LIKE :q ESCAPE '\\'
                          OR sem_acento(a.brinco) LIKE :q ESCAPE '\\'
                          OR sem_acento(a.nome) LIKE :q ESCAPE '\\')
        ORDER BY ${ORDEM_SQL[f.ordem](DIR_SQL[f.dir])}`,
    )
    .all({
      status: f.status,
      especie: f.especie,
      sexo: f.sexo,
      categoria: f.categoria,
      semLote: f.semLote ? 1 : 0,
      lote: f.lote,
      local: f.local,
      q: f.q === null ? null : padraoLike(f.q),
    });
  // GMD (kg/dia): última pesagem válida contra a válida anterior, pela regra de gmd(). Anulada não conta;
  // com menos de 2 válidas ou intervalo zero/negativo, null. Não é dinheiro: o perfil Campo recebe igual.
  const gmdPorId = ultimoGmdPorAnimal(db, linhas.map((r) => r.id));
  const itens = linhas.map((r) => ({
      codigo: r.codigo,
      brinco: r.brinco,
      nome: r.nome,
      especie: r.especie,
      raca: r.raca,
      sexo: r.sexo,
      categoria: r.categoria,
      loteId: r.lote_id,
      loteNome: r.lote_nome,
      localId: r.local_id,
      localNome: r.local_nome,
      status: r.status,
      dataEntrada: r.data_entrada,
      pesoAtualKg: r.peso_kg,
      dataUltimaPesagem: r.data_pesagem,
      gmdKgDia: gmdPorId[r.id],
    }));
  return { total: itens.length, itens };
}

// ---------- Opções do formulário ----------

export function proximoCodigo(db, especie) {
  const prefixo = PREFIXO[especie];
  const n = db
    .prepare("SELECT MAX(CAST(substr(codigo, 5) AS INTEGER)) AS n FROM animais WHERE codigo LIKE ? || '-%'")
    .get(prefixo).n;
  return `${prefixo}-${String((n ?? 0) + 1).padStart(3, "0")}`;
}

export function opcoesAnimais(db) {
  return {
    especies: ESPECIES.map((e) => ({ ...e })),
    sexos: SEXOS.map((s) => ({ ...s })),
    categoriasPorEspecie: categoriasAnimalComExtras(db),
    origens: ORIGENS_CADASTRO.map((valor) => ({ valor, rotulo: ORIGENS[valor] })),
    status: STATUS_ANIMAL.map((s) => ({ ...s })),
    // Só o que pode receber animal: lote ativo e local ativo que não é depósito.
    lotes: db.prepare("SELECT id, nome, especie FROM lotes WHERE status = 'ativo' ORDER BY id").all().map((l) => ({ ...l })),
    locais: db.prepare("SELECT id, nome, tipo FROM locais WHERE tipo <> 'deposito' AND status = 'ativo' ORDER BY id").all().map((l) => ({ ...l })),
    proximoCodigo: Object.fromEntries(Object.keys(PREFIXO).map((e) => [e, proximoCodigo(db, e)])),
    limites: { ...LIMITES },
  };
}

// ---------- Ficha ----------

function buscarLinha(db, codigo) {
  if (typeof codigo !== "string" || !RE_CODIGO.test(codigo)) return null;
  return (
    db
      .prepare(
        `SELECT a.*, l.nome AS lote_nome, lo.nome AS local_nome, lo.tipo AS local_tipo,
                p.codigo AS pai_codigo, p.nome AS pai_nome, m.codigo AS mae_codigo, m.nome AS mae_nome
           FROM animais a
           LEFT JOIN lotes l ON l.id = a.lote_id
           LEFT JOIN locais lo ON lo.id = a.local_id
           LEFT JOIN animais p ON p.id = a.pai_id
           LEFT JOIN animais m ON m.id = a.mae_id
          WHERE a.codigo = ?`,
      )
      .get(codigo) ?? null
  );
}

// Meses completos entre duas datas "AAAA-MM-DD".
export function idadeMeses(nascimento, ate) {
  if (!nascimento || ate < nascimento) return null;
  const [y1, m1, d1] = nascimento.split("-").map(Number);
  const [y2, m2, d2] = ate.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}

const lerAuditoria = (db, animalId) => ler(db, "animal", animalId, ROTULOS_CAMPOS);

const TEXTO_SAIDA = { vendido: "Venda", morto: "Morte", baixado: "Baixa" };
const TIPO_SAIDA = { vendido: "venda", morto: "morte", baixado: "baixa" };

export function fichaAnimal(db, codigo, hoje) {
  const a = buscarLinha(db, codigo);
  if (!a) return null;

  const filhos = db
    .prepare("SELECT codigo, nome, sexo, nascimento FROM animais WHERE pai_id = :id OR mae_id = :id ORDER BY nascimento, codigo")
    .all({ id: a.id })
    .map((f) => ({ codigo: f.codigo, nome: f.nome, sexo: f.sexo, nascimento: f.nascimento }));

  // Todas as pesagens (anuladas marcadas, D3); GMD e peso atual só das válidas (spec 7.2).
  const pesagens = historicoPesagens(db, a.id);
  const validas = pesagens.filter((p) => !p.anulada);
  const ultima = validas.at(-1) ?? null;

  // Custo de aquisição: a parte deste animal no rateio exato da compra (Parte 5).
  const custoAquisicaoCentavos = a.custo_aquisicao_centavos ?? null;
  const e = a.entrada_id
    ? db
        .prepare(
          `SELECT e.*, (SELECT COUNT(*) FROM animais x WHERE x.entrada_id = e.id) AS n, (SELECT l.id FROM lancamentos l WHERE l.entrada_id = e.id) AS lancamento_id
             FROM entradas e WHERE e.id = ?`,
        )
        .get(a.entrada_id)
    : null;
  const entrada = e
    ? {
        id: e.id,
        tipo: e.tipo,
        tipoRotulo: ROTULO_ENTRADA[e.tipo],
        data: e.data,
        quantidade: e.n,
        fornecedor: e.fornecedor,
        documento: e.documento,
        lancamentoId: e.lancamento_id ?? null,
        valorTotalCentavos: e.valor_total_centavos,
      }
    : null;
  // Parte 7: a parte deste animal na venda (rateio exato; numa venda de 1 animal é o total).
  const venda =
    a.status === "vendido"
      ? db
          .prepare(
            `SELECT va.valor_centavos, v.id AS venda_id, v.comprador, v.data
               FROM venda_animais va JOIN vendas v ON v.id = va.venda_id WHERE va.animal_id = ?`,
          )
          .get(a.id)
      : undefined;

  // Onde entrou: a origem da primeira transferência; sem transferência, o lote/local atual.
  const transferencias = movimentacoesDoAnimal(db, a.id);
  const chegada = transferencias[0]?.origem ?? { loteNome: a.lote_nome, localNome: a.local_nome };
  const ondeEntrou = [chegada.loteNome ? `lote ${chegada.loteNome}` : "sem lote", chegada.localNome].filter(Boolean).join(", ");
  const movimentacoes = [
    {
      data: a.data_entrada,
      tipo: "entrada",
      texto: `Entrada (${ORIGENS[a.origem_entrada]}): ${ondeEntrou}`,
      loteNome: chegada.loteNome,
      localNome: chegada.localNome,
      valorCentavos: custoAquisicaoCentavos,
    },
    ...transferencias,
  ];
  if (a.data_saida) {
    const valor = venda?.valor_centavos ?? null;
    movimentacoes.push({
      data: a.data_saida,
      tipo: "saida",
      texto: `${TEXTO_SAIDA[a.status]}${a.motivo_saida ? `: ${a.motivo_saida}` : ""}${valor !== null ? ` (${reais(valor)})` : ""}`,
      loteNome: a.lote_nome,
      localNome: a.local_nome,
      valorCentavos: valor,
    });
  }

  const auditoria = lerAuditoria(db, a.id);

  // Linha do tempo (spec 5.4), do mais novo para o mais antigo; no mesmo dia:
  // alteração, saída, transferência, pesagem (mais nova primeiro), entrada.
  const eventos = [
    { data: a.data_entrada, ordem: 4, seq: 0, tipo: "entrada", texto: movimentacoes[0].texto },
    ...transferencias.map((t, i) => ({ data: t.data, ordem: 2, seq: i, tipo: "transferencia", texto: t.texto })),
    ...validas.map((p, i) => ({
      data: p.data,
      ordem: 3,
      seq: i,
      tipo: "pesagem",
      texto:
        `Pesagem: ${kg(p.pesoKg)}` +
        (p.gmdDesdeAnterior !== null
          ? ` (GMD ${p.gmdDesdeAnterior.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg/dia)`
          : p.tipo === "entrada"
            ? " (peso de entrada)"
            : ""),
    })),
  ];
  if (a.data_saida) eventos.push({ data: a.data_saida, ordem: 1, seq: 0, tipo: TIPO_SAIDA[a.status], texto: movimentacoes.at(-1).texto });
  auditoria.forEach((r, i) =>
    eventos.push({
      data: hojeLocal(new Date(r.dataHora)),
      ordem: 0,
      seq: auditoria.length - i,
      tipo: "alteracao",
      texto: r.acao === "criado" ? "Cadastro criado" : `Cadastro alterado: ${r.mudancas.map((m) => m.rotulo).join(", ")}`,
    }),
  );
  eventos.sort((x, y) => y.data.localeCompare(x.data) || x.ordem - y.ordem || y.seq - x.seq);

  return {
    animal: {
      codigo: a.codigo,
      brinco: a.brinco,
      nome: a.nome,
      especie: a.especie,
      raca: a.raca,
      sexo: a.sexo,
      categoria: a.categoria,
      nascimento: a.nascimento,
      nascimentoEstimado: a.nascimento_estimado === 1,
      idadeMeses: idadeMeses(a.nascimento, a.data_saida ?? hoje),
      origem: a.origem_entrada,
      origemRotulo: ORIGENS[a.origem_entrada],
      dataEntrada: a.data_entrada,
      loteId: a.lote_id,
      loteNome: a.lote_nome,
      localId: a.local_id,
      localNome: a.local_nome,
      localTipo: a.local_tipo,
      status: a.status,
      dataSaida: a.data_saida,
      motivoSaida: a.motivo_saida,
      observacoes: a.observacoes,
      pai: a.pai_codigo ? { codigo: a.pai_codigo, nome: a.pai_nome } : null,
      mae: a.mae_codigo ? { codigo: a.mae_codigo, nome: a.mae_nome } : null,
      filhos,
      entrada,
      venda: venda ? { id: venda.venda_id, data: venda.data, comprador: venda.comprador, valorCentavos: venda.valor_centavos } : null,
    },
    pesagens,
    pesoAtualKg: ultima?.pesoKg ?? null,
    gmdUltimo: ultima?.gmdDesdeAnterior ?? null,
    custoAquisicaoCentavos,
    // Parte 6 (D3): parte estimada do animal no custo de alimentação dos lotes em que esteve.
    custoAlimentacao: custoAlimentacaoDoAnimal(db, a.id),
    // Parte 7 (spec 13.6): aquisição + alimentação + sanidade + outros, e o resultado se vendido.
    custoConsolidado: custoDoAnimal(db, a.id),
    // Parte 8: manejos do animal (e dos lotes em que ele estava) e eventos reprodutivos.
    manejo: listarManejos(db, { animalId: a.id }, hoje).manejos,
    reproducao: listarReproducao(db, { animalId: a.id }, hoje).eventos,
    // Visual novo da ficha: fornecimentos que alimentaram o animal e o que está previsto.
    alimentacao: alimentacaoDoAnimal(db, a.id),
    proximasAcoes: proximasAcoesDoAnimal(db, { id: a.id, loteId: a.lote_id, sexo: a.sexo, status: a.status }, hoje),
    movimentacoes,
    linhaDoTempo: eventos.map(({ data, tipo, texto }) => ({ data, tipo, texto })),
    auditoria,
  };
}

// ---------- Cadastro e edição ----------

function contexto(db, modo, hoje, atual = null) {
  return {
    categoriasPorEspecie: categoriasAnimalComExtras(db),
    modo,
    hoje,
    atual,
    lotes: db.prepare("SELECT id, nome, especie, status FROM lotes").all().map((l) => ({ ...l })),
    locais: db.prepare("SELECT id, nome, tipo, status FROM locais").all().map((l) => ({ ...l })),
    brincoEmUso: (brinco, excetoId) =>
      db.prepare("SELECT codigo FROM animais WHERE brinco = ? AND (? IS NULL OR id <> ?)").get(brinco, excetoId, excetoId)?.codigo ?? null,
    buscarAnimal: (codigo) => {
      const r = db.prepare("SELECT id, codigo, especie, sexo, nascimento FROM animais WHERE codigo = ?").get(codigo);
      return r ? { ...r } : null;
    },
    filhos: atual
      ? db
          .prepare("SELECT codigo, nascimento, CASE WHEN pai_id = :id THEN 'pai' ELSE 'mae' END AS papel FROM animais WHERE pai_id = :id OR mae_id = :id")
          .all({ id: atual.id })
          .map((f) => ({ ...f }))
      : [],
    ultimaPesagem: atual ? db.prepare("SELECT MAX(data) AS d FROM pesagens WHERE animal_id = ? AND anulada_em IS NULL").get(atual.id).d : null,
  };
}

// Linha do banco -> forma do corpo JSON (a mesma que a validação e a auditoria usam).
function formaDoCorpo(a) {
  return {
    id: a.id,
    codigo: a.codigo,
    especie: a.especie,
    origem: a.origem_entrada,
    dataEntrada: a.data_entrada,
    loteId: a.lote_id,
    localId: a.local_id,
    brinco: a.brinco,
    nome: a.nome,
    raca: a.raca,
    sexo: a.sexo,
    categoria: a.categoria,
    nascimento: a.nascimento,
    nascimentoEstimado: a.nascimento_estimado === 1,
    paiCodigo: a.pai_codigo,
    maeCodigo: a.mae_codigo,
    observacoes: a.observacoes,
    status: a.status,
    dataSaida: a.data_saida,
    motivoSaida: a.motivo_saida,
  };
}

const ORDEM_AUDITORIA = Object.keys(ROTULOS_CAMPOS);

const gravarAuditoria = (db, { acao, animalId, mudancas, agora, usuario }) =>
  gravar(db, { entidade: "animal", acao, registroId: animalId, mudancas, agora, usuario });

// Devolve { ok: true, codigo } ou { ok: false, erros }.
export function criarAnimal(db, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const r = validarAnimal(entrada, contexto(db, "criar", hoje));
  if (!r.ok) return r;
  const v = r.valores;
  return emTransacao(db, () => {
    const { codigo } = inserirAnimal(db, v, { paiId: r.pai?.id ?? null, maeId: r.mae?.id ?? null, agora, usuario });
    return { ok: true, codigo };
  });
}

// Grava um animal novo já conferido (cadastro direto ou Nova entrada), com a pesagem de
// entrada e a auditoria "criado". v = forma do corpo (validarAnimal). Deve rodar numa transação.
// extra = { paiId, maeId, entradaId, compraLancamentoId, custoAquisicaoCentavos, agora, usuario }.
export function inserirAnimal(db, v, extra) {
  const codigo = proximoCodigo(db, v.especie);
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO animais (codigo, brinco, nome, especie, raca, sexo, categoria, nascimento, nascimento_estimado,
                            data_entrada, origem_entrada, status, data_saida, motivo_saida, lote_id, local_id,
                            pai_id, mae_id, observacoes, compra_lancamento_id, entrada_id, custo_aquisicao_centavos)
       VALUES (:codigo, :brinco, :nome, :especie, :raca, :sexo, :categoria, :nascimento, :estimado,
               :entrada, :origem, 'ativo', NULL, NULL, :lote, :local, :pai, :mae, :obs, :compra, :entradaId, :custo)`,
    )
    .run({
      codigo,
      brinco: v.brinco,
      nome: v.nome,
      especie: v.especie,
      raca: v.raca,
      sexo: v.sexo,
      categoria: v.categoria,
      nascimento: v.nascimento,
      estimado: v.nascimentoEstimado ? 1 : 0,
      entrada: v.dataEntrada,
      origem: v.origem,
      lote: v.loteId,
      local: v.localId,
      pai: extra.paiId ?? null,
      mae: extra.maeId ?? null,
      obs: v.observacoes,
      compra: extra.compraLancamentoId ?? null,
      entradaId: extra.entradaId ?? null,
      custo: extra.custoAquisicaoCentavos ?? null,
    });
  const id = Number(lastInsertRowid);
  // Peso de entrada é uma pesagem de verdade (spec 7 e 29), no dia da entrada.
  if (v.pesoEntradaKg !== null) {
    db.prepare("INSERT INTO pesagens (animal_id, data, peso_kg, tipo, origem_dado, usuario, registrado_em) VALUES (?, ?, ?, 'entrada', 'manual', ?, ?)").run(
      id,
      v.dataEntrada,
      v.pesoEntradaKg,
      extra.usuario,
      extra.agora,
    );
  }
  gravarAuditoria(db, { acao: "criado", animalId: id, mudancas: mudancasCriacao(ORDEM_AUDITORIA, v), agora: extra.agora, usuario: extra.usuario });
  return { id, codigo };
}

// Devolve null (não existe), { ok: true, codigo, alterado } ou { ok: false, erros }.
export function editarAnimal(db, codigo, entrada, { hoje, agora, usuario = USUARIO_DEMO }) {
  const linha = buscarLinha(db, codigo);
  if (!linha) return null;
  const atual = formaDoCorpo(linha);
  const r = validarAnimal(entrada, contexto(db, "editar", hoje, atual));
  if (!r.ok) return r;
  const v = r.valores;
  // Só os campos que mudaram de verdade entram na auditoria (D3).
  const mudancas = mudancasEdicao(CAMPOS_EDITAVEIS, atual, v);
  if (mudancas.length === 0) return { ok: true, codigo: atual.codigo, alterado: false };
  const paiId = v.paiCodigo === atual.paiCodigo ? linha.pai_id : (r.pai?.id ?? null);
  const maeId = v.maeCodigo === atual.maeCodigo ? linha.mae_id : (r.mae?.id ?? null);
  return emTransacao(db, () => {
    db.prepare(
      `UPDATE animais SET brinco = :brinco, nome = :nome, raca = :raca, sexo = :sexo, categoria = :categoria,
                          nascimento = :nascimento, nascimento_estimado = :estimado, pai_id = :pai, mae_id = :mae,
                          observacoes = :obs, status = :status, data_saida = :saida, motivo_saida = :motivo
        WHERE id = :id`,
    ).run({
      id: atual.id,
      brinco: v.brinco,
      nome: v.nome,
      raca: v.raca,
      sexo: v.sexo,
      categoria: v.categoria,
      nascimento: v.nascimento,
      estimado: v.nascimentoEstimado ? 1 : 0,
      pai: paiId,
      mae: maeId,
      obs: v.observacoes,
      status: v.status,
      saida: v.dataSaida,
      motivo: v.motivoSaida,
    });
    gravarAuditoria(db, { acao: "editado", animalId: atual.id, mudancas, agora, usuario });
    return { ok: true, codigo: atual.codigo, alterado: true };
  });
}

