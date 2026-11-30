// Regras puras da Parte 7 (sem banco): financeiro, venda de animal e fornecedor.
// Dinheiro sempre em centavos inteiros; datas "AAAA-MM-DD". Mesmo formato de erro por campo das
// partes anteriores ({ ok: false, erros: { campo: "mensagem" } }).
import { LIMITES_ENTRADA, PERIODOS, conferencia, dataBR, dataValida, lerPeso, multDiv, ratear, somarDias } from "./regras.mjs";

export const VALOR_MAX_CENTAVOS = LIMITES_ENTRADA.valorMaxCentavos;

// Spec 13.1 e 13.2. O valor gravado é o próprio rótulo (as despesas do seed já usam estes nomes).
export const CATEGORIAS_RECEITA = ["Venda de animais", "Venda de produtos", "Outras receitas", "Ajuste de entrada"];
export const CATEGORIAS_DESPESA = [
  "Compra de animais",
  "Ração e insumos",
  "Suplementos",
  "Medicamentos e vacinas",
  "Veterinário",
  "Mão de obra",
  "Combustível",
  "Manutenção",
  "Frete",
  "Equipamentos",
  "Despesas da venda",
  "Outras despesas",
];
// Estas só nascem dos fluxos próprios (entrada de animal e venda): lançar à mão contaria duas vezes.
export const CATEGORIAS_SO_AUTOMATICAS = { "Compra de animais": "Entrada de animal (Animais › Entrada)", "Venda de animais": "Vendas", "Despesas da venda": "Vendas" };

export const STATUS_LANCAMENTO = [
  { valor: "previsto", rotulo: "Previsto" },
  { valor: "pendente", rotulo: "Pendente" },
  { valor: "pago", rotulo: "Pago/recebido" },
  { valor: "cancelado", rotulo: "Cancelado" },
];
export const FORMAS_PAGAMENTO = [
  { valor: "pix", rotulo: "Pix" },
  { valor: "boleto", rotulo: "Boleto" },
  { valor: "transferencia", rotulo: "Transferência" },
  { valor: "dinheiro", rotulo: "Dinheiro" },
  { valor: "cartao", rotulo: "Cartão" },
  { valor: "cheque", rotulo: "Cheque" },
  { valor: "outro", rotulo: "Outro" },
];
export const ORIGENS_LANCAMENTO = [
  { valor: "manual", rotulo: "Manual" },
  { valor: "compra_animais", rotulo: "Compra de animais" },
  { valor: "compra_estoque", rotulo: "Compra de estoque" },
  { valor: "venda_animal", rotulo: "Venda de animal" },
  { valor: "despesa_venda", rotulo: "Despesa da venda" },
];
export const LIMITES_FINANCEIRO = { descricao: 200, contraparte: 100, observacao: 500, futuroDias: 366, passadoDias: 3653 };

export const ROTULOS_LANCAMENTO = {
  tipo: "Tipo",
  categoria: "Categoria",
  descricao: "Descrição",
  valorCentavos: "Valor",
  dataCompetencia: "Data de competência",
  status: "Status",
  dataPagamento: "Data do pagamento",
  formaPagamento: "Forma de pagamento",
  contraparte: "Fornecedor/cliente",
  loteId: "Lote",
  animalId: "Animal",
  observacao: "Observação",
};

const RE_ID = /^[1-9]\d{0,8}$/;
const RE_CODIGO = /^[A-Z]{3}-\d{3,6}$/;
const vazio = (v) => v === undefined || v === null || v === "";
const naLista = (lista, v) => lista.some((x) => x.valor === v);
const reaisBR = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// ---------- Filtros do Financeiro ----------

// periodo: 30, 90, 365 ou "todos"; tipo, categoria, status e origem só da lista.
export function validarFiltrosFinanceiro(query, extras = []) {
  const q = query ?? {};
  const f = { periodo: 30, tipo: null, categoria: null, status: null, origem: null };
  const um = (k) => (typeof q[k] === "string" ? q[k] : undefined);
  if (!vazio(q.periodo)) {
    if (um("periodo") === "todos") f.periodo = "todos";
    else {
      const p = PERIODOS.find((x) => String(x.valor) === um("periodo"));
      if (!p) return { ok: false, erro: "Período inválido: use 30, 90, 365 ou todos." };
      f.periodo = p.valor;
    }
  }
  if (!vazio(q.tipo)) {
    if (!["receita", "despesa"].includes(um("tipo"))) return { ok: false, erro: "Tipo inválido: use receita ou despesa." };
    f.tipo = um("tipo");
  }
  if (!vazio(q.categoria)) {
    if (![...CATEGORIAS_RECEITA, ...CATEGORIAS_DESPESA, ...extras].includes(um("categoria"))) return { ok: false, erro: "Categoria inválida." };
    f.categoria = um("categoria");
  }
  if (!vazio(q.status)) {
    if (!naLista(STATUS_LANCAMENTO, um("status")) && um("status") !== "em_aberto") return { ok: false, erro: "Status inválido." };
    f.status = um("status");
  }
  if (!vazio(q.origem)) {
    if (!naLista(ORIGENS_LANCAMENTO, um("origem"))) return { ok: false, erro: "Origem inválida." };
    f.origem = um("origem");
  }
  return { ok: true, filtros: f };
}

// ---------- Lançamento ----------

const CAMPOS_LANCAMENTO = Object.keys(ROTULOS_LANCAMENTO).filter((k) => k !== "animalId");
const ACEITOS_LANCAMENTO = new Set([...CAMPOS_LANCAMENTO, "animalCodigo"]);
// O que um lançamento automático (compra/venda) aceita mudar.
const EDITAVEIS_AUTOMATICO = new Set(["status", "dataPagamento", "formaPagamento", "observacao"]);
const ARTIGO = { descricao: "a descrição", contraparte: "o fornecedor/cliente", observacao: "a observação" };

// ctx = { modo: "criar"|"editar", hoje, atual (forma do corpo, com origem) | null,
//   lote(id) -> {id, nome, status}|null, animal(codigo) -> {id, codigo, status}|null }.
// Devolve { ok: true, valores } (valores.animalId resolvido) ou { ok: false, erros }.
export function validarLancamento(entrada, ctx) {
  const { erro, tem, texto, fim } = conferencia(entrada, ACEITOS_LANCAMENTO);
  const criar = ctx.modo === "criar";
  const atual = ctx.atual;
  const automatico = !criar && atual.origem !== "manual";
  const v = criar
    ? { tipo: null, categoria: null, descricao: null, valorCentavos: null, dataCompetencia: null, status: "pago", dataPagamento: null, formaPagamento: null, contraparte: null, loteId: null, animalId: null, observacao: null }
    : { ...atual };
  if (automatico) {
    for (const k of Object.keys(entrada)) {
      const igual = k === "animalCodigo" ? (entrada[k] ?? null) === (atual.animalCodigo ?? null) : entrada[k] === atual[k];
      if (!EDITAVEIS_AUTOMATICO.has(k) && ACEITOS_LANCAMENTO.has(k) && !igual && entrada[k] !== undefined) {
        erro(k, "Este lançamento foi criado pela compra ou pela venda: só status, pagamento e observação mudam aqui.");
      }
    }
  }
  const pode = (k) => (automatico ? EDITAVEIS_AUTOMATICO.has(k) : true);
  for (const k of CAMPOS_LANCAMENTO) if (tem(k) && pode(k)) v[k] = entrada[k];

  if (!automatico) {
    if (!["receita", "despesa"].includes(v.tipo)) erro("tipo", "Escolha receita ou despesa.");
    const lista = v.tipo === "receita" ? (ctx.categorias?.receita ?? CATEGORIAS_RECEITA) : (ctx.categorias?.despesa ?? CATEGORIAS_DESPESA);
    if (vazio(v.categoria)) erro("categoria", "Escolha a categoria.");
    else if (typeof v.categoria !== "string" || !(v.tipo === "receita" || v.tipo === "despesa") || !lista.includes(v.categoria)) {
      erro("categoria", `Categoria inválida para ${v.tipo === "receita" ? "receita" : "despesa"}.`);
    } else if (Object.hasOwn(CATEGORIAS_SO_AUTOMATICAS, v.categoria) && (criar || v.categoria !== atual.categoria)) {
      erro("categoria", `${v.categoria} é lançada pela tela ${CATEGORIAS_SO_AUTOMATICAS[v.categoria]}, para não contar duas vezes.`);
    }
    const d = texto("descricao", v.descricao, LIMITES_FINANCEIRO.descricao, ARTIGO.descricao);
    if (d === null) erro("descricao", "Informe a descrição.");
    else if (d !== undefined) v.descricao = d;
    if (!Number.isSafeInteger(v.valorCentavos) || v.valorCentavos <= 0) erro("valorCentavos", "Informe o valor em centavos (número inteiro maior que 0), por exemplo 125000 para R$ 1.250,00.");
    else if (v.valorCentavos > VALOR_MAX_CENTAVOS) erro("valorCentavos", "Valor acima do limite aceito (R$ 1 bilhão).");
    if (vazio(v.dataCompetencia)) erro("dataCompetencia", "Informe a data de competência.");
    else if (!dataValida(v.dataCompetencia)) erro("dataCompetencia", "Data inválida: use AAAA-MM-DD.");
    else if (v.dataCompetencia > somarDias(ctx.hoje, LIMITES_FINANCEIRO.futuroDias)) erro("dataCompetencia", "A data pode ser no máximo um ano à frente.");
    else if (v.dataCompetencia < somarDias(ctx.hoje, -LIMITES_FINANCEIRO.passadoDias)) erro("dataCompetencia", "A data pode ser no máximo 10 anos atrás.");
    const c = texto("contraparte", v.contraparte, LIMITES_FINANCEIRO.contraparte, ARTIGO.contraparte);
    if (c !== undefined) v.contraparte = c;

    // Vínculo opcional (spec 13.3): um animal ou um lote, para o custo consolidado (13.6).
    v.animalId = criar ? null : atual.animalId;
    const codigo = tem("animalCodigo") ? entrada.animalCodigo : criar ? null : atual.animalCodigo;
    if (!vazio(codigo)) {
      if (typeof codigo !== "string" || !RE_CODIGO.test(codigo.trim().toUpperCase())) erro("animalCodigo", "Código do animal inválido, por exemplo BOI-012.");
      else {
        const a = ctx.animal(codigo.trim().toUpperCase());
        if (!a) erro("animalCodigo", `Não existe animal ${codigo.trim().toUpperCase()}.`);
        // B4: lançamento novo (ou vínculo trocado) só com animal ativo; o antigo continua editável.
        else if (a.status !== "ativo" && (criar || a.id !== atual.animalId)) erro("animalCodigo", `${a.codigo} não está ativo (${a.status}): escolha um animal ativo.`);
        else v.animalId = a.id;
      }
    } else v.animalId = null;
    if (!vazio(v.loteId)) {
      if (!Number.isInteger(v.loteId) || v.loteId < 1) erro("loteId", "Escolha um lote da lista.");
      else {
        const l = ctx.lote(v.loteId);
        if (!l) erro("loteId", "Esse lote não existe.");
        // B4: lote encerrado não recebe lançamento novo (o antigo continua editável).
        else if (l.status !== "ativo" && (criar || v.loteId !== atual.loteId)) erro("loteId", `O lote ${l.nome} está encerrado: escolha um lote ativo.`);
      }
    } else v.loteId = null;
    if (v.loteId !== null && v.animalId !== null) erro("loteId", "Ligue o lançamento a um animal ou a um lote, não aos dois.");
  }

  // Status, pagamento e observação: valem para manual e automático.
  if (!naLista(STATUS_LANCAMENTO, v.status)) erro("status", "Status inválido: use previsto, pendente, pago ou cancelado.");
  else if (v.status === "cancelado") {
    if (criar) erro("status", "O lançamento nasce previsto, pendente ou pago; cancele depois, se precisar.");
    else if (automatico) erro("status", "Lançamento da compra ou da venda não é cancelado: a operação continua valendo.");
  } else if (!criar && atual.status === "cancelado") erro("status", "Lançamento cancelado não volta: lance de novo, se precisar.");
  if (v.status === "pago") {
    if (vazio(v.dataPagamento)) v.dataPagamento = v.dataCompetencia && v.dataCompetencia <= ctx.hoje ? v.dataCompetencia : ctx.hoje;
    else if (!dataValida(v.dataPagamento)) erro("dataPagamento", "Data inválida: use AAAA-MM-DD.");
    else if (v.dataPagamento > ctx.hoje) erro("dataPagamento", "A data do pagamento não pode ser no futuro.");
    else if (v.dataPagamento < somarDias(ctx.hoje, -LIMITES_FINANCEIRO.passadoDias)) erro("dataPagamento", "A data do pagamento pode ser no máximo 10 anos atrás.");
  } else {
    if (tem("dataPagamento") && !vazio(entrada.dataPagamento)) erro("dataPagamento", "A data do pagamento só vale para status pago/recebido.");
    v.dataPagamento = null;
  }
  if (vazio(v.formaPagamento)) v.formaPagamento = null;
  else if (!naLista(FORMAS_PAGAMENTO, v.formaPagamento)) erro("formaPagamento", "Forma de pagamento inválida.");
  const o = texto("observacao", v.observacao, LIMITES_FINANCEIRO.observacao, ARTIGO.observacao);
  if (o !== undefined) v.observacao = o;
  return fim(v);
}

// ---------- Venda de animal ----------

export const MODOS_PRECO = [
  { valor: "total", rotulo: "Valor total" },
  { valor: "cabeca", rotulo: "Por cabeça" },
  { valor: "kg", rotulo: "Por kg vivo" },
];
export const LIMITES_VENDA = { animais: 200, comprador: 100, documento: 40, responsavel: 60, observacoes: 500, despesasDescricao: 100 };
const ACEITOS_VENDA = new Set(["animais", "data", "comprador", "documento", "responsavel", "observacoes", "modoPreco", "precoCentavos", "pesos", "despesasCentavos", "despesasDescricao", "recebimento", "formaPagamento"]);
const ARTIGO_VENDA = { comprador: "o comprador", documento: "o número do documento", responsavel: "o responsável", observacoes: "as observações", despesasDescricao: "a descrição das despesas" };

// Valor de cada animal (rateio exato): total e por cabeça dividem igual; por kg, cada um vale
// preço × peso (meio centavo para cima) e o total é a soma. decimos = peso em décimos de kg.
export function valoresDaVenda(modo, precoCentavos, decimos) {
  const n = decimos.length;
  if (modo === "kg") {
    const partes = decimos.map((d) => multDiv(precoCentavos, d, 10));
    return { total: partes.reduce((t, x) => t + x, 0), partes };
  }
  const total = modo === "cabeca" ? precoCentavos * n : precoCentavos;
  return { total, partes: ratear(total, n) };
}

// ctx = { hoje, animal(codigo) -> {id, codigo, especie, status, dataEntrada, ultimaPesagem, ultimaMovimentacao, pesagemNoDia(data)}|null }.
// Devolve { ok: true, valores } ou { ok: false, erros, animais? } (animais = erro por código).
export function validarVenda(entrada, ctx) {
  const { erro, texto, fim } = conferencia(entrada, ACEITOS_VENDA);
  const v = { animais: [], data: null, comprador: null, documento: null, responsavel: null, observacoes: null, modoPreco: null, precoCentavos: null, despesasCentavos: 0, despesasDescricao: null, recebimento: null, formaPagamento: null };
  const porAnimal = Object.create(null);

  if (vazio(entrada.data)) erro("data", "Informe a data da venda.");
  else if (!dataValida(entrada.data)) erro("data", "Data inválida: use AAAA-MM-DD.");
  else if (entrada.data > ctx.hoje) erro("data", "A data da venda não pode ser no futuro.");
  else v.data = entrada.data;

  for (const k of ["comprador", "documento", "responsavel", "observacoes", "despesasDescricao"]) {
    const t = texto(k, entrada[k], LIMITES_VENDA[k], ARTIGO_VENDA[k]);
    if (t !== undefined) v[k] = t;
  }
  if (v.comprador === null) erro("comprador", "Informe o comprador.");

  if (!naLista(MODOS_PRECO, entrada.modoPreco)) erro("modoPreco", "Escolha como informar o preço: total, por cabeça ou por kg.");
  else v.modoPreco = entrada.modoPreco;
  if (!Number.isSafeInteger(entrada.precoCentavos) || entrada.precoCentavos <= 0) erro("precoCentavos", "Informe o preço em centavos (número inteiro maior que 0).");
  else v.precoCentavos = entrada.precoCentavos;

  if (vazio(entrada.despesasCentavos)) v.despesasCentavos = 0;
  else if (!Number.isSafeInteger(entrada.despesasCentavos) || entrada.despesasCentavos < 0) erro("despesasCentavos", "Informe as despesas em centavos (número inteiro, 0 ou mais).");
  else v.despesasCentavos = entrada.despesasCentavos;
  if (v.despesasCentavos > 0 && v.despesasDescricao === null) v.despesasDescricao = "Frete, comissão e taxas";
  if (v.despesasCentavos === 0 && v.despesasDescricao !== null) erro("despesasDescricao", "Informe o valor das despesas ou deixe a descrição vazia.");

  if (!["pendente", "recebido"].includes(entrada.recebimento)) erro("recebimento", "Diga se o valor já foi recebido ou está pendente.");
  else v.recebimento = entrada.recebimento;
  if (!vazio(entrada.formaPagamento)) {
    if (!naLista(FORMAS_PAGAMENTO, entrada.formaPagamento)) erro("formaPagamento", "Forma de pagamento inválida.");
    else v.formaPagamento = entrada.formaPagamento;
  }

  // Animais: lista de códigos, sem repetir; pesos = { "BOI-012": 480.5 } (obrigatório no preço por kg).
  const lista = entrada.animais;
  const pesos = entrada.pesos ?? {};
  if (!Array.isArray(lista) || lista.length === 0) erro("animais", "Escolha pelo menos um animal.");
  else if (lista.length > LIMITES_VENDA.animais) erro("animais", `No máximo ${LIMITES_VENDA.animais} animais por venda.`);
  else if (pesos === null || typeof pesos !== "object" || Array.isArray(pesos)) erro("pesos", "Pesos inválidos.");
  else {
    const vistos = new Set();
    for (const bruto of lista) {
      if (typeof bruto !== "string" || !RE_CODIGO.test(bruto)) {
        erro("animais", "Código de animal inválido na lista.");
        break;
      }
      if (vistos.has(bruto)) {
        erro("animais", `O ${bruto} aparece duas vezes.`);
        break;
      }
      vistos.add(bruto);
      const a = ctx.animal(bruto);
      if (!a) {
        porAnimal[bruto] = "Animal não encontrado.";
        continue;
      }
      if (a.status !== "ativo") {
        porAnimal[bruto] = `Já está fora do rebanho ativo (${a.status}).`;
        continue;
      }
      if (v.data && v.data < a.dataEntrada) porAnimal[bruto] = `Entrou em ${dataBR(a.dataEntrada)}: a venda precisa ser nessa data ou depois.`;
      else if (v.data && a.ultimaMovimentacao && v.data < a.ultimaMovimentacao) porAnimal[bruto] = `Foi transferido em ${dataBR(a.ultimaMovimentacao)}: a venda precisa ser nessa data ou depois.`;
      else if (v.data && a.ultimaPesagem && v.data < a.ultimaPesagem) porAnimal[bruto] = `Tem pesagem em ${dataBR(a.ultimaPesagem)}: a venda precisa ser nessa data ou depois.`;
      let pesoKg = null;
      const p = Object.hasOwn(pesos, bruto) ? pesos[bruto] : null;
      if (!vazio(p)) {
        const r = lerPeso(p, a.especie, "O peso de saída");
        if (r.erro) porAnimal[bruto] = r.erro;
        else pesoKg = r.kg;
      } else if (v.modoPreco === "kg") porAnimal[bruto] = "Informe o peso de saída: o preço é por kg.";
      v.animais.push({ id: a.id, codigo: a.codigo, especie: a.especie, pesoKg, pesagemNoDia: v.data ? a.pesagemNoDia(v.data) : false });
    }
    for (const k of Object.keys(pesos)) if (!vistos.has(k)) erro("pesos", `Peso de ${String(k).slice(0, 12)} sem o animal na lista.`);
  }

  if (Object.keys(porAnimal).length) {
    const chaves = Object.keys(porAnimal);
    erro("animais", chaves.slice(0, 3).map((k) => `${k}: ${porAnimal[k]}`).join(" ") + (chaves.length > 3 ? ` (e mais ${chaves.length - 3})` : ""));
  }
  const r = fim(v);
  if (!r.ok) return Object.keys(porAnimal).length ? { ...r, animais: { ...porAnimal } } : r;

  const decimos = v.animais.map((a) => Math.round((a.pesoKg ?? 0) * 10));
  const { total, partes } = valoresDaVenda(v.modoPreco, v.precoCentavos, decimos);
  if (total <= 0) return { ok: false, erros: { precoCentavos: "O valor total da venda precisa ser maior que R$ 0,00." } };
  if (total > VALOR_MAX_CENTAVOS || v.despesasCentavos > VALOR_MAX_CENTAVOS) return { ok: false, erros: { precoCentavos: "Valor acima do limite aceito (R$ 1 bilhão no total)." } };
  if (v.despesasCentavos > total) return { ok: false, erros: { despesasCentavos: "As despesas da venda não podem passar do valor da venda." } };
  if (v.modoPreco === "total" && total < v.animais.length) return { ok: false, erros: { precoCentavos: "O valor total precisa ter pelo menos 1 centavo por animal." } };
  const despesas = ratear(v.despesasCentavos, v.animais.length);
  v.animais = v.animais.map((a, i) => ({ ...a, valorCentavos: partes[i], despesasCentavos: despesas[i] }));
  v.valorTotalCentavos = total;
  v.precoUnitarioCentavos = v.modoPreco === "total" ? null : v.precoCentavos;
  return { ok: true, valores: v };
}

export function descricaoVenda(v) {
  const n = v.animais.length;
  const quem = n === 1 ? `do ${v.animais[0].codigo}` : `de ${n} animais (${v.animais[0].codigo} a ${v.animais.at(-1).codigo})`;
  const kg = v.animais.reduce((t, a) => t + Math.round((a.pesoKg ?? 0) * 10), 0) / 10;
  const preco =
    v.modoPreco === "kg"
      ? ` (${kg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg vivo a ${reaisBR(v.precoCentavos)}/kg)`
      : v.modoPreco === "cabeca"
        ? ` (${reaisBR(v.precoCentavos)} por cabeça)`
        : "";
  return `Venda ${quem}${preco}`.slice(0, 200);
}

// ---------- Fornecedor ----------

export const CATEGORIAS_FORNECEDOR = [
  { valor: "animais", rotulo: "Animais" },
  { valor: "racao_insumos", rotulo: "Ração e insumos" },
  { valor: "medicamentos", rotulo: "Medicamentos e vacinas" },
  { valor: "servicos", rotulo: "Serviços (veterinário, frete...)" },
  { valor: "combustivel", rotulo: "Combustível" },
  { valor: "manutencao", rotulo: "Manutenção" },
  { valor: "outros", rotulo: "Outros" },
];
export const LIMITES_FORNECEDOR = { nome: 100, documento: 20, contato: 60, telefone: 20, email: 100, observacoes: 500 };
export const ROTULOS_FORNECEDOR = {
  nome: "Nome/empresa",
  documento: "CPF/CNPJ",
  contato: "Contato",
  telefone: "Telefone",
  email: "E-mail",
  categoria: "Categoria",
  observacoes: "Observações",
  status: "Status",
};
const CAMPOS_FORNECEDOR = Object.keys(ROTULOS_FORNECEDOR);
const ARTIGO_FORNECEDOR = { nome: "o nome", documento: "o CPF/CNPJ", contato: "o contato", telefone: "o telefone", email: "o e-mail", observacoes: "as observações" };

// ctx = { modo, atual | null, nomeEmUso(nome, excetoId) -> nome|null }.
export function validarFornecedor(entrada, ctx) {
  const { erro, tem, texto, fim } = conferencia(entrada, new Set(CAMPOS_FORNECEDOR));
  const criar = ctx.modo === "criar";
  const v = criar
    ? { nome: null, documento: null, contato: null, telefone: null, email: null, categoria: null, observacoes: null, status: "ativo" }
    : { ...ctx.atual };
  for (const k of CAMPOS_FORNECEDOR) if (tem(k)) v[k] = entrada[k];
  for (const k of ["nome", "documento", "contato", "telefone", "email", "observacoes"]) {
    const t = texto(k, v[k], LIMITES_FORNECEDOR[k], ARTIGO_FORNECEDOR[k]);
    if (t !== undefined) v[k] = t;
  }
  if (v.nome === null) erro("nome", "Informe o nome do fornecedor.");
  else if (typeof v.nome === "string") {
    const outro = ctx.nomeEmUso(v.nome, ctx.atual?.id ?? null);
    if (outro) erro("nome", `Já existe um fornecedor chamado ${outro}.`);
  }
  if (typeof v.documento === "string" && !/^[\d./-]{11,20}$/.test(v.documento)) erro("documento", "CPF/CNPJ só com números, ponto, barra e traço (11 a 20 caracteres).");
  if (typeof v.telefone === "string" && !/^[\d ()+-]{8,20}$/.test(v.telefone)) erro("telefone", "Telefone só com números, espaço, parênteses, + e traço.");
  if (typeof v.email === "string" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) erro("email", "E-mail inválido, por exemplo vendas@fornecedor.com.br.");
  if (!naLista(ctx.categorias ?? CATEGORIAS_FORNECEDOR, v.categoria)) erro("categoria", "Escolha a categoria do fornecedor.");
  if (criar && v.status !== "ativo") erro("status", "O fornecedor nasce ativo.");
  else if (!["ativo", "inativo"].includes(v.status)) erro("status", "Status inválido: use ativo ou inativo.");
  return fim(v);
}

export const idValido = (x) => (typeof x === "string" && RE_ID.test(x) ? Number(x) : null);
