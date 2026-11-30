// Regras da Parte 8 (funções puras): manejo sanitário, reprodução, funcionários, atividades,
// ponto e alertas. Cada validação devolve { ok, valores } ou { ok: false, erros: { campo: msg } }.
import { conferencia, dataValida, somarDias } from "./regras.mjs";

const RE_ID = /^[1-9]\d{0,8}$/;
const RE_CODIGO = /^[A-Z]{3}-\d{3,6}$/;
const RE_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const vazio = (v) => v === undefined || v === null || v === "";
const naLista = (lista, v) => lista.some((x) => x.valor === v);
export const idValido = (x) => (typeof x === "string" && RE_ID.test(x) ? Number(x) : null);
const idDoCorpo = (x) => (Number.isSafeInteger(x) && x > 0 ? x : typeof x === "string" && RE_ID.test(x) ? Number(x) : null);
const VALOR_MAX = 100_000_000_000;

// ---------- Sanidade (spec 10) ----------

export const TIPOS_MANEJO = [
  { valor: "vacinacao", rotulo: "Vacinação" },
  { valor: "vermifugacao", rotulo: "Vermifugação" },
  { valor: "medicamento", rotulo: "Medicamento/tratamento" },
  { valor: "exame", rotulo: "Exame/diagnóstico" },
  { valor: "ocorrencia", rotulo: "Doença/ocorrência" },
  { valor: "consulta", rotulo: "Consulta veterinária" },
  { valor: "procedimento", rotulo: "Procedimento" },
  { valor: "outro", rotulo: "Outro manejo" },
];
export const UNIDADES_DOSE = [
  { valor: "ml", rotulo: "ml" },
  { valor: "mg", rotulo: "mg" },
  { valor: "g", rotulo: "g" },
  { valor: "dose", rotulo: "dose" },
  { valor: "comprimido", rotulo: "comprimido" },
  { valor: "outro", rotulo: "outra" },
];
export const LIMITES_MANEJO = { produto: 100, responsavel: 60, veterinario: 60, observacao: 500, doseMax: 10_000, proximaDias: 730, motivo: 200 };
const ACEITOS_MANEJO = new Set(["data", "tipo", "produto", "dose", "unidadeDose", "animalCodigo", "loteId", "responsavel", "veterinario", "custoCentavos", "proximaData", "observacao"]);

// ctx = { hoje, animal(codigo) -> {id, codigo, status, dataEntrada, dataSaida} | null, lote(id) -> {id, nome, status, animaisNoDia(data)} | null }
export function validarManejo(entrada, ctx) {
  const { erro, texto, fim } = conferencia(entrada, ACEITOS_MANEJO);
  const v = { data: null, tipo: null, produto: null, dose: null, unidadeDose: null, animalId: null, loteId: null, animaisNoLote: null, responsavel: null, veterinario: null, custoCentavos: 0, proximaData: null, observacao: null };
  if (!naLista(TIPOS_MANEJO, entrada.tipo)) erro("tipo", "Escolha o tipo do manejo.");
  else v.tipo = entrada.tipo;
  if (vazio(entrada.data)) erro("data", "Informe a data.");
  else if (!dataValida(entrada.data)) erro("data", "Data inválida: use AAAA-MM-DD.");
  else if (entrada.data > ctx.hoje) erro("data", "A data não pode ser no futuro.");
  else v.data = entrada.data;
  for (const [k, max, art] of [
    ["produto", LIMITES_MANEJO.produto, "o produto/procedimento"],
    ["responsavel", LIMITES_MANEJO.responsavel, "o responsável"],
    ["veterinario", LIMITES_MANEJO.veterinario, "o veterinário"],
    ["observacao", LIMITES_MANEJO.observacao, "a observação"],
  ]) {
    const t = texto(k, entrada[k], max, art);
    if (t !== undefined) v[k] = t;
  }
  if (v.produto === null && (v.tipo === "vacinacao" || v.tipo === "vermifugacao" || v.tipo === "medicamento")) erro("produto", "Informe o produto usado.");
  if (!vazio(entrada.dose)) {
    if (typeof entrada.dose !== "number" || !Number.isFinite(entrada.dose) || entrada.dose <= 0 || entrada.dose > LIMITES_MANEJO.doseMax) erro("dose", `Dose: número maior que 0 e até ${LIMITES_MANEJO.doseMax}.`);
    else v.dose = Math.round(entrada.dose * 100) / 100;
    if (!naLista(UNIDADES_DOSE, entrada.unidadeDose)) erro("unidadeDose", "Escolha a unidade da dose.");
    else v.unidadeDose = entrada.unidadeDose;
  } else if (!vazio(entrada.unidadeDose)) erro("dose", "Informe a dose ou deixe a unidade vazia.");
  if (!vazio(entrada.custoCentavos)) {
    if (!Number.isSafeInteger(entrada.custoCentavos) || entrada.custoCentavos < 0 || entrada.custoCentavos > VALOR_MAX) erro("custoCentavos", "Custo em centavos: número inteiro, 0 ou mais.");
    else v.custoCentavos = entrada.custoCentavos;
  }
  if (!vazio(entrada.proximaData)) {
    if (!dataValida(entrada.proximaData)) erro("proximaData", "Data inválida: use AAAA-MM-DD.");
    else if (v.data && entrada.proximaData <= v.data) erro("proximaData", "A próxima data precisa ser depois da data do manejo.");
    else if (entrada.proximaData > somarDias(ctx.hoje, LIMITES_MANEJO.proximaDias)) erro("proximaData", "A próxima data pode ser no máximo 2 anos à frente.");
    else v.proximaData = entrada.proximaData;
  }
  // Animal OU lote.
  const temAnimal = !vazio(entrada.animalCodigo);
  const temLote = !vazio(entrada.loteId);
  if (temAnimal === temLote) erro("animalCodigo", "Escolha um animal ou um lote (só um dos dois).");
  else if (temAnimal) {
    const c = typeof entrada.animalCodigo === "string" ? entrada.animalCodigo.trim().toUpperCase() : "";
    const a = RE_CODIGO.test(c) ? ctx.animal(c) : null;
    if (!a) erro("animalCodigo", "Animal não encontrado: confira o código (ex.: BOI-012).");
    else if (v.data && v.data < a.dataEntrada) erro("data", `O manejo é antes da entrada do ${a.codigo} na fazenda.`);
    else if (v.data && a.dataSaida && v.data > a.dataSaida) erro("data", `O ${a.codigo} já tinha saído da fazenda nessa data.`);
    else v.animalId = a.id;
  } else {
    const id = idDoCorpo(entrada.loteId);
    const l = id ? ctx.lote(id) : null;
    if (!l) erro("loteId", "Lote não encontrado.");
    else if (v.data) {
      const n = l.animaisNoDia(v.data);
      if (n === 0) erro("loteId", `O lote ${l.nome} não tinha animais nessa data.`);
      else {
        v.loteId = l.id;
        v.animaisNoLote = n;
      }
    }
  }
  return fim(v);
}

export function validarAnulacaoManejo(entrada) {
  const { erro, texto, fim } = conferencia(entrada, new Set(["motivo"]));
  const m = texto("motivo", entrada.motivo, LIMITES_MANEJO.motivo, "o motivo");
  if (m === null) erro("motivo", "Informe o motivo da anulação.");
  return fim({ motivo: m });
}

// ---------- Reprodução (spec 11) ----------

export const TIPOS_REPRODUCAO = [
  { valor: "cobertura", rotulo: "Cobertura (monta natural)" },
  { valor: "inseminacao", rotulo: "Inseminação" },
  { valor: "diagnostico", rotulo: "Diagnóstico de prenhez" },
  { valor: "parto", rotulo: "Parto/nascimento" },
  { valor: "outro", rotulo: "Outro" },
];
export const RESULTADOS_REPRODUCAO = [
  { valor: "prenhe", rotulo: "Prenhe", tipos: ["diagnostico"] },
  { valor: "vazia", rotulo: "Vazia", tipos: ["diagnostico"] },
  { valor: "inconclusivo", rotulo: "Inconclusivo", tipos: ["diagnostico"] },
  { valor: "nascido_vivo", rotulo: "Nascido vivo", tipos: ["parto"] },
  { valor: "natimorto", rotulo: "Natimorto", tipos: ["parto"] },
  { valor: "aborto", rotulo: "Aborto", tipos: ["parto", "outro"] },
];
export const LIMITES_REPRODUCAO = { responsavel: 60, observacao: 500, previsaoDias: 400 };
const ACEITOS_REPRODUCAO = new Set(["femeaCodigo", "machoCodigo", "tipo", "data", "resultado", "previsaoParto", "filhoteCodigo", "responsavel", "observacao"]);

// ctx = { hoje, animal(codigo) -> {id, codigo, especie, sexo, status, dataEntrada, dataSaida} | null }
export function validarReproducao(entrada, ctx) {
  const { erro, texto, fim } = conferencia(entrada, ACEITOS_REPRODUCAO);
  const v = { femeaId: null, machoId: null, tipo: null, data: null, resultado: null, previsaoParto: null, filhoteId: null, responsavel: null, observacao: null };
  if (!naLista(TIPOS_REPRODUCAO, entrada.tipo)) erro("tipo", "Escolha o tipo do evento.");
  else v.tipo = entrada.tipo;
  if (vazio(entrada.data)) erro("data", "Informe a data.");
  else if (!dataValida(entrada.data)) erro("data", "Data inválida: use AAAA-MM-DD.");
  else if (entrada.data > ctx.hoje) erro("data", "A data não pode ser no futuro.");
  else v.data = entrada.data;
  for (const [k, max, art] of [
    ["responsavel", LIMITES_REPRODUCAO.responsavel, "o responsável"],
    ["observacao", LIMITES_REPRODUCAO.observacao, "a observação"],
  ]) {
    const t = texto(k, entrada[k], max, art);
    if (t !== undefined) v[k] = t;
  }
  const buscar = (k, rotulo) => {
    if (vazio(entrada[k])) return null;
    const c = typeof entrada[k] === "string" ? entrada[k].trim().toUpperCase() : "";
    const a = RE_CODIGO.test(c) ? ctx.animal(c) : null;
    if (!a) erro(k, `${rotulo} não encontrado: confira o código.`);
    return a;
  };
  const f = buscar("femeaCodigo", "Animal");
  if (vazio(entrada.femeaCodigo)) erro("femeaCodigo", "Informe a fêmea (matriz).");
  else if (f) {
    if (f.sexo !== "F") erro("femeaCodigo", `${f.codigo} não é fêmea.`);
    else if (v.data && v.data < f.dataEntrada) erro("data", `O evento é antes da entrada da ${f.codigo} na fazenda.`);
    else if (v.data && f.dataSaida && v.data > f.dataSaida) erro("data", `A ${f.codigo} já tinha saído da fazenda nessa data.`);
    else v.femeaId = f.id;
  }
  const m = buscar("machoCodigo", "Reprodutor");
  if (m && f) {
    if (m.sexo !== "M") erro("machoCodigo", `${m.codigo} não é macho.`);
    else if (m.especie !== f.especie) erro("machoCodigo", "O reprodutor precisa ser da mesma espécie da fêmea.");
    else v.machoId = m.id;
  }
  if (!vazio(entrada.machoCodigo) && v.tipo && !["cobertura", "inseminacao"].includes(v.tipo)) erro("machoCodigo", "Reprodutor só na cobertura ou inseminação.");
  const filhote = buscar("filhoteCodigo", "Filhote");
  if (filhote) {
    if (v.tipo !== "parto") erro("filhoteCodigo", "Filhote só no evento de parto.");
    else if (f && filhote.especie !== f.especie) erro("filhoteCodigo", "O filhote precisa ser da mesma espécie da mãe.");
    else if (filhote.id === f?.id) erro("filhoteCodigo", "O filhote não pode ser a própria mãe.");
    else v.filhoteId = filhote.id;
  }
  if (!vazio(entrada.resultado)) {
    const r = RESULTADOS_REPRODUCAO.find((x) => x.valor === entrada.resultado);
    if (!r) erro("resultado", "Resultado inválido.");
    else if (v.tipo && !r.tipos.includes(v.tipo)) erro("resultado", `“${r.rotulo}” não vale para este tipo de evento.`);
    else v.resultado = r.valor;
  }
  if (!vazio(entrada.previsaoParto)) {
    if (!dataValida(entrada.previsaoParto)) erro("previsaoParto", "Data inválida: use AAAA-MM-DD.");
    else if (v.data && entrada.previsaoParto <= v.data) erro("previsaoParto", "A previsão de parto precisa ser depois do evento.");
    else if (entrada.previsaoParto > somarDias(ctx.hoje, LIMITES_REPRODUCAO.previsaoDias)) erro("previsaoParto", "Previsão longe demais (máximo 400 dias).");
    else if (v.tipo === "parto" || ["vazia", "inconclusivo"].includes(v.resultado)) erro("previsaoParto", "Previsão de parto só com cobertura, inseminação ou prenhez confirmada.");
    else v.previsaoParto = entrada.previsaoParto;
  }
  return fim(v);
}

// ---------- Funcionários (spec 16) ----------

export const PERFIS_FUNCIONARIO = [
  { valor: "administrador", rotulo: "Administrador" },
  { valor: "campo", rotulo: "Campo/Operador" },
  { valor: "nenhum", rotulo: "Sem acesso ao sistema" },
];
export const LIMITES_FUNCIONARIO = { nome: 60, funcao: 60, telefone: 20, email: 100, observacoes: 500 };
export const ROTULOS_FUNCIONARIO = { nome: "Nome", funcao: "Função", telefone: "Telefone", email: "E-mail", perfil: "Perfil de acesso", status: "Status", admissao: "Admissão", observacoes: "Observações" };
const CAMPOS_FUNCIONARIO = Object.keys(ROTULOS_FUNCIONARIO);

export function validarFuncionario(entrada, ctx) {
  const { erro, tem, texto, fim } = conferencia(entrada, new Set(CAMPOS_FUNCIONARIO));
  const criar = ctx.modo === "criar";
  const v = criar ? { nome: null, funcao: null, telefone: null, email: null, perfil: "nenhum", status: "ativo", admissao: null, observacoes: null } : { ...ctx.atual };
  for (const k of CAMPOS_FUNCIONARIO) if (tem(k)) v[k] = entrada[k];
  for (const [k, art] of [["nome", "o nome"], ["funcao", "a função"], ["telefone", "o telefone"], ["email", "o e-mail"], ["observacoes", "as observações"]]) {
    const t = texto(k, v[k], LIMITES_FUNCIONARIO[k], art);
    if (t !== undefined) v[k] = t;
  }
  if (v.nome === null) erro("nome", "Informe o nome.");
  if (v.funcao === null) erro("funcao", "Informe a função (ex.: Vaqueiro).");
  if (typeof v.telefone === "string" && !/^[\d ()+-]{8,20}$/.test(v.telefone)) erro("telefone", "Telefone só com números, espaço, parênteses, + e traço.");
  if (typeof v.email === "string" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) erro("email", "E-mail inválido.");
  if (!naLista(PERFIS_FUNCIONARIO, v.perfil)) erro("perfil", "Escolha o perfil de acesso.");
  if (!["ativo", "inativo"].includes(v.status)) erro("status", "Status inválido: use ativo ou inativo.");
  else if (criar && v.status !== "ativo") erro("status", "O funcionário nasce ativo.");
  if (!vazio(v.admissao)) {
    if (!dataValida(v.admissao)) erro("admissao", "Data inválida: use AAAA-MM-DD.");
    else if (v.admissao > ctx.hoje) erro("admissao", "A admissão não pode ser no futuro.");
  } else v.admissao = null;
  return fim(v);
}

// ---------- Atividades (spec 16) ----------

export const TIPOS_TAREFA = [
  { valor: "alimentacao", rotulo: "Alimentação" },
  { valor: "pesagem", rotulo: "Pesagem" },
  { valor: "sanidade", rotulo: "Sanidade" },
  { valor: "manutencao", rotulo: "Manutenção" },
  { valor: "movimentacao", rotulo: "Movimentação de animais" },
  { valor: "limpeza", rotulo: "Limpeza" },
  { valor: "outro", rotulo: "Outra" },
];
export const LIMITES_TAREFA = { titulo: 100, descricao: 500, passadoDias: 30, futuroDias: 366 };
const ACEITOS_TAREFA = new Set(["titulo", "tipo", "data", "hora", "responsavelId", "animalCodigo", "loteId", "localId", "descricao"]);

// ctx = { hoje, funcionario(id) -> {id, nome, status} | null, animal(codigo), lote(id), local(id) }
export function validarTarefa(entrada, ctx) {
  const { erro, texto, fim } = conferencia(entrada, ACEITOS_TAREFA);
  const v = { titulo: null, tipo: null, data: null, hora: null, responsavelId: null, animalId: null, loteId: null, localId: null, descricao: null };
  const t = texto("titulo", entrada.titulo, LIMITES_TAREFA.titulo, "o título");
  if (t === null) erro("titulo", "Informe o título da atividade.");
  else if (t !== undefined) v.titulo = t;
  const d = texto("descricao", entrada.descricao, LIMITES_TAREFA.descricao, "a descrição");
  if (d !== undefined) v.descricao = d;
  if (!naLista(TIPOS_TAREFA, entrada.tipo)) erro("tipo", "Escolha o tipo da atividade.");
  else v.tipo = entrada.tipo;
  if (vazio(entrada.data)) erro("data", "Informe a data.");
  else if (!dataValida(entrada.data)) erro("data", "Data inválida: use AAAA-MM-DD.");
  else if (entrada.data < somarDias(ctx.hoje, -LIMITES_TAREFA.passadoDias)) erro("data", "A data pode ser no máximo 30 dias atrás.");
  else if (entrada.data > somarDias(ctx.hoje, LIMITES_TAREFA.futuroDias)) erro("data", "A data pode ser no máximo 1 ano à frente.");
  else v.data = entrada.data;
  if (!vazio(entrada.hora)) {
    if (typeof entrada.hora !== "string" || !RE_HORA.test(entrada.hora)) erro("hora", "Hora inválida: use HH:MM.");
    else v.hora = entrada.hora;
  }
  if (vazio(entrada.responsavelId)) erro("responsavelId", "Escolha o responsável.");
  else {
    const f = idDoCorpo(entrada.responsavelId) ? ctx.funcionario(idDoCorpo(entrada.responsavelId)) : null;
    if (!f) erro("responsavelId", "Funcionário não encontrado.");
    else if (f.status !== "ativo") erro("responsavelId", `${f.nome} está inativo.`);
    else v.responsavelId = f.id;
  }
  if (!vazio(entrada.animalCodigo)) {
    const c = typeof entrada.animalCodigo === "string" ? entrada.animalCodigo.trim().toUpperCase() : "";
    const a = RE_CODIGO.test(c) ? ctx.animal(c) : null;
    if (!a) erro("animalCodigo", "Animal não encontrado: confira o código.");
    else if (a.status !== "ativo") erro("animalCodigo", `${a.codigo} não está mais ativo.`);
    else v.animalId = a.id;
  }
  if (!vazio(entrada.loteId)) {
    const l = idDoCorpo(entrada.loteId) ? ctx.lote(idDoCorpo(entrada.loteId)) : null;
    if (!l) erro("loteId", "Lote não encontrado.");
    else if (l.status !== "ativo") erro("loteId", `O lote ${l.nome} está encerrado.`);
    else v.loteId = l.id;
  }
  if (!vazio(entrada.localId)) {
    const l = idDoCorpo(entrada.localId) ? ctx.local(idDoCorpo(entrada.localId)) : null;
    if (!l) erro("localId", "Local não encontrado.");
    else if (l.status !== "ativo") erro("localId", `O local ${l.nome} está inativo.`);
    else v.localId = l.id;
  }
  return fim(v);
}

// ---------- Ponto (spec 16, demo simplificada) ----------

const ACEITOS_PONTO = new Set(["funcionarioId", "data", "entrada", "saida", "observacao"]);

// ctx = { hoje, funcionario(id), registro(funcionarioId, data) -> {id, entrada, saida} | null, proprio: id | null }
export function validarPonto(entrada, ctx) {
  const { erro, texto, fim } = conferencia(entrada, ACEITOS_PONTO);
  const v = { funcionarioId: null, data: null, entrada: null, saida: null, observacao: null, atualId: null };
  const id = ctx.proprio ?? idDoCorpo(entrada.funcionarioId);
  const f = id ? ctx.funcionario(id) : null;
  if (!f) erro("funcionarioId", "Escolha o funcionário.");
  else if (f.status !== "ativo") erro("funcionarioId", `${f.nome} está inativo.`);
  else v.funcionarioId = f.id;
  if (vazio(entrada.data)) erro("data", "Informe a data.");
  else if (!dataValida(entrada.data)) erro("data", "Data inválida: use AAAA-MM-DD.");
  else if (entrada.data > ctx.hoje) erro("data", "A data não pode ser no futuro.");
  else if (entrada.data < somarDias(ctx.hoje, -31)) erro("data", "Na demo, o ponto aceita só os últimos 31 dias.");
  else v.data = entrada.data;
  for (const k of ["entrada", "saida"]) {
    if (vazio(entrada[k])) continue;
    if (typeof entrada[k] !== "string" || !RE_HORA.test(entrada[k])) erro(k, "Hora inválida: use HH:MM.");
    else v[k] = entrada[k];
  }
  const o = texto("observacao", entrada.observacao, 200, "a observação");
  if (o !== undefined) v.observacao = o;
  const atual = v.funcionarioId && v.data ? ctx.registro(v.funcionarioId, v.data) : null;
  if (atual) {
    v.atualId = atual.id;
    if (v.entrada === null) v.entrada = atual.entrada;
  }
  if (v.entrada === null && !vazio(entrada.saida)) erro("entrada", "Registre a entrada antes da saída.");
  else if (v.entrada === null) erro("entrada", "Informe a hora de entrada.");
  // Saída menor que a entrada = turno que vira a noite (ex.: 22:00 -> 06:00); igual não vale.
  if (v.entrada && v.saida && v.saida === v.entrada) erro("saida", "A saída precisa ser diferente da entrada.");
  else if (v.entrada && v.saida && minutosTrabalhados(v.entrada, v.saida) > TURNO_MAXIMO_MIN) {
    erro("saida", v.saida < v.entrada ? "A saída precisa ser depois da entrada (turno da noite: até 16 horas)." : "Turno acima de 16 horas: confira os horários.");
  }
  if (atual?.saida && v.saida === null) v.saida = atual.saida;
  return fim(v);
}

/** "07:00"–"16:30" -> 570 minutos; sem saída -> null. */
/** Turno mais longo aceito (a saída antes da entrada só vale como turno da noite até esse limite). */
export const TURNO_MAXIMO_MIN = 16 * 60;

export function minutosTrabalhados(entrada, saida) {
  if (!entrada || !saida) return null;
  const m = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const d = m(saida) - m(entrada);
  // Saída antes da entrada no relógio = saiu no dia seguinte (turno da noite).
  return d < 0 ? d + 24 * 60 : d;
}

// ---------- Alertas (spec 18) ----------

export const TIPOS_ALERTA = [
  { valor: "estoque_minimo", rotulo: "Estoque abaixo do mínimo" },
  { valor: "vacina", rotulo: "Vacina" },
  { valor: "vermifugacao", rotulo: "Vermifugação" },
  { valor: "manejo", rotulo: "Próximo manejo" },
  { valor: "sem_pesagem", rotulo: "Sem pesagem" },
  { valor: "parto", rotulo: "Previsão de parto" },
  { valor: "atividade", rotulo: "Atividade atrasada" },
  { valor: "despesa_limite", rotulo: "Despesa acima do limite" },
];
export const STATUS_ALERTA = [
  { valor: "novo", rotulo: "Novo" },
  { valor: "visto", rotulo: "Visto" },
  { valor: "resolvido", rotulo: "Resolvido" },
];
/** Regras demonstrativas (Parte 9 mostra em Configurações). */
export const REGRAS_ALERTA = { limiteDespesaMesCentavos: 3_000_000, diasSemPesagem: 60 };

export function validarFiltrosAlertas(q) {
  const f = { status: "abertos", tipo: null };
  const erros = {};
  if (!vazio(q.status)) {
    if (q.status === "abertos" || q.status === "todos" || naLista(STATUS_ALERTA, q.status)) f.status = q.status;
    else erros.status = "Status inválido.";
  }
  if (!vazio(q.tipo)) {
    if (naLista(TIPOS_ALERTA, q.tipo)) f.tipo = q.tipo;
    else erros.tipo = "Tipo inválido.";
  }
  return Object.keys(erros).length ? { ok: false, erros } : { ok: true, filtros: f };
}

/** Novo -> visto -> resolvido; resolvido pode voltar a novo (reabrir). Estoque mínimo só se resolve repondo. */
export function validarStatusAlerta(entrada, alerta) {
  const { erro, fim } = conferencia(entrada, new Set(["status"]));
  if (!naLista(STATUS_ALERTA, entrada.status)) erro("status", "Status inválido: novo, visto ou resolvido.");
  else if (entrada.status === alerta.status) erro("status", "O alerta já está com esse status.");
  else if (alerta.tipo === "estoque_minimo" && entrada.status === "resolvido") erro("status", "O alerta de estoque é resolvido sozinho quando o saldo volta acima do mínimo.");
  else if (alerta.tipo === "estoque_minimo" && alerta.status === "resolvido") erro("status", "O alerta de estoque só reabre sozinho, se o saldo cair de novo.");
  return fim({ status: entrada.status });
}
