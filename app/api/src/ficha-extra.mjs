// Ficha do animal (visual novo): o que a ficha não tinha pronto.
// - alimentacaoDoAnimal: cada fornecimento ao lote em que o animal estava NAQUELE dia (mesma
//   presença e mesmo rateio exato do custo de alimentação, D3), com a parte dele em kg e em R$.
// - proximasAcoesDoAnimal: o que está previsto para o animal ou para o lote atual dele
//   (próximo manejo, parto previsto, atividades pendentes e alertas abertos).
// Só leitura, SQL parametrizado. Nenhum número existente muda: o total de alimentação aqui é
// a soma das mesmas partes de custoAlimentacaoDoAnimal.
import { consumosEmOrdem, presenca } from "./estoque.mjs";
import { ratear } from "./regras.mjs";
import { TIPOS_ALERTA, TIPOS_MANEJO, TIPOS_TAREFA } from "./regras-manejo.mjs";

const rotulo = (lista, v) => lista.find((x) => x.valor === v)?.rotulo ?? v;
const LIMITE_PROXIMAS = 8;

/** Fornecimentos que alimentaram o animal (do mais novo para o mais antigo). */
export function alimentacaoDoAnimal(db, animalId) {
  const pres = presenca(db);
  const itens = [];
  for (const m of consumosEmOrdem(db)) {
    if (pres.loteDoAnimal(animalId, m.data) !== m.lote_id) continue;
    const ids = pres.animaisNoLote(m.lote_id, m.data);
    const i = ids.indexOf(animalId);
    if (i < 0) continue;
    itens.push({
      id: m.id,
      data: m.data,
      loteId: m.lote_id,
      loteNome: m.lote_nome,
      produtoId: m.produto_id,
      produto: m.produto_nome,
      unidade: m.unidade,
      quantidadeLote: m.quantidade,
      animaisNoLote: ids.length,
      quantidadeAnimal: Math.round((m.quantidade / ids.length) * 100) / 100,
      custoLoteCentavos: m.custo_centavos,
      custoAnimalCentavos: ratear(m.custo_centavos, ids.length)[i],
    });
  }
  itens.reverse();
  // Total por unidade (kg, saco...): somar unidades diferentes não faz sentido.
  const porUnidade = new Map();
  for (const x of itens) porUnidade.set(x.unidade, Math.round(((porUnidade.get(x.unidade) ?? 0) + x.quantidadeAnimal) * 100) / 100);
  return {
    itens,
    totalPorUnidade: [...porUnidade].map(([unidade, quantidade]) => ({ unidade, quantidade })),
    custoTotalCentavos: itens.reduce((t, x) => t + x.custoAnimalCentavos, 0),
    nota: "Estimado: em cada fornecimento ao lote, a quantidade e o custo divididos pelos animais que estavam nele naquele dia.",
  };
}

/**
 * Próximas ações do animal (ou do lote atual dele), da data mais próxima para a mais distante.
 * a = { id, loteId, sexo, status }. Animal fora do rebanho ativo não tem próxima ação.
 */
export function proximasAcoesDoAnimal(db, a, hoje) {
  if (a.status !== "ativo") return [];
  const lote = a.loteId ?? -1;
  const lista = [];

  // Próximo manejo marcado num manejo (não anulado) do animal ou do lote atual.
  for (const m of db
    .prepare(
      `SELECT id, tipo, produto, proxima_data, animal_id FROM eventos_sanitarios
        WHERE anulado_em IS NULL AND proxima_data >= :hoje AND (animal_id = :animal OR lote_id = :lote)
        ORDER BY proxima_data, id`,
    )
    .all({ hoje, animal: a.id, lote })) {
    lista.push({
      tipo: "manejo",
      data: m.proxima_data,
      titulo: `${rotulo(TIPOS_MANEJO, m.tipo)}${m.produto ? `: ${m.produto}` : ""}`,
      alvo: m.animal_id === a.id ? "animal" : "lote",
      manejoId: m.id,
      tarefaId: null,
      alertaId: null,
    });
  }

  // Parto previsto: só o do evento reprodutivo mais recente da fêmea (um parto depois o encerra).
  if (a.sexo === "F") {
    const e = db
      .prepare("SELECT id, previsao_parto FROM eventos_reprodutivos WHERE femea_id = ? ORDER BY data DESC, id DESC LIMIT 1")
      .get(a.id);
    if (e?.previsao_parto && e.previsao_parto >= hoje) {
      lista.push({ tipo: "parto", data: e.previsao_parto, titulo: "Parto previsto", alvo: "animal", manejoId: null, tarefaId: null, alertaId: null });
    }
  }

  // Atividades pendentes do animal ou do lote (as atrasadas também: continuam por fazer).
  for (const t of db
    .prepare(
      `SELECT id, titulo, tipo, data, animal_id FROM tarefas
        WHERE status = 'pendente' AND (animal_id = :animal OR lote_id = :lote)
        ORDER BY data, id`,
    )
    .all({ animal: a.id, lote })) {
    lista.push({
      tipo: "atividade",
      data: t.data,
      titulo: `${rotulo(TIPOS_TAREFA, t.tipo)}: ${t.titulo}`,
      alvo: t.animal_id === a.id ? "animal" : "lote",
      atrasada: t.data < hoje,
      manejoId: null,
      tarefaId: t.id,
      alertaId: null,
    });
  }

  // Alertas abertos que não vêm de um manejo, parto ou atividade (esses já estão acima).
  for (const al of db
    .prepare(
      `SELECT id, tipo, titulo, data_prevista, animal_id FROM alertas
        WHERE status <> 'resolvido' AND (animal_id = :animal OR lote_id = :lote)
          AND evento_sanitario_id IS NULL AND evento_reprodutivo_id IS NULL AND tarefa_id IS NULL
        ORDER BY COALESCE(data_prevista, criado_em), id`,
    )
    .all({ animal: a.id, lote })) {
    lista.push({
      tipo: "alerta",
      data: al.data_prevista,
      titulo: al.titulo || rotulo(TIPOS_ALERTA, al.tipo),
      alvo: al.animal_id === a.id ? "animal" : "lote",
      manejoId: null,
      tarefaId: null,
      alertaId: al.id,
    });
  }

  // Sem data (alerta) vai para o começo: é algo já em aberto.
  lista.sort((x, y) => (x.data ?? "").localeCompare(y.data ?? ""));
  return lista.slice(0, LIMITE_PROXIMAS);
}
