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
// Na edição estes não mudam (lote/local mudam com histórico na Parte 4).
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
      if (k === "loteId" || k === "localId") erro(k, "Mudança de lote/local fica com histórico na Parte 4; aqui ele não muda.");
      else erro(k, MSG_IMUTAVEL[k]);
    }
    if (tem("pesoEntradaKg") && entrada.pesoEntradaKg !== null) {
      erro("pesoEntradaKg", "O peso de entrada só é informado no cadastro; nova pesagem chega na Parte 5.");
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
    const c = typeof v.categoria === "string" ? CATEGORIAS[v.especie].find((x) => x.valor === v.categoria) : undefined;
    if (!c) erro("categoria", `Categoria inválida para ${v.especie}: use ${CATEGORIAS[v.especie].map((x) => x.valor).join(", ")}.`);
    else if (sexoOk && c.sexo !== v.sexo) erro("categoria", `${c.rotulo} é categoria de ${nomeSexo(c.sexo)}; o animal é ${nomeSexo(v.sexo)}.`);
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
      erro("origem", "Compra não é cadastrada aqui: use a Entrada de animal (Parte 5), que também lança a despesa no financeiro.");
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
  daLista("categoria", TODAS_CATEGORIAS, "Categoria inválida.");
  daLista("ordem", ORDENS_ANIMAIS, "Ordenação inválida: use codigo, entrada ou peso.");
  daLista("dir", ["asc", "desc"], "Direção inválida: use asc ou desc.");
  if (query?.lote === "sem") f.semLote = true;
  else id("lote", ctx.lotes, "Lote inválido: informe o número de um lote existente (ou sem).");
  id("local", ctx.locais, "Local inválido: informe o número de um local existente.");
  if (f.status === "todos") f.status = null;
  return Object.keys(campos).length ? { ok: false, campos } : { ok: true, filtros: f };
}
