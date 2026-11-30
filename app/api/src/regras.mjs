// Regras puras (sem banco): datas, GMD, filtros do dashboard e da lista, e validação do cadastro de animal.

const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

// "AAAA-MM-DD" válido de verdade (recusa 2026-02-30).
export function dataValida(iso) {
  if (typeof iso !== "string") return false;
  const m = RE_DATA.exec(iso);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === iso;
}

function emDias(iso) {
  return Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
}

export function somarDias(iso, n) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

export function diasEntre(de, ate) {
  return emDias(ate) - emDias(de);
}

// Data de hoje no fuso do computador (é a data que a pessoa vê no relógio).
export function hojeLocal(agora = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())}`;
}

const pesoValido = (p) => typeof p === "number" && Number.isFinite(p) && p > 0;

// Spec 7.2: (peso atual − peso anterior) ÷ dias. Null se faltar dado ou intervalo <= 0.
export function gmd(pesoAnterior, dataAnterior, pesoAtual, dataAtual) {
  if (!pesoValido(pesoAnterior) || !pesoValido(pesoAtual)) return null;
  if (!dataValida(dataAnterior) || !dataValida(dataAtual)) return null;
  const dias = diasEntre(dataAnterior, dataAtual);
  if (dias <= 0) return null;
  return Math.round(((pesoAtual - pesoAnterior) / dias) * 1000) / 1000;
}

// Últimos N dias contando hoje: 30 dias terminando em 02/12 começam em 03/11.
export function intervaloPeriodo(hoje, dias) {
  return { inicio: somarDias(hoje, -(dias - 1)), fim: hoje };
}

// Janela do gráfico de peso: o mês de hoje e os (meses - 1) anteriores, por mês de calendário.
// Ex.: hoje 2026-12-02, 6 meses -> 2026-07 a 2026-12 (de 2026-07-01 até hoje).
export function janelaDeMeses(hoje, meses) {
  const [a, m] = hoje.split("-").map(Number);
  const t = a * 12 + (m - 1) - (meses - 1);
  const inicio = `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
  return { meses, inicio, fim: hoje.slice(0, 7), primeiroDia: `${inicio}-01`, ultimoDia: hoje };
}

export const PERIODOS = [
  { valor: 30, rotulo: "Últimos 30 dias" },
  { valor: 90, rotulo: "Últimos 90 dias" },
  { valor: 365, rotulo: "Últimos 12 meses" },
];
export const PERIODO_PADRAO = 30;

export const ESPECIES = [
  { valor: "bovino", rotulo: "Bovinos" },
  { valor: "ovino", rotulo: "Ovinos" },
  { valor: "equino", rotulo: "Equinos" },
];

const vazio = (v) => v === undefined || v === "";

// Confere cada filtro contra a lista do que é permitido. Nada do usuário chega ao SQL
// sem passar por aqui. `lotesPermitidos` = ids dos lotes que existem no banco.
export function validarFiltros(query, lotesPermitidos) {
  const { periodo, especie, lote } = query ?? {};
  const filtros = { periodo: PERIODO_PADRAO, especie: null, lote: null };

  if (!vazio(periodo)) {
    const achado = typeof periodo === "string" ? PERIODOS.find((p) => String(p.valor) === periodo) : undefined;
    if (!achado) return { ok: false, erro: "Período inválido: use 30, 90 ou 365 (dias)." };
    filtros.periodo = achado.valor;
  }

  if (!vazio(especie)) {
    const achada = typeof especie === "string" ? ESPECIES.find((e) => e.valor === especie) : undefined;
    if (!achada) return { ok: false, erro: "Espécie inválida: use bovino, ovino ou equino." };
    filtros.especie = achada.valor;
  }

  if (!vazio(lote)) {
    const id = typeof lote === "string" && /^[1-9]\d{0,8}$/.test(lote) ? Number(lote) : NaN;
    if (!lotesPermitidos.includes(id)) {
      return { ok: false, erro: "Lote inválido: informe o número de um lote existente." };
    }
    filtros.lote = id;
  }

  return { ok: true, filtros };
}

// ---------- Animais (Parte 3): listas fixas, limites e validação do cadastro ----------

export const SEXOS = [
  { valor: "M", rotulo: "Macho" },
  { valor: "F", rotulo: "Fêmea" },
];

// Categoria/fase por espécie (spec 5.1); cada uma vale para um sexo.
const cat = (valor, rotulo, sexo) => ({ valor, rotulo, sexo });
export const CATEGORIAS = {
  bovino: [
    cat("bezerro", "Bezerro", "M"), cat("bezerra", "Bezerra", "F"), cat("garrote", "Garrote", "M"),
    cat("novilha", "Novilha", "F"), cat("boi", "Boi", "M"), cat("vaca", "Vaca", "F"), cat("touro", "Touro", "M"),
  ],
  ovino: [
    cat("cordeiro", "Cordeiro", "M"), cat("cordeira", "Cordeira", "F"), cat("borrego", "Borrego", "M"),
    cat("borrega", "Borrega", "F"), cat("ovelha", "Ovelha", "F"), cat("carneiro", "Carneiro", "M"),
  ],
  equino: [
    cat("potro", "Potro", "M"), cat("potra", "Potra", "F"), cat("egua", "Égua", "F"),
    cat("cavalo", "Cavalo", "M"), cat("garanhao", "Garanhão", "M"),
  ],
};

// Todas as origens que existem no banco; o cadastro direto aceita só ORIGENS_CADASTRO (D1).
export const ORIGENS = {
  inicial: "Já estava na fazenda",
  compra: "Compra",
  nascimento: "Nascimento",
  transferencia: "Transferência",
  outro: "Outro",
};
export const ORIGENS_CADASTRO = ["nascimento", "transferencia", "outro"];

// editavel = pode ser escolhido na edição ("vendido" só pela Venda, Parte 7).
export const STATUS_ANIMAL = [
  { valor: "ativo", rotulo: "Ativo", editavel: true },
  { valor: "vendido", rotulo: "Vendido", editavel: false },
  { valor: "morto", rotulo: "Morto", editavel: true },
  { valor: "baixado", rotulo: "Baixado (perdido/inativo)", editavel: true },
];

export const LIMITES = { brinco: 30, nome: 60, raca: 40, observacoes: 500, motivoSaida: 200, pesoMaxKg: 1500, busca: 60 };

// Campos do corpo JSON, na ordem em que aparecem na auditoria.
export const ROTULOS_CAMPOS = {
  brinco: "Brinco/RFID",
  nome: "Nome",
  especie: "Espécie",
  raca: "Raça",
  sexo: "Sexo",
  categoria: "Categoria",
  nascimento: "Nascimento",
  nascimentoEstimado: "Nascimento estimado",
  origem: "Origem",
  dataEntrada: "Data de entrada",
  pesoEntradaKg: "Peso de entrada",
  loteId: "Lote",
  localId: "Local",
  paiCodigo: "Pai",
  maeCodigo: "Mãe",
  observacoes: "Observações",
  status: "Status",
  dataSaida: "Data de saída",
  motivoSaida: "Motivo da saída",
};
// Na edição estes não mudam (lote/local mudam pela transferência, com histórico).
export const CAMPOS_IMUTAVEIS = ["codigo", "especie", "origem", "dataEntrada", "loteId", "localId"];
export const CAMPOS_EDITAVEIS = ["brinco", "nome", "raca", "sexo", "categoria", "nascimento", "nascimentoEstimado", "paiCodigo", "maeCodigo", "observacoes", "status", "dataSaida", "motivoSaida"];
const ACEITOS = new Set([...CAMPOS_IMUTAVEIS, ...CAMPOS_EDITAVEIS, "pesoEntradaKg"]);
const SO_EDICAO = ["status", "dataSaida", "motivoSaida"];

const PLURAL_ESPECIE = { bovino: "bovinos", ovino: "ovinos", equino: "equinos" };
const MSG_IMUTAVEL = {
  codigo: "O código não pode ser alterado.",
  especie: "A espécie não pode ser alterada.",
  origem: "A origem não pode ser alterada.",
  dataEntrada: "A data de entrada não pode ser alterada.",
};
const CONTROLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
// Só observações (e a observação das movimentações/pesagens) aceitam quebra de linha; nos outros textos \r e \n são recusados.
const QUEBRA = /[\r\n]/;
const MSG_QUEBRA = "Use uma linha só, sem quebra de linha.";
const ACEITA_QUEBRA = new Set(["observacoes", "observacao"]);
const semValor = (x) => x === null || x === undefined || x === "";
const nomeSexo = (s) => (s === "M" ? "macho" : "fêmea");

export const dataBR = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

// entrada = corpo JSON (objeto). ctx = { modo: "criar"|"editar", hoje, atual (forma do corpo + id),
// lotes [{id,nome,especie}], locais [{id,nome,tipo}], brincoEmUso(brinco, excetoId) -> codigo|true|null,
// buscarAnimal(codigo) -> {id,codigo,especie,sexo,nascimento}|null, filhos [{codigo,nascimento,papel}],
// ultimaPesagem "AAAA-MM-DD"|null }.
// Devolve { ok: true, valores, pai, mae } ou { ok: false, erros: { campo: mensagem } }.
export function validarAnimal(entrada, ctx) {
  // Sem protótipo: uma chave "__proto__" vinda do JSON vira só mais um campo recusado.
  const erros = Object.create(null);
  const criar = ctx.modo === "criar";
  const atual = ctx.atual;
  const tem = (k) => Object.hasOwn(entrada, k) && entrada[k] !== undefined;
  const erro = (k, msg) => {
    if (!(k in erros)) erros[k] = msg;
  };

  for (const k of Object.keys(entrada)) {
    if (!ACEITOS.has(k)) erro(k.slice(0, 40), "Campo não reconhecido.");
  }

  // Ponto de partida: no cadastro, nada; na edição, o animal como está no banco.
  const v = criar
    ? { status: "ativo", dataSaida: null, motivoSaida: null }
    : Object.fromEntries([...CAMPOS_IMUTAVEIS, ...CAMPOS_EDITAVEIS].map((k) => [k, atual[k] ?? null]));

  if (criar) {
    if (tem("codigo")) erro("codigo", "O código é gerado automaticamente pela espécie; não envie este campo.");
    if (tem("status") && entrada.status !== "ativo") erro("status", "No cadastro o animal entra como ativo; morte ou baixa se registra na edição.");
    for (const k of ["dataSaida", "motivoSaida"]) {
      if (tem(k) && !semValor(entrada[k])) erro(k, "Só na edição, ao marcar o animal como morto ou baixado.");
    }
    for (const k of ACEITOS) if (k !== "codigo" && !SO_EDICAO.includes(k) && tem(k)) v[k] = entrada[k];
  } else {
    for (const k of CAMPOS_IMUTAVEIS) {
      if (!tem(k)) continue;
      const igual = entrada[k] === v[k] || (k === "codigo" && typeof entrada[k] === "string" && entrada[k].toUpperCase() === v[k]);
      if (igual) continue;
      if (k === "loteId" || k === "localId") erro(k, "Lote e local não mudam na edição: use Transferir na ficha, que guarda o histórico.");
      else erro(k, MSG_IMUTAVEL[k]);
    }
    if (tem("pesoEntradaKg") && entrada.pesoEntradaKg !== null) {
      erro("pesoEntradaKg", "O peso de entrada só é informado no cadastro; para pesar de novo, use Registrar pesagem.");
    }
    for (const k of CAMPOS_EDITAVEIS) if (tem(k)) v[k] = entrada[k];
  }

  // ---- Textos: aparados, vazio vira null, tamanho máximo ----
  const texto = (k, max, artigo) => {
    const x = v[k];
    if (x === null || x === undefined) return (v[k] = null);
    if (typeof x !== "string") return erro(k, `Informe ${artigo} como texto.`);
    const t = x.trim();
    if (t === "") return (v[k] = null);
    if (CONTROLE.test(t)) return erro(k, "Tem caracteres inválidos.");
    if (!ACEITA_QUEBRA.has(k) && QUEBRA.test(t)) return erro(k, MSG_QUEBRA);
    if (t.length > max) return erro(k, `Pode ter no máximo ${max} caracteres (tem ${t.length}).`);
    v[k] = t;
  };
  texto("nome", LIMITES.nome, "o nome");
  texto("raca", LIMITES.raca, "a raça");
  texto("observacoes", LIMITES.observacoes, "as observações");
  texto("brinco", LIMITES.brinco, "o brinco");
  if (typeof v.brinco === "string" && !("brinco" in erros)) {
    v.brinco = v.brinco.toUpperCase();
    if (!/^[A-Z0-9-]+$/.test(v.brinco)) erro("brinco", "Use só letras, números e hífen no brinco.");
    else {
      const dono = ctx.brincoEmUso(v.brinco, atual?.id ?? null);
      if (dono) erro("brinco", `O brinco ${v.brinco} já está em uso${typeof dono === "string" ? ` (${dono})` : ""}.`);
    }
  }

  // ---- Espécie, sexo e categoria ----
  const especieOk = typeof v.especie === "string" && Object.hasOwn(CATEGORIAS, v.especie);
  if (!especieOk) erro("especie", "Escolha a espécie: bovino, ovino ou equino.");
  const sexoOk = v.sexo === "M" || v.sexo === "F";
  if (!sexoOk) erro("sexo", "Escolha o sexo: M (macho) ou F (fêmea).");
  if (semValor(v.categoria)) erro("categoria", "Escolha a categoria.");
  else if (especieOk) {
    const lista = (ctx.categoriasPorEspecie ?? CATEGORIAS)[v.especie];
    const c = typeof v.categoria === "string" ? lista.find((x) => x.valor === v.categoria) : undefined;
    if (!c) erro("categoria", `Categoria inválida para ${v.especie}: use ${lista.map((x) => x.valor).join(", ")}.`);
    else if (sexoOk && c.sexo && c.sexo !== v.sexo) erro("categoria", `${c.rotulo} é categoria de ${nomeSexo(c.sexo)}; o animal é ${nomeSexo(v.sexo)}.`);
  }

  // ---- Datas: nascimento <= entrada <= hoje ----
  if (semValor(v.dataEntrada)) erro("dataEntrada", "Informe a data de entrada na fazenda.");
  else if (!dataValida(v.dataEntrada)) erro("dataEntrada", "Data de entrada inválida: use AAAA-MM-DD.");
  else if (v.dataEntrada > ctx.hoje) erro("dataEntrada", "A data de entrada não pode ser no futuro.");
  const entradaOk = dataValida(v.dataEntrada);

  if (v.nascimentoEstimado === null || v.nascimentoEstimado === undefined) v.nascimentoEstimado = false;
  else if (typeof v.nascimentoEstimado !== "boolean") erro("nascimentoEstimado", "Use verdadeiro ou falso.");
  if (semValor(v.nascimento)) {
    v.nascimento = null;
    if (v.nascimentoEstimado === true) erro("nascimento", 'Informe a data estimada de nascimento (ou desmarque "data estimada").');
  } else if (!dataValida(v.nascimento)) erro("nascimento", "Data de nascimento inválida: use AAAA-MM-DD.");
  else if (entradaOk && v.nascimento > v.dataEntrada) erro("nascimento", "A data de nascimento não pode ser depois da data de entrada.");
  else if (v.nascimento > ctx.hoje) erro("nascimento", "A data de nascimento não pode ser no futuro.");
  const nascOk = v.nascimento !== null && !("nascimento" in erros);

  // ---- Origem (D1: compra só pela Entrada de animal) ----
  if (criar) {
    if (semValor(v.origem)) erro("origem", "Escolha a origem: nascimento, transferência ou outro.");
    else if (v.origem === "compra") {
      erro("origem", "Compra não é cadastrada aqui: use a Nova entrada, que também lança a despesa no financeiro.");
    } else if (!ORIGENS_CADASTRO.includes(v.origem)) erro("origem", "Origem inválida: use nascimento, transferência ou outro.");
  }
  if (v.origem === "nascimento" && entradaOk && v.nascimento !== v.dataEntrada && !("nascimento" in erros)) {
    erro("nascimento", "Animal nascido na fazenda: a data de nascimento é a mesma data da entrada.");
  }

  // ---- Peso de entrada (só no cadastro; vira uma pesagem do tipo "entrada") ----
  if (criar) {
    const p = v.pesoEntradaKg;
    if (p === null || p === undefined) v.pesoEntradaKg = null;
    else if (typeof p !== "number" || !Number.isFinite(p)) erro("pesoEntradaKg", "Informe o peso em número (kg), por exemplo 18.4.");
    else {
      const kg = Math.round(p * 10) / 10;
      if (kg <= 0) erro("pesoEntradaKg", "O peso de entrada precisa ser maior que 0 kg.");
      else if (kg > LIMITES.pesoMaxKg) erro("pesoEntradaKg", "O peso de entrada pode ser no máximo 1.500 kg.");
      else v.pesoEntradaKg = kg;
    }
  }

  // ---- Lote e local (só no cadastro; na edição ficam os do banco) ----
  if (criar) {
    if (v.loteId === null || v.loteId === undefined) v.loteId = null;
    else if (!Number.isInteger(v.loteId)) erro("loteId", "Escolha um lote da lista (ou sem lote).");
    else {
      const lote = ctx.lotes.find((l) => l.id === v.loteId);
      if (!lote) erro("loteId", "Esse lote não existe.");
      else if (lote.status === "encerrado") erro("loteId", `O lote ${lote.nome} está encerrado e não recebe animais.`);
      else if (especieOk && lote.especie !== v.especie) {
        erro("loteId", `O lote ${lote.nome} é de ${PLURAL_ESPECIE[lote.especie]}; escolha um lote de ${PLURAL_ESPECIE[v.especie]} ou deixe sem lote.`);
      }
    }
    if (v.localId === null || v.localId === undefined) erro("localId", "Escolha o local onde o animal fica.");
    else if (!Number.isInteger(v.localId)) erro("localId", "Escolha um local da lista.");
    else {
      const local = ctx.locais.find((l) => l.id === v.localId);
      if (!local) erro("localId", "Esse local não existe.");
      else if (local.tipo === "deposito") erro("localId", "O galpão/depósito não é local de animal: escolha pasto, piquete, curral ou confinamento.");
      else if (local.status === "inativo") erro("localId", `O local ${local.nome} está inativo.`);
    }
  }

  // ---- Pai e mãe: existem, mesma espécie, sexo certo, nasceram antes ----
  const parentes = { pai: null, mae: null };
  for (const [k, papel, sexo] of [["paiCodigo", "pai", "M"], ["maeCodigo", "mae", "F"]]) {
    const O = papel === "pai" ? "O pai" : "A mãe";
    if (semValor(v[k])) {
      v[k] = null;
      continue;
    }
    if (typeof v[k] !== "string" || v[k].length > 20) {
      erro(k, `Escolha ${papel === "pai" ? "o pai" : "a mãe"} na lista de animais.`);
      continue;
    }
    const c = (v[k] = v[k].trim().toUpperCase());
    if (!criar && c === atual.codigo) {
      erro(k, "Escolha outro animal: não pode ser o próprio animal.");
      continue;
    }
    const p = ctx.buscarAnimal(c);
    if (!p) erro(k, `${papel === "pai" ? "Pai não encontrado" : "Mãe não encontrada"} (${c}): escolha um animal cadastrado.`);
    else if (especieOk && p.especie !== v.especie) erro(k, `${O} precisa ser ${v.especie}; ${p.codigo} é ${p.especie}.`);
    else if (p.sexo !== sexo) erro(k, `${O} precisa ser ${nomeSexo(sexo)}; ${p.codigo} é ${nomeSexo(p.sexo)}.`);
    else if (!p.nascimento) erro(k, `${p.codigo} não tem data de nascimento cadastrada; sem ela não dá para conferir a genealogia.`);
    else if (v.nascimento === null) erro("nascimento", "Informe a data de nascimento para conferir a genealogia (pai e mãe nascem antes).");
    else if (nascOk && p.nascimento >= v.nascimento) {
      erro(k, `${p.codigo} nasceu em ${dataBR(p.nascimento)}; ${O.toLowerCase()} precisa ter nascido antes do animal.`);
    } else parentes[papel] = p;
  }

  // ---- Edição: coerência com os filhos já cadastrados ----
  if (!criar) {
    const filhos = ctx.filhos ?? [];
    for (const f of filhos) {
      if (nascOk && f.nascimento && f.nascimento <= v.nascimento) {
        erro("nascimento", `O nascimento precisa ser antes do de ${f.codigo} (filho, nascido em ${dataBR(f.nascimento)}).`);
      }
    }
    const comoMae = filhos.filter((f) => f.papel === "mae").map((f) => f.codigo);
    const comoPai = filhos.filter((f) => f.papel === "pai").map((f) => f.codigo);
    if (sexoOk && v.sexo === "M" && comoMae.length) erro("sexo", `É mãe de ${comoMae.join(", ")}; não pode mudar para macho.`);
    if (sexoOk && v.sexo === "F" && comoPai.length) erro("sexo", `É pai de ${comoPai.join(", ")}; não pode mudar para fêmea.`);
    validarStatus(v, atual, ctx, entrada, tem, erro, texto);
  }

  if (Object.keys(erros).length) return { ok: false, erros: Object.fromEntries(Object.entries(erros)) };
  return { ok: true, valores: v, pai: parentes.pai, mae: parentes.mae };
}

// Status na edição: ativo, morto ou baixado. Vendido só pela Venda (Parte 7); morto é final.
function validarStatus(v, atual, ctx, entrada, tem, erro, texto) {
  const anterior = atual.status;
  const novo = v.status;
  if (!STATUS_ANIMAL.some((s) => s.valor === novo)) return erro("status", "Status inválido: use ativo, morto ou baixado.");

  if (anterior === "vendido") {
    if (novo !== "vendido") erro("status", "Animal vendido não muda de status: a venda já foi lançada no financeiro.");
    if (tem("dataSaida") && entrada.dataSaida !== atual.dataSaida) erro("dataSaida", "A data de saída é a da venda e não muda aqui.");
    if (tem("motivoSaida") && !semValor(entrada.motivoSaida) && entrada.motivoSaida !== atual.motivoSaida) erro("motivoSaida", "Venda não tem motivo de baixa.");
    v.dataSaida = atual.dataSaida;
    v.motivoSaida = atual.motivoSaida;
    return;
  }
  if (novo === "vendido") return erro("status", "Venda só pela tela de Venda (Parte 7), que lança a receita no financeiro.");
  if (anterior === "morto" && novo !== "morto") return erro("status", "Animal morto não volta a ativo nem muda de status.");

  if (novo === "ativo") {
    // Baixado (perdido) que voltou: a saída é limpa.
    for (const k of ["dataSaida", "motivoSaida"]) {
      if (tem(k) && !semValor(entrada[k])) erro(k, "Data e motivo de saída só com status morto ou baixado.");
      v[k] = null;
    }
    return;
  }

  const oque = novo === "morto" ? "da morte" : "da baixa";
  if (semValor(v.dataSaida)) erro("dataSaida", `Informe a data ${oque}.`);
  else if (!dataValida(v.dataSaida)) erro("dataSaida", "Data inválida: use AAAA-MM-DD.");
  else if (v.dataSaida > ctx.hoje) erro("dataSaida", "A data de saída não pode ser no futuro.");
  else if (v.dataSaida < atual.dataEntrada) erro("dataSaida", `A data de saída não pode ser antes da entrada (${dataBR(atual.dataEntrada)}).`);
  else if (ctx.ultimaPesagem && v.dataSaida < ctx.ultimaPesagem) {
    erro("dataSaida", `A data de saída não pode ser antes da última pesagem (${dataBR(ctx.ultimaPesagem)}).`);
  }
  texto("motivoSaida", LIMITES.motivoSaida, "o motivo");
  if (v.motivoSaida === null) erro("motivoSaida", `Informe o motivo ${oque}.`);
}

// ---------- Filtros da lista de animais ----------
const STATUS_FILTRO = ["ativo", "vendido", "morto", "baixado", "todos"];
const TODAS_CATEGORIAS = [...new Set(Object.values(CATEGORIAS).flat().map((c) => c.valor))];
export const ORDENS_ANIMAIS = ["codigo", "entrada", "peso"];

// ctx = { lotes: [ids], locais: [ids] }. Devolve { ok, filtros } ou { ok: false, campos }.
// Parâmetros desconhecidos são ignorados (a tela pode guardar outros na URL).
export function validarFiltrosAnimais(query, ctx) {
  const campos = {};
  const f = { q: null, especie: null, sexo: null, categoria: null, lote: null, semLote: false, local: null, status: "ativo", ordem: "codigo", dir: "asc" };
  const valor = (k) => {
    const x = query?.[k];
    if (x === undefined || x === "") return undefined;
    if (typeof x !== "string") {
      campos[k] = "Informe um valor só.";
      return undefined;
    }
    return x;
  };
  const daLista = (k, lista, msg) => {
    const x = valor(k);
    if (x === undefined) return;
    if (lista.includes(x)) f[k] = x;
    else campos[k] = msg;
  };
  const id = (k, lista, msg) => {
    const x = valor(k);
    if (x === undefined) return;
    const n = /^[1-9]\d{0,8}$/.test(x) ? Number(x) : NaN;
    if (lista.includes(n)) f[k] = n;
    else campos[k] = msg;
  };

  const q = valor("q");
  if (q !== undefined) {
    const t = q.trim();
    if (t.length > LIMITES.busca) campos.q = `A busca pode ter no máximo ${LIMITES.busca} caracteres.`;
    else if (t !== "") f.q = t;
  }
  daLista("especie", Object.keys(CATEGORIAS), "Espécie inválida: use bovino, ovino ou equino.");
  daLista("sexo", ["M", "F"], "Sexo inválido: use M ou F.");
  daLista("status", STATUS_FILTRO, "Status inválido: use ativo, vendido, morto, baixado ou todos.");
  daLista("categoria", [...TODAS_CATEGORIAS, ...(ctx.categoriasExtras ?? [])], "Categoria inválida.");
  daLista("ordem", ORDENS_ANIMAIS, "Ordenação inválida: use codigo, entrada ou peso.");
  daLista("dir", ["asc", "desc"], "Direção inválida: use asc ou desc.");
  if (query?.lote === "sem") f.semLote = true;
  else id("lote", ctx.lotes, "Lote inválido: informe o número de um lote existente (ou sem).");
  id("local", ctx.locais, "Local inválido: informe o número de um local existente.");
  if (f.status === "todos") f.status = null;
  return Object.keys(campos).length ? { ok: false, campos } : { ok: true, filtros: f };
}

// ---------- Lotes, locais e transferência (Parte 4) ----------

export const OBJETIVOS_LOTE = [
  { valor: "cria", rotulo: "Cria" },
  { valor: "recria", rotulo: "Recria" },
  { valor: "engorda", rotulo: "Engorda" },
  { valor: "confinamento", rotulo: "Confinamento" },
  { valor: "reproducao", rotulo: "Reprodução" },
  { valor: "outro", rotulo: "Outro" },
];
export const STATUS_LOTE = [
  { valor: "ativo", rotulo: "Ativo" },
  { valor: "encerrado", rotulo: "Encerrado" },
];
// "deposito" é o Galpão/depósito da spec 6.2: guarda insumo e não recebe animal.
export const TIPOS_LOCAL = [
  { valor: "pasto", rotulo: "Pasto", recebeAnimal: true },
  { valor: "piquete", rotulo: "Piquete", recebeAnimal: true },
  { valor: "curral", rotulo: "Curral", recebeAnimal: true },
  { valor: "confinamento", rotulo: "Confinamento", recebeAnimal: true },
  { valor: "baia", rotulo: "Baia", recebeAnimal: true },
  { valor: "deposito", rotulo: "Galpão/depósito", recebeAnimal: false },
];
export const STATUS_LOCAL = [
  { valor: "ativo", rotulo: "Ativo" },
  { valor: "inativo", rotulo: "Inativo" },
];
export const LIMITES_LOTE = { nome: 60, responsavel: 60, observacoes: 500 };
export const LIMITES_LOCAL = { nome: 60, observacoes: 500, capacidadeMax: 100_000, areaMaxHa: 100_000 };
export const LIMITES_TRANSFERENCIA = { animais: 200, motivo: 200 };

// Campos do corpo JSON, na ordem em que aparecem na auditoria.
export const ROTULOS_LOTE = {
  nome: "Nome",
  especie: "Espécie",
  objetivo: "Objetivo",
  dataFormacao: "Data de formação",
  localId: "Local",
  responsavel: "Responsável",
  observacoes: "Observações",
  status: "Status",
};
export const ROTULOS_LOCAL = {
  nome: "Nome",
  tipo: "Tipo",
  capacidade: "Capacidade",
  areaHa: "Área (ha)",
  status: "Status",
  observacoes: "Observações",
};

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Erros por campo e leitura de texto, do mesmo jeito do cadastro de animal.
export function conferencia(entrada, aceitos) {
  const erros = Object.create(null);
  const erro = (k, msg) => {
    if (!(k in erros)) erros[k] = msg;
  };
  const tem = (k) => Object.hasOwn(entrada, k) && entrada[k] !== undefined;
  for (const k of Object.keys(entrada)) if (!aceitos.has(k)) erro(k.slice(0, 40), "Campo não reconhecido.");
  // Texto aparado (vazio vira null); undefined quando deu erro.
  const texto = (k, x, max, artigo) => {
    if (x === null || x === undefined) return null;
    if (typeof x !== "string") return erro(k, `Informe ${artigo} como texto.`);
    const t = x.trim();
    if (t === "") return null;
    if (CONTROLE.test(t)) return erro(k, "Tem caracteres inválidos.");
    if (!ACEITA_QUEBRA.has(k) && QUEBRA.test(t)) return erro(k, MSG_QUEBRA);
    if (t.length > max) return erro(k, `Pode ter no máximo ${max} caracteres (tem ${t.length}).`);
    return t;
  };
  const fim = (valores) => (Object.keys(erros).length ? { ok: false, erros: { ...erros } } : { ok: true, valores });
  return { erro, tem, texto, fim };
}

const CAMPOS_LOTE = Object.keys(ROTULOS_LOTE);
const ACEITOS_LOTE = new Set([...CAMPOS_LOTE, "dataMudancaLocal"]);

// ctx = { modo: "criar"|"editar", hoje, atual (forma do corpo + id) | null,
//   locais [{id,nome,tipo,status}], nomeEmUso(nome, excetoId) -> nome|null,
//   animaisAtivos (edição), ultimaMovimentacao {data, codigo}|null (a data mais recente de
//   entrada ou movimentação entre os animais ativos do lote) }.
// Devolve { ok: true, valores } (valores.mudaLocal diz se o local mudou) ou { ok: false, erros }.
export function validarLote(entrada, ctx) {
  const { erro, tem, texto, fim } = conferencia(entrada, ACEITOS_LOTE);
  const criar = ctx.modo === "criar";
  const atual = ctx.atual;
  const v = criar
    ? { nome: null, especie: null, objetivo: null, dataFormacao: null, localId: null, responsavel: null, observacoes: null, status: "ativo" }
    : Object.fromEntries(CAMPOS_LOTE.map((k) => [k, atual[k] ?? null]));
  for (const k of CAMPOS_LOTE) if (tem(k)) v[k] = entrada[k];

  const nome = texto("nome", v.nome, LIMITES_LOTE.nome, "o nome");
  if (nome === null) erro("nome", "Informe o nome do lote.");
  else if (nome !== undefined) {
    v.nome = nome;
    const outro = ctx.nomeEmUso(nome, atual?.id ?? null);
    if (outro) erro("nome", `Já existe um lote chamado ${outro}.`);
  }

  if (criar) {
    if (!(typeof v.especie === "string" && Object.hasOwn(CATEGORIAS, v.especie))) erro("especie", "Escolha a espécie: bovino, ovino ou equino.");
  } else if (v.especie !== atual.especie) {
    erro("especie", "A espécie do lote não muda depois de criado.");
  }

  if (!OBJETIVOS_LOTE.some((o) => o.valor === v.objetivo)) {
    erro("objetivo", `Escolha o objetivo: ${OBJETIVOS_LOTE.map((o) => o.valor).join(", ")}.`);
  }

  if (semValor(v.dataFormacao)) {
    if (criar) v.dataFormacao = ctx.hoje;
    else erro("dataFormacao", "Informe a data de formação.");
  } else if (!dataValida(v.dataFormacao)) erro("dataFormacao", "Data inválida: use AAAA-MM-DD.");
  else if (v.dataFormacao > ctx.hoje) erro("dataFormacao", "A data de formação não pode ser no futuro.");

  const mudaLocal = !criar && v.localId !== atual.localId;
  if (v.localId === null || v.localId === undefined) erro("localId", "Escolha o local do lote.");
  else if (!Number.isInteger(v.localId)) erro("localId", "Escolha um local da lista.");
  else if (criar || mudaLocal) {
    const local = ctx.locais.find((l) => l.id === v.localId);
    if (!local) erro("localId", "Esse local não existe.");
    else if (local.tipo === "deposito") erro("localId", "O galpão/depósito não recebe animais: escolha pasto, piquete, curral, confinamento ou baia.");
    else if (local.status === "inativo") erro("localId", `O local ${local.nome} está inativo.`);
  }

  for (const [k, max, artigo] of [["responsavel", LIMITES_LOTE.responsavel, "o responsável"], ["observacoes", LIMITES_LOTE.observacoes, "as observações"]]) {
    const t = texto(k, v[k], max, artigo);
    if (t !== undefined) v[k] = t;
  }

  if (criar) {
    if (v.status !== "ativo") erro("status", "O lote nasce ativo; encerre depois, quando estiver vazio.");
  } else if (!STATUS_LOTE.some((x) => x.valor === v.status)) erro("status", "Status inválido: use ativo ou encerrado.");
  else if (v.status === "encerrado" && atual.status !== "encerrado" && ctx.animaisAtivos > 0) {
    erro("status", `O lote ainda tem ${plural(ctx.animaisAtivos, "animal ativo", "animais ativos")}: transfira todos antes de encerrar.`);
  }

  // D2: mudar o local do lote leva junto os animais ativos dele, todos na mesma data.
  v.dataMudancaLocal = null;
  const pediuData = tem("dataMudancaLocal") && !semValor(entrada.dataMudancaLocal);
  if (pediuData && !mudaLocal) erro("dataMudancaLocal", criar ? "Só na edição, quando o local do lote muda." : "Só quando o local do lote muda.");
  else if (mudaLocal) {
    const d = pediuData ? entrada.dataMudancaLocal : ctx.hoje;
    const u = ctx.ultimaMovimentacao;
    if (!dataValida(d)) erro("dataMudancaLocal", "Data inválida: use AAAA-MM-DD.");
    else if (d > ctx.hoje) erro("dataMudancaLocal", "A data da mudança não pode ser no futuro.");
    else if (u && d < u.data) erro("dataMudancaLocal", `${u.codigo} tem entrada ou movimentação em ${dataBR(u.data)}; a mudança precisa ser nessa data ou depois.`);
    else v.dataMudancaLocal = d;
  }
  v.mudaLocal = mudaLocal;
  return fim(v);
}

const CAMPOS_LOCAL = Object.keys(ROTULOS_LOCAL);
const ACEITOS_LOCAL = new Set(CAMPOS_LOCAL);

// ctx = { modo, atual | null, nomeEmUso(nome, excetoId) -> nome|null, animaisAtivos, lotesAtivos [nomes] }.
export function validarLocal(entrada, ctx) {
  const { erro, tem, texto, fim } = conferencia(entrada, ACEITOS_LOCAL);
  const criar = ctx.modo === "criar";
  const atual = ctx.atual;
  const v = criar
    ? { nome: null, tipo: null, capacidade: null, areaHa: null, status: "ativo", observacoes: null }
    : Object.fromEntries(CAMPOS_LOCAL.map((k) => [k, atual[k] ?? null]));
  for (const k of CAMPOS_LOCAL) if (tem(k)) v[k] = entrada[k];

  const nome = texto("nome", v.nome, LIMITES_LOCAL.nome, "o nome");
  if (nome === null) erro("nome", "Informe o nome do local.");
  else if (nome !== undefined) {
    v.nome = nome;
    const outro = ctx.nomeEmUso(nome, atual?.id ?? null);
    if (outro) erro("nome", `Já existe um local chamado ${outro}.`);
  }
  const tipo = TIPOS_LOCAL.find((t) => t.valor === v.tipo);
  if (!tipo) erro("tipo", `Escolha o tipo: ${TIPOS_LOCAL.map((t) => t.valor).join(", ")}.`);

  if (v.capacidade === "") v.capacidade = null;
  if (v.capacidade !== null && (!Number.isInteger(v.capacidade) || v.capacidade < 1 || v.capacidade > LIMITES_LOCAL.capacidadeMax)) {
    erro("capacidade", "A capacidade é um número inteiro de animais, de 1 a 100.000 (ou vazio).");
  }
  if (v.areaHa === "") v.areaHa = null;
  if (v.areaHa !== null) {
    if (typeof v.areaHa !== "number" || !Number.isFinite(v.areaHa) || v.areaHa <= 0 || v.areaHa > LIMITES_LOCAL.areaMaxHa) {
      erro("areaHa", "A área é um número em hectares, maior que 0 (ou vazio).");
    } else v.areaHa = Math.round(v.areaHa * 100) / 100;
  }
  const obs = texto("observacoes", v.observacoes, LIMITES_LOCAL.observacoes, "as observações");
  if (obs !== undefined) v.observacoes = obs;

  if (!STATUS_LOCAL.some((x) => x.valor === v.status)) erro("status", "Status inválido: use ativo ou inativo.");
  else if (!criar) {
    // Local em uso continua ativo e continua recebendo animal.
    const ocupado = ctx.animaisAtivos > 0 ? `Tem ${plural(ctx.animaisAtivos, "animal ativo", "animais ativos")} aqui: transfira antes.` : null;
    const comLote = ctx.lotesAtivos.length ? `É o local do lote ${ctx.lotesAtivos.join(", ")}: mude o local do lote antes.` : null;
    const emUso = ocupado ?? comLote;
    if (emUso && v.status === "inativo" && atual.status !== "inativo") erro("status", emUso);
    if (emUso && tipo && !tipo.recebeAnimal && atual.tipo !== v.tipo) erro("tipo", `Galpão/depósito não recebe animal. ${emUso}`);
  }
  return fim(v);
}

const RE_CODIGO_ANIMAL = /^[A-Z]{3}-\d{3,6}$/;
const ACEITOS_TRANSFERENCIA = new Set(["animais", "loteDestinoId", "localDestinoId", "semLote", "data", "motivo"]);

// Formato do pedido de transferência; o que depende do banco fica em movimentacoes.mjs.
// loteDestinoId: número = vai para esse lote; ausente/null = continua no lote atual.
// semLote: true = sai do lote. localDestinoId: número; ausente/null = o local do lote de
// destino (ou o local atual, se o lote não muda).
export function validarTransferencia(entrada, ctx) {
  const { erro, tem, texto, fim } = conferencia(entrada, ACEITOS_TRANSFERENCIA);
  const v = { codigos: [], loteDestinoId: null, localDestinoId: null, semLote: false, data: null, motivo: null };

  const lista = entrada.animais;
  if (!Array.isArray(lista) || lista.length === 0) erro("animais", "Escolha pelo menos um animal (lista de códigos).");
  else if (lista.length > LIMITES_TRANSFERENCIA.animais) erro("animais", `No máximo ${LIMITES_TRANSFERENCIA.animais} animais por vez.`);
  else {
    const vistos = new Set();
    for (const c of lista) {
      const codigo = typeof c === "string" && c.length <= 20 ? c.trim().toUpperCase() : null;
      if (!codigo || !RE_CODIGO_ANIMAL.test(codigo)) {
        erro("animais", "Código de animal inválido: use o formato BOI-001.");
        break;
      }
      if (vistos.has(codigo)) {
        erro("animais", `${codigo} aparece mais de uma vez.`);
        break;
      }
      vistos.add(codigo);
    }
    v.codigos = [...vistos];
  }

  if (tem("semLote") && entrada.semLote !== null) {
    if (typeof entrada.semLote !== "boolean") erro("semLote", "Use verdadeiro ou falso.");
    else v.semLote = entrada.semLote;
  }
  for (const k of ["loteDestinoId", "localDestinoId"]) {
    if (!tem(k) || entrada[k] === null) continue;
    if (!Number.isInteger(entrada[k]) || entrada[k] < 1) erro(k, k === "loteDestinoId" ? "Escolha um lote da lista." : "Escolha um local da lista.");
    else v[k] = entrada[k];
  }
  if (v.semLote && tem("loteDestinoId") && entrada.loteDestinoId !== null) erro("semLote", 'Escolha um lote de destino ou "sem lote", não os dois.');
  else if (!v.semLote && !tem("loteDestinoId") && !tem("localDestinoId")) erro("loteDestinoId", "Escolha o lote ou o local de destino.");
  else if (!v.semLote && entrada.loteDestinoId == null && entrada.localDestinoId == null) erro("loteDestinoId", "Escolha o lote ou o local de destino.");

  if (semValor(entrada.data)) erro("data", "Informe a data da transferência.");
  else if (!dataValida(entrada.data)) erro("data", "Data inválida: use AAAA-MM-DD.");
  else if (entrada.data > ctx.hoje) erro("data", "A data da transferência não pode ser no futuro.");
  else v.data = entrada.data;

  const motivo = texto("motivo", entrada.motivo, LIMITES_TRANSFERENCIA.motivo, "o motivo");
  if (motivo !== undefined) v.motivo = motivo;
  return fim(v);
}

// ---------- Entrada de animal e pesagem manual (Parte 5) ----------

// Peso máximo aceito por espécie (regra 29.4): recusa peso absurdo de digitação.
export const PESO_MAX_KG = { bovino: 1500, ovino: 200, equino: 1200 };
// D2: GMD fora desta faixa (kg/dia) pede confirmação. Faixas largas de propósito: avisam
// erro de digitação ou de balança, não um animal que ganhou bem.
export const FAIXA_GMD = {
  bovino: { min: -2, max: 3 },
  ovino: { min: -0.5, max: 0.6 },
  equino: { min: -1.5, max: 1.5 },
};
export const TIPOS_PESAGEM = [
  { valor: "entrada", rotulo: "Entrada" },
  { valor: "acompanhamento", rotulo: "Acompanhamento" },
  { valor: "pre_venda", rotulo: "Pré-venda" },
  { valor: "saida", rotulo: "Saída" },
  { valor: "outro", rotulo: "Outro" },
];
export const TIPOS_ENTRADA = [
  { valor: "compra", rotulo: "Compra" },
  { valor: "nascimento", rotulo: "Nascimento" },
  { valor: "transferencia", rotulo: "Transferência de outra fazenda" },
];
export const LIMITES_ENTRADA = {
  animais: 200,
  fornecedor: 100,
  responsavel: 60,
  documento: 40,
  observacoes: 500,
  raca: 40,
  nome: 60,
  brinco: 30,
  // R$ 1 bilhão: o total cabe com folga em inteiro seguro do JavaScript e do SQLite.
  valorMaxCentavos: 100_000_000_000,
};
export const LIMITES_PESAGEM = { itens: 200, equipamento: 60, responsavel: 60, observacao: 500, motivoAnulacao: 200 };

const kgBR = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const gmdBR = (n) => n.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const faixaBR = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

// Rateio exato em centavos inteiros: a soma das partes é igual ao total. Os primeiros
// (total % n) animais recebem 1 centavo a mais. Ex.: 1.000.001 / 3 -> 333.334, 333.334, 333.333.
export function ratear(totalCentavos, n) {
  if (!Number.isSafeInteger(totalCentavos) || totalCentavos < 0 || !Number.isInteger(n) || n < 1) {
    throw new Error(`ratear: total ${totalCentavos} ou quantidade ${n} inválidos`);
  }
  const base = Math.floor(totalCentavos / n);
  const resto = totalCentavos - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < resto ? 1 : 0));
}

// Peso em kg com uma casa; devolve { kg } ou { erro }.
export function lerPeso(p, especie, oque = "O peso") {
  if (typeof p !== "number" || !Number.isFinite(p)) return { erro: "Informe o peso em número (kg), por exemplo 412.5." };
  const kg = Math.round(p * 10) / 10;
  if (kg <= 0) return { erro: `${oque} precisa ser maior que 0 kg.` };
  const max = PESO_MAX_KG[especie];
  if (max !== undefined && kg > max) return { erro: `${oque} pode ser no máximo ${kgBR(max)} kg para ${especie}.` };
  return { kg };
}

// D2: aviso quando o GMD contra a pesagem válida anterior (ou a seguinte, se a nova for
// lançada no meio do histórico) sai da faixa da espécie. Devolve texto ou null.
export function avisoDiscrepancia(especie, nova, anterior, seguinte) {
  const faixa = FAIXA_GMD[especie];
  if (!faixa) return null;
  const fora = (g) => g !== null && (g < faixa.min || g > faixa.max);
  const esperado = `o esperado para ${especie} é de ${faixaBR(faixa.min)} a ${faixaBR(faixa.max)} kg/dia`;
  if (anterior) {
    const g = gmd(anterior.peso, anterior.data, nova.peso, nova.data);
    if (fora(g)) return `GMD de ${gmdBR(g)} kg/dia desde a pesagem de ${dataBR(anterior.data)} (${kgBR(anterior.peso)} kg); ${esperado}. Confira o peso.`;
  }
  if (seguinte) {
    const g = gmd(nova.peso, nova.data, seguinte.peso, seguinte.data);
    if (fora(g)) return `GMD de ${gmdBR(g)} kg/dia até a pesagem de ${dataBR(seguinte.data)} (${kgBR(seguinte.peso)} kg); ${esperado}. Confira o peso.`;
  }
  return null;
}

// Resumo de um erro de grupo: as 3 primeiras chaves e "(e mais N)". rotulo(chave) = "Linha 2" / "BOI-012".
export function resumoDoGrupo(porChave, rotulo = (k) => k) {
  const chaves = Object.keys(porChave);
  const resumo = chaves.slice(0, 3).map((k) => `${rotulo(k)}: ${porChave[k]}`).join(" ");
  return chaves.length > 3 ? `${resumo} (e mais ${chaves.length - 3})` : resumo;
}

const ACEITOS_ENTRADA = new Set([
  "tipo", "data", "especie", "raca", "loteId", "localId", "fornecedor", "responsavel", "documento", "observacoes",
  "valorTotalCentavos", "valorCabecaCentavos", "animais",
]);
const ACEITOS_LINHA = new Set(["sexo", "categoria", "brinco", "nome", "pesoKg", "nascimento"]);
const ROTULO_TEXTO_LINHA = { brinco: "O brinco", nome: "O nome" };

// Uma linha de animal da entrada. Devolve { a } ou { erro }.
function validarLinha(linha, n, v, especieOk, brincos, ctx) {
  if (linha === null || typeof linha !== "object" || Array.isArray(linha)) return { erro: "Envie os dados do animal (sexo, categoria...)." };
  const desconhecido = Object.keys(linha).find((k) => !ACEITOS_LINHA.has(k));
  if (desconhecido) return { erro: `Campo não reconhecido: ${desconhecido.slice(0, 40)}.` };
  const a = { sexo: null, categoria: null, brinco: null, nome: null, pesoKg: null, nascimento: null };
  if (linha.sexo !== "M" && linha.sexo !== "F") return { erro: "Escolha o sexo: M (macho) ou F (fêmea)." };
  a.sexo = linha.sexo;
  if (semValor(linha.categoria)) return { erro: "Escolha a categoria." };
  if (especieOk) {
    const lista = (ctx.categoriasPorEspecie ?? CATEGORIAS)[v.especie];
    const c = typeof linha.categoria === "string" ? lista.find((x) => x.valor === linha.categoria) : undefined;
    if (!c) return { erro: `Categoria inválida para ${v.especie}: use ${lista.map((x) => x.valor).join(", ")}.` };
    if (c.sexo && c.sexo !== a.sexo) return { erro: `${c.rotulo} é categoria de ${nomeSexo(c.sexo)}; o animal é ${nomeSexo(a.sexo)}.` };
    a.categoria = c.valor;
  }
  for (const k of ["brinco", "nome"]) {
    const x = linha[k];
    if (semValor(x)) continue;
    if (typeof x !== "string") return { erro: `${ROTULO_TEXTO_LINHA[k]} precisa ser texto.` };
    const t = x.trim();
    if (t === "") continue;
    if (CONTROLE.test(t)) return { erro: `${ROTULO_TEXTO_LINHA[k]} tem caracteres inválidos.` };
    if (QUEBRA.test(t)) return { erro: MSG_QUEBRA };
    if (t.length > LIMITES_ENTRADA[k]) return { erro: `${ROTULO_TEXTO_LINHA[k]} pode ter no máximo ${LIMITES_ENTRADA[k]} caracteres.` };
    a[k] = t;
  }
  if (a.brinco !== null) {
    a.brinco = a.brinco.toUpperCase();
    if (!/^[A-Z0-9-]+$/.test(a.brinco)) return { erro: "Use só letras, números e hífen no brinco." };
    if (brincos.has(a.brinco)) return { erro: `Brinco ${a.brinco} repetido (já está na linha ${brincos.get(a.brinco)}).` };
    brincos.set(a.brinco, n);
    const dono = ctx.brincoEmUso(a.brinco);
    if (dono) return { erro: `O brinco ${a.brinco} já está em uso (${dono}).` };
  }
  if (!semValor(linha.pesoKg)) {
    const p = lerPeso(linha.pesoKg, v.especie, "O peso de entrada");
    if (p.erro) return { erro: p.erro };
    a.pesoKg = p.kg;
  }
  if (v.tipo === "nascimento") {
    if (!semValor(linha.nascimento) && linha.nascimento !== v.data) return { erro: "Nascido na fazenda: a data de nascimento é a data da entrada." };
    a.nascimento = v.data;
  } else if (!semValor(linha.nascimento)) {
    if (!dataValida(linha.nascimento)) return { erro: "Data de nascimento inválida: use AAAA-MM-DD." };
    if (v.data && linha.nascimento > v.data) return { erro: "A data de nascimento não pode ser depois da data de entrada." };
    a.nascimento = linha.nascimento;
  }
  return { a };
}

// Formato e regras da entrada. ctx = { hoje, lotes [{id,nome,especie,status,local_id}],
// locais [{id,nome,tipo,status}], brincoEmUso(brinco) -> codigo|null }.
// Devolve { ok: true, valores } ou { ok: false, erros, animais? } (animais = { "1": msg }, 1 = primeira linha).
export function validarEntrada(entrada, ctx) {
  const { erro, tem, texto, fim } = conferencia(entrada, ACEITOS_ENTRADA);
  const v = {
    tipo: null, data: null, especie: null, raca: null, loteId: null, localId: null, fornecedor: null, responsavel: null,
    documento: null, observacoes: null, valorTotalCentavos: null, animais: [],
  };

  if (!TIPOS_ENTRADA.some((t) => t.valor === entrada.tipo)) erro("tipo", "Escolha o tipo de entrada: compra, nascimento ou transferencia.");
  else v.tipo = entrada.tipo;

  if (semValor(entrada.data)) erro("data", "Informe a data da entrada.");
  else if (!dataValida(entrada.data)) erro("data", "Data inválida: use AAAA-MM-DD.");
  else if (entrada.data > ctx.hoje) erro("data", "A data da entrada não pode ser no futuro.");
  else v.data = entrada.data;

  const especieOk = typeof entrada.especie === "string" && Object.hasOwn(CATEGORIAS, entrada.especie);
  if (!especieOk) erro("especie", "Escolha a espécie: bovino, ovino ou equino.");
  else v.especie = entrada.especie;

  for (const [k, artigo] of [["raca", "a raça"], ["fornecedor", "o fornecedor/origem"], ["responsavel", "o responsável"], ["documento", "o número do documento"], ["observacoes", "as observações"]]) {
    const t = texto(k, entrada[k], LIMITES_ENTRADA[k], artigo);
    if (t !== undefined) v[k] = t;
  }

  // Lote (opcional) e local (o do lote, se não vier).
  let lote = null;
  if (tem("loteId") && entrada.loteId !== null) {
    lote = Number.isInteger(entrada.loteId) ? (ctx.lotes.find((l) => l.id === entrada.loteId) ?? null) : null;
    if (!Number.isInteger(entrada.loteId)) erro("loteId", "Escolha um lote da lista (ou sem lote).");
    else if (!lote) erro("loteId", "Esse lote não existe.");
    else if (lote.status === "encerrado") erro("loteId", `O lote ${lote.nome} está encerrado e não recebe animais.`);
    else if (especieOk && lote.especie !== v.especie) {
      erro("loteId", `O lote ${lote.nome} é de ${PLURAL_ESPECIE[lote.especie]}; escolha um lote de ${PLURAL_ESPECIE[v.especie]} ou deixe sem lote.`);
    } else v.loteId = lote.id;
  }
  const localPedido = tem("localId") && entrada.localId !== null ? entrada.localId : (lote?.local_id ?? null);
  if (localPedido === null) erro("localId", "Escolha o local onde os animais ficam.");
  else if (!Number.isInteger(localPedido)) erro("localId", "Escolha um local da lista.");
  else {
    const local = ctx.locais.find((l) => l.id === localPedido);
    if (!local) erro("localId", "Esse local não existe.");
    else if (local.tipo === "deposito") erro("localId", "O galpão/depósito não recebe animais: escolha pasto, piquete, curral, confinamento ou baia.");
    else if (local.status === "inativo") erro("localId", `O local ${local.nome} está inativo.`);
    else v.localId = local.id;
  }

  // Animais: 1 a 200 linhas; tudo ou nada.
  const lista = entrada.animais;
  const porLinha = {};
  if (!Array.isArray(lista) || lista.length === 0) erro("animais", "Informe pelo menos um animal.");
  else if (lista.length > LIMITES_ENTRADA.animais) erro("animais", `No máximo ${LIMITES_ENTRADA.animais} animais por entrada.`);
  else {
    const brincos = new Map();
    lista.forEach((linha, i) => {
      const n = String(i + 1);
      const r = validarLinha(linha, n, v, especieOk, brincos, ctx);
      if (r.erro) porLinha[n] = r.erro;
      else v.animais.push(r.a);
    });
    if (Object.keys(porLinha).length) erro("animais", resumoDoGrupo(porLinha, (k) => `Linha ${k}`));
  }

  // Valor: só a compra tem, total OU por cabeça, sempre em centavos inteiros (D1).
  const temTotal = tem("valorTotalCentavos") && entrada.valorTotalCentavos !== null;
  const temCabeca = tem("valorCabecaCentavos") && entrada.valorCabecaCentavos !== null;
  const centavos = (k) => {
    const x = entrada[k];
    if (!Number.isSafeInteger(x) || x <= 0) return erro(k, "Informe o valor em centavos (número inteiro maior que 0), por exemplo 320000 para R$ 3.200,00.");
    return x;
  };
  const n = Array.isArray(lista) ? lista.length : 0;
  if (v.tipo === "compra") {
    if (temTotal && temCabeca) erro("valorCabecaCentavos", "Informe o valor total ou o valor por cabeça, não os dois.");
    else if (!temTotal && !temCabeca) erro("valorTotalCentavos", "Informe o valor da compra (total ou por cabeça).");
    else {
      const k = temTotal ? "valorTotalCentavos" : "valorCabecaCentavos";
      const x = centavos(k);
      if (x !== undefined) {
        const total = temTotal ? x : x * n;
        if (total > LIMITES_ENTRADA.valorMaxCentavos) erro(k, "Valor acima do limite aceito (R$ 1 bilhão no total).");
        else if (n > 0 && total < n) erro(k, "O valor total precisa ter pelo menos 1 centavo por animal.");
        else v.valorTotalCentavos = total;
      }
    }
  } else if (v.tipo) {
    for (const [k, t] of [["valorTotalCentavos", temTotal], ["valorCabecaCentavos", temCabeca]]) {
      if (t) erro(k, "Só a compra tem valor: nascimento e transferência não lançam despesa.");
    }
  }

  const r = fim(v);
  if (!r.ok && Object.keys(porLinha).length) r.animais = porLinha;
  return r;
}

const ACEITOS_PESAGEM = new Set(["data", "tipo", "equipamento", "responsavel", "observacao", "confirmarDiscrepancia", "itens"]);
const ARTIGO_PESAGEM = { equipamento: "o equipamento/local", responsavel: "o responsável", observacao: "a observação" };

// Formato do pedido de pesagem; o que depende do banco (animal, espécie, datas) fica em pesagens.mjs.
// Um item = pesagem individual; vários = pesagem do lote. pesoKg é conferido lá (limite por espécie).
export function validarPesagem(entrada, ctx) {
  const { erro, tem, texto, fim } = conferencia(entrada, ACEITOS_PESAGEM);
  const v = { data: null, tipo: "acompanhamento", equipamento: null, responsavel: null, observacao: null, confirmar: false, itens: [] };

  if (semValor(entrada.data)) erro("data", "Informe a data da pesagem.");
  else if (!dataValida(entrada.data)) erro("data", "Data inválida: use AAAA-MM-DD.");
  else if (entrada.data > ctx.hoje) erro("data", "A data da pesagem não pode ser no futuro.");
  else v.data = entrada.data;

  if (tem("tipo") && entrada.tipo !== null) {
    if (!TIPOS_PESAGEM.some((t) => t.valor === entrada.tipo)) erro("tipo", `Tipo inválido: use ${TIPOS_PESAGEM.map((t) => t.valor).join(", ")}.`);
    else v.tipo = entrada.tipo;
  }
  for (const k of ["equipamento", "responsavel", "observacao"]) {
    const t = texto(k, entrada[k], LIMITES_PESAGEM[k], ARTIGO_PESAGEM[k]);
    if (t !== undefined) v[k] = t;
  }
  if (tem("confirmarDiscrepancia") && entrada.confirmarDiscrepancia !== null) {
    if (typeof entrada.confirmarDiscrepancia !== "boolean") erro("confirmarDiscrepancia", "Use verdadeiro ou falso.");
    else v.confirmar = entrada.confirmarDiscrepancia;
  }

  const lista = entrada.itens;
  if (!Array.isArray(lista) || lista.length === 0) erro("itens", "Informe pelo menos um animal com o peso.");
  else if (lista.length > LIMITES_PESAGEM.itens) erro("itens", `No máximo ${LIMITES_PESAGEM.itens} animais por pesagem.`);
  else {
    const vistos = new Set();
    for (const it of lista) {
      const ok = it !== null && typeof it === "object" && !Array.isArray(it) && Object.keys(it).every((k) => k === "codigo" || k === "pesoKg");
      const codigo = ok && typeof it.codigo === "string" && it.codigo.length <= 20 ? it.codigo.trim().toUpperCase() : null;
      if (!codigo || !RE_CODIGO_ANIMAL.test(codigo)) {
        erro("itens", "Cada item é { codigo, pesoKg } com o código no formato BOI-001.");
        break;
      }
      if (vistos.has(codigo)) {
        erro("itens", `${codigo} aparece mais de uma vez.`);
        break;
      }
      vistos.add(codigo);
      v.itens.push({ codigo, pesoKg: it.pesoKg });
    }
  }
  return fim(v);
}

// Corpo da anulação: { motivo } obrigatório, uma linha.
export function validarAnulacao(entrada) {
  const { erro, texto, fim } = conferencia(entrada, new Set(["motivo"]));
  const motivo = texto("motivo", entrada.motivo, LIMITES_PESAGEM.motivoAnulacao, "o motivo");
  if (motivo === null) erro("motivo", "Informe o motivo da anulação.");
  return fim({ motivo: motivo ?? null });
}

// ---------- Estoque e alimentação (Parte 6) ----------

export const CATEGORIAS_PRODUTO = [
  { valor: "racao", rotulo: "Ração" },
  { valor: "suplemento", rotulo: "Suplemento" },
  { valor: "sal_mineral", rotulo: "Sal mineral" },
  { valor: "milho", rotulo: "Milho" },
  { valor: "silagem", rotulo: "Silagem" },
  { valor: "ingrediente", rotulo: "Ingrediente" },
  { valor: "medicamento_vacina", rotulo: "Medicamento/vacina" },
  { valor: "outro", rotulo: "Outro" },
];
// D2: sem conversão entre unidades. Quem compra em saco lança o peso em kg.
export const UNIDADES = [
  { valor: "kg", rotulo: "kg", inteira: false },
  { valor: "litro", rotulo: "litro", inteira: false },
  { valor: "unidade", rotulo: "unidade", inteira: true },
];
export const STATUS_PRODUTO = [
  { valor: "ativo", rotulo: "Ativo" },
  { valor: "inativo", rotulo: "Inativo" },
];
export const LIMITES_ESTOQUE = {
  nome: 60,
  observacoes: 500,
  fornecedor: 100,
  documento: 40,
  responsavel: 60,
  observacao: 500,
  // Por movimentação (e para o estoque mínimo), em kg, litros ou unidades.
  quantidadeMax: 1_000_000,
  valorMaxCentavos: LIMITES_ENTRADA.valorMaxCentavos,
};
export const ROTULOS_PRODUTO = {
  nome: "Nome",
  categoria: "Categoria",
  unidade: "Unidade",
  estoqueMinimo: "Estoque mínimo",
  observacoes: "Observações",
  status: "Status",
};

const UNIDADE = Object.fromEntries(UNIDADES.map((u) => [u.valor, u]));
// "150 kg", "1 unidade", "3 unidades", "12,5 litros".
export function qtdBR(n, unidade) {
  const t = n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  if (unidade === "kg") return `${t} kg`;
  return `${t} ${n === 1 ? unidade : `${unidade}s`}`;
}

// Título do alerta automático de estoque mínimo: "Suplemento mineral abaixo do mínimo (150 kg; mínimo 300 kg)".
export const tituloEstoqueMinimo = (nome, saldo, minimo, unidade) => `${nome} abaixo do mínimo (${qtdBR(saldo, unidade)}; mínimo ${qtdBR(minimo, unidade)})`;

// Quantidade com no máximo uma casa (unidade: inteira). Devolve { decimos } ou { erro }.
// Em décimos inteiros as somas do saldo ficam exatas. Mais de uma casa é recusado, não arredondado.
export function lerQuantidade(x, unidade, { oque = "A quantidade", zeroPode = false } = {}) {
  if (typeof x !== "number" || !Number.isFinite(x)) return { erro: `Informe ${oque.toLowerCase()} em número, por exemplo 412.5.` };
  const decimos = Math.round(x * 10);
  if (UNIDADE[unidade]?.inteira && !Number.isInteger(x)) return { erro: `${oque} é um número inteiro de unidades.` };
  // decimos / 10 só volta ao mesmo número quando ele tem no máximo uma casa (1.1 passa; 412.56 não).
  if (decimos / 10 !== x) return { erro: `${oque} pode ter no máximo uma casa decimal, por exemplo 412.5.` };
  if (decimos < 0 || (!zeroPode && decimos === 0)) return { erro: `${oque} precisa ser maior que 0.` };
  if (decimos > LIMITES_ESTOQUE.quantidadeMax * 10) return { erro: `${oque} pode ser no máximo ${qtdBR(LIMITES_ESTOQUE.quantidadeMax, unidade ?? "kg")}.` };
  return { decimos };
}

// round(a × b / c) com meio para cima, sem perder precisão (BigInt). a, b, c inteiros >= 0; c > 0.
export function multDiv(a, b, c) {
  return Number((BigInt(a) * BigInt(b) * 2n + BigInt(c)) / (2n * BigInt(c)));
}

// D1: custo médio móvel. movs = [{ id, data, tipo, decimos, custoCentavos (só entrada) }], em
// qualquer ordem; no mesmo dia as entradas vêm antes dos consumos e, entre iguais, vale o id.
// Cada consumo custa quantidade × valor em estoque ÷ saldo naquele momento (meio centavo para
// cima); o consumo que zera o saldo leva todo o valor que restou. Assim, centavo por centavo:
// total comprado = valor em estoque + custo consumido.
// Devolve { saldoDecimos, valorCentavos, custos: Map(id -> centavos), saldoApos: Map(id -> décimos),
// abaixoDesde: data em que o saldo ficou abaixo do mínimo (e não voltou) | null, falha }.
// falha = { id, data, saldoDecimos (antes dele), decimos } do primeiro consumo sem saldo, ou null.
export function linhaDoTempoEstoque(movs, minimoDecimos = 0) {
  const ordem = [...movs].sort(
    (a, b) => a.data.localeCompare(b.data) || (a.tipo === b.tipo ? 0 : a.tipo === "entrada" ? -1 : 1) || a.id - b.id,
  );
  let saldo = 0;
  let valor = 0;
  let abaixoDesde = null;
  const custos = new Map();
  const saldoApos = new Map();
  const resultado = (falha) => ({ saldoDecimos: saldo, valorCentavos: valor, custos, saldoApos, abaixoDesde, falha });
  for (const m of ordem) {
    if (m.tipo === "entrada") {
      saldo += m.decimos;
      valor += m.custoCentavos;
    } else {
      if (m.decimos > saldo) return resultado({ id: m.id, data: m.data, saldoDecimos: saldo, decimos: m.decimos });
      const custo = m.decimos === saldo ? valor : multDiv(valor, m.decimos, saldo);
      saldo -= m.decimos;
      valor -= custo;
      custos.set(m.id, custo);
    }
    saldoApos.set(m.id, saldo);
    if (saldo < minimoDecimos) abaixoDesde ??= m.data;
    else abaixoDesde = null;
  }
  return resultado(null);
}

// D3: em que lote o animal estava no dia, pelo histórico. animal = { data_entrada, data_saida,
// lote_inicial }; movs = as movimentações dele em ordem (data, id), com lote_destino_id. No dia
// da entrada e no da transferência ele já conta no lote de destino; no dia da saída não conta mais.
export function loteNoDia(animal, movs, data) {
  if (data < animal.data_entrada) return null;
  if (animal.data_saida && data >= animal.data_saida) return null;
  let lote = animal.lote_inicial;
  for (const m of movs) {
    if (m.data > data) break;
    lote = m.lote_destino_id;
  }
  return lote;
}

const CAMPOS_PRODUTO = Object.keys(ROTULOS_PRODUTO);
const ACEITOS_PRODUTO = new Set(CAMPOS_PRODUTO);

// ctx = { modo: "criar"|"editar", atual (forma do corpo + id) | null, nomeEmUso(nome, excetoId) -> nome|null,
//   temMovimentacao, saldoDecimos }. Devolve { ok: true, valores } ou { ok: false, erros }.
export function validarProduto(entrada, ctx) {
  const { erro, tem, texto, fim } = conferencia(entrada, ACEITOS_PRODUTO);
  const criar = ctx.modo === "criar";
  const atual = ctx.atual;
  const v = criar
    ? { nome: null, categoria: null, unidade: null, estoqueMinimo: 0, observacoes: null, status: "ativo" }
    : Object.fromEntries(CAMPOS_PRODUTO.map((k) => [k, atual[k] ?? null]));
  for (const k of CAMPOS_PRODUTO) if (tem(k)) v[k] = entrada[k];

  const nome = texto("nome", v.nome, LIMITES_ESTOQUE.nome, "o nome");
  if (nome === null) erro("nome", "Informe o nome do produto.");
  else if (nome !== undefined) {
    v.nome = nome;
    const outro = ctx.nomeEmUso(nome, atual?.id ?? null);
    if (outro) erro("nome", `Já existe um produto chamado ${outro}.`);
  }
  const categorias = ctx.categorias ?? CATEGORIAS_PRODUTO;
  if (!categorias.some((c) => c.valor === v.categoria)) erro("categoria", `Escolha a categoria: ${categorias.map((c) => c.valor).join(", ")}.`);
  if (!UNIDADE[v.unidade]) erro("unidade", "Escolha a unidade: kg, litro ou unidade.");
  else if (!criar && v.unidade !== atual.unidade && ctx.temMovimentacao) erro("unidade", "A unidade não muda depois que o produto tem movimentação.");

  if (v.estoqueMinimo === null || v.estoqueMinimo === "") v.estoqueMinimo = 0;
  const min = lerQuantidade(v.estoqueMinimo, UNIDADE[v.unidade] ? v.unidade : "kg", { oque: "O estoque mínimo", zeroPode: true });
  if (min.erro) erro("estoqueMinimo", min.erro);
  else v.estoqueMinimo = min.decimos / 10;

  const obs = texto("observacoes", v.observacoes, LIMITES_ESTOQUE.observacoes, "as observações");
  if (obs !== undefined) v.observacoes = obs;

  if (criar) {
    if (v.status !== "ativo") erro("status", "O produto nasce ativo.");
  } else if (!STATUS_PRODUTO.some((s) => s.valor === v.status)) erro("status", "Status inválido: use ativo ou inativo.");
  else if (v.status === "inativo" && atual.status !== "inativo" && ctx.saldoDecimos !== 0) {
    erro("status", `O produto ainda tem saldo de ${qtdBR(ctx.saldoDecimos / 10, atual.unidade)}: só é inativado com saldo zero.`);
  }
  return fim(v);
}

const ACEITOS_ENTRADA_ESTOQUE = new Set(["produtoId", "quantidade", "custoUnitarioCentavos", "custoTotalCentavos", "data", "fornecedor", "documento", "responsavel", "observacao"]);
const ACEITOS_CONSUMO = new Set(["produtoId", "quantidade", "data", "loteId", "responsavel", "observacao"]);
const ARTIGO_ESTOQUE = { fornecedor: "o fornecedor", documento: "o número do documento", responsavel: "o responsável", observacao: "a observação" };

// Produto, quantidade, data e textos: comum à entrada e ao consumo. ctx.produto(id) -> {id,nome,unidade,status}|null.
function camposDoMovimento(entrada, ctx, c, v, textos, rotuloData) {
  const { erro, texto } = c;
  let produto = null;
  if (!Number.isInteger(entrada.produtoId) || entrada.produtoId < 1) erro("produtoId", "Escolha um produto da lista.");
  else {
    produto = ctx.produto(entrada.produtoId);
    if (!produto) erro("produtoId", "Esse produto não existe.");
    else if (produto.status === "inativo") erro("produtoId", `O produto ${produto.nome} está inativo: reative no cadastro antes.`);
    else v.produtoId = produto.id;
  }
  const q = lerQuantidade(entrada.quantidade, produto?.unidade);
  if (q.erro) erro("quantidade", q.erro);
  else v.decimos = q.decimos;
  if (semValor(entrada.data)) erro("data", `Informe a data ${rotuloData}.`);
  else if (!dataValida(entrada.data)) erro("data", "Data inválida: use AAAA-MM-DD.");
  else if (entrada.data > ctx.hoje) erro("data", `A data ${rotuloData} não pode ser no futuro.`);
  else v.data = entrada.data;
  for (const k of textos) {
    const t = texto(k, entrada[k], LIMITES_ESTOQUE[k], ARTIGO_ESTOQUE[k]);
    if (t !== undefined) v[k] = t;
  }
}

// Entrada por compra (spec 8.2): custo unitário OU total, em centavos inteiros. Do unitário, o
// total = quantidade × unitário com meio centavo para cima; do total, o unitário é só informativo.
export function validarEntradaEstoque(entrada, ctx) {
  const c = conferencia(entrada, ACEITOS_ENTRADA_ESTOQUE);
  const { erro, tem, fim } = c;
  const v = { produtoId: null, decimos: null, data: null, custoUnitarioCentavos: null, custoTotalCentavos: null, fornecedor: null, documento: null, responsavel: null, observacao: null };
  camposDoMovimento(entrada, ctx, c, v, ["fornecedor", "documento", "responsavel", "observacao"], "da entrada");

  const temU = tem("custoUnitarioCentavos") && entrada.custoUnitarioCentavos !== null;
  const temT = tem("custoTotalCentavos") && entrada.custoTotalCentavos !== null;
  if (temU && temT) erro("custoTotalCentavos", "Informe o custo unitário ou o custo total, não os dois.");
  else if (!temU && !temT) erro("custoUnitarioCentavos", "Informe o custo da compra (unitário ou total).");
  else {
    const k = temU ? "custoUnitarioCentavos" : "custoTotalCentavos";
    const x = entrada[k];
    if (!Number.isSafeInteger(x) || x <= 0) erro(k, "Informe o custo em centavos (número inteiro maior que 0), por exemplo 185 para R$ 1,85.");
    else if (v.decimos !== null) {
      const total = temU ? multDiv(x, v.decimos, 10) : x;
      if (total > LIMITES_ESTOQUE.valorMaxCentavos) erro(k, "Valor acima do limite aceito (R$ 1 bilhão no total).");
      else {
        v.custoTotalCentavos = total;
        v.custoUnitarioCentavos = temU ? x : multDiv(total, 10, v.decimos);
      }
    }
  }
  return fim(v);
}

// Consumo/fornecimento por lote (spec 8.3, D4). O saldo no tempo e os animais do lote naquele
// dia são conferidos em estoque.mjs. ctx.lote(id) -> {id,nome,status,data_formacao}|null.
export function validarConsumo(entrada, ctx) {
  const c = conferencia(entrada, ACEITOS_CONSUMO);
  const { erro, fim } = c;
  const v = { produtoId: null, decimos: null, data: null, loteId: null, responsavel: null, observacao: null };
  camposDoMovimento(entrada, ctx, c, v, ["responsavel", "observacao"], "do consumo");
  if (entrada.loteId === undefined || entrada.loteId === null) erro("loteId", "Escolha o lote que recebeu o alimento.");
  else if (!Number.isInteger(entrada.loteId) || entrada.loteId < 1) erro("loteId", "Escolha um lote da lista.");
  else {
    const lote = ctx.lote(entrada.loteId);
    if (!lote) erro("loteId", "Esse lote não existe.");
    else if (lote.status === "encerrado") erro("loteId", `O lote ${lote.nome} está encerrado e não recebe consumo.`);
    else if (v.data && v.data < lote.data_formacao) erro("data", `O lote ${lote.nome} foi formado em ${dataBR(lote.data_formacao)}; o consumo precisa ser nessa data ou depois.`);
    else v.loteId = lote.id;
  }
  return fim(v);
}
