// Gerador central dos dados fictícios da Fazenda Horizonte (spec 22 e 32).
// Função pura e determinística: a mesma data de referência gera sempre os mesmos dados.
// As datas são relativas à data de referência ("há 75 dias"); pesos e valores vêm de um
// sorteio com semente fixa, então não mudam de um reset para outro.
import { dataValida, somarDias, diasEntre, ratear, linhaDoTempoEstoque, loteNoDia, tituloEstoqueMinimo } from "../regras.mjs";

const SEMENTE = 20261202;

// mulberry32: sorteio pequeno, rápido e reprodutível.
function criarSorteio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const umaCasa = (n) => Math.round(n * 10) / 10;
const codigo = (prefixo, n) => `${prefixo}-${String(n).padStart(3, "0")}`;

const LOCAL = { pasto1: 1, pasto2: 2, piquete: 3, confinamento: 4, curral: 5, galpao: 6 };
const LOTE = { recria: 1, confinamento: 2, ovinos: 3 };
const PRODUTO = { racaoConf: 1, racaoOvi: 2, suplemento: 3 };
const ENTRADA_GARROTES = 1;
const VENDA_BOI_040 = 1;

// ---- Fornecedores (Parte 7): nomes fictícios, fixos, sem sorteio ----
const FORNECEDOR = {
  garrotes: "Fazenda Santa Rita (fictícia)",
  racao: "Nutri Campo Rações (fictícia)",
  suplemento: "Casa do Criador (fictícia)",
  veterinario: "Clínica Veterinária Campo Verde (fictícia)",
  combustivel: "Posto Estrada Verde (fictício)",
  frete: "Transportadora Rota do Gado (fictícia)",
};
const COMPRADOR_BOI_040 = "Frigorífico Campo Verde (fictício)";
const CONTRAPARTE_CATEGORIA = { Combustível: FORNECEDOR.combustivel, Veterinário: FORNECEDOR.veterinario, Frete: FORNECEDOR.frete };

// ---- Cadastro (Parte 3): tudo derivado dos dados já sorteados, sem sorteio novo ----
const NOMES_EQUINOS = ["Trovão", "Estrela", "Relâmpago", "Pérola", "Faísca", "Lua", "Bravo", "Aurora"];

// Pais dos ovinos mais jovens do rebanho (os 6 de nascimento mais recente), escolhidos
// entre os adultos: cada pai e cada mãe nasceu pelo menos 300 dias antes do filho
// (o teste do seed confere). EQU-008 é filha do EQU-001 com a EQU-002.
const GENEALOGIA = [
  ["OVI-007", "OVI-018", "OVI-016"],
  ["OVI-017", "OVI-019", "OVI-006"],
  ["OVI-010", "OVI-018", "OVI-004"],
  ["OVI-014", "OVI-019", "OVI-001"],
  ["OVI-020", "OVI-018", "OVI-016"],
  ["OVI-012", "OVI-019", "OVI-006"],
  ["EQU-008", "EQU-001", "EQU-002"],
];

const OBSERVACOES = {
  "BOI-031": "Garrote do lote comprado para o confinamento.",
  "BOI-040": "Vendido para o frigorífico da região.",
  "OVI-007": "Prenhez confirmada; acompanhar o parto.",
  "EQU-001": "Reprodutor da fazenda.",
  "EQU-003": "Pesagem atrasada: não estava no pasto nas duas últimas pesagens.",
};

// Categoria pela idade na data de referência (spec 5.1; valores em regras.mjs).
function categoriaPorIdade(a, idadeDias) {
  if (a.especie === "bovino") return idadeDias < 730 ? (a.sexo === "M" ? "garrote" : "novilha") : a.sexo === "M" ? "boi" : "vaca";
  if (a.especie === "ovino") return idadeDias < 365 ? (a.sexo === "M" ? "borrego" : "borrega") : a.sexo === "M" ? "carneiro" : "ovelha";
  if (a.sexo === "F") return idadeDias < 1095 ? "potra" : "egua";
  return idadeDias < 1095 ? "potro" : a.codigo === "EQU-001" ? "garanhao" : "cavalo";
}

function completarCadastro(animais, R) {
  const porCodigo = new Map(animais.map((a) => [a.codigo, a]));
  // EQU-008 sorteou um nascimento anterior ao da EQU-002; como filha, nasce 4 anos (1461 dias)
  // depois da mãe. Só a data de nascimento muda: nenhum número da Parte 2 usa nascimento.
  const filha = porCodigo.get("EQU-008");
  filha.nascimento = somarDias(porCodigo.get("EQU-002").nascimento, 1461);
  if (filha.nascimento > filha.data_entrada) throw new Error("seed: EQU-008 nasceria depois da entrada");

  let equino = 0;
  for (const a of animais) {
    a.brinco = `BR-${String(a.id).padStart(4, "0")}`;
    a.nome = a.especie === "equino" ? NOMES_EQUINOS[equino++] : null;
    a.categoria = categoriaPorIdade(a, diasEntre(a.nascimento, R));
    a.nascimento_estimado = 0;
    a.observacoes = OBSERVACOES[a.codigo] ?? null;
    a.motivo_saida = null;
    a.pai_id = null;
    a.mae_id = null;
  }
  for (const [filho, pai, mae] of GENEALOGIA) {
    porCodigo.get(filho).pai_id = porCodigo.get(pai).id;
    porCodigo.get(filho).mae_id = porCodigo.get(mae).id;
  }
}

export function gerarDadosDemo(dataReferencia) {
  if (!dataValida(dataReferencia)) {
    throw new Error(`gerarDadosDemo: data de referência inválida (${dataReferencia}); use AAAA-MM-DD.`);
  }
  const R = dataReferencia;
  const dia = (n) => somarDias(R, n);
  const sorteio = criarSorteio(SEMENTE);
  const entre = (a, b) => a + sorteio() * (b - a);
  const inteiroEntre = (a, b) => Math.floor(entre(a, b + 1));
  const escolher = (lista) => lista[Math.floor(sorteio() * lista.length)];

  const fazenda = {
    id: 1,
    nome: "Fazenda Horizonte",
    municipio: "Campo Verde",
    uf: "MS",
    area_ha: 850,
    ficticio: 1,
    data_referencia: R,
  };

  // Capacidade e área (Parte 4) são fixas: não usam o sorteio, então nada da Parte 2 muda.
  const local = (id, nome, tipo, capacidade, area_ha, observacoes) => ({ id, nome, tipo, capacidade, area_ha, status: "ativo", observacoes });
  const locais = [
    local(LOCAL.pasto1, "Pasto 1 (recria)", "pasto", 30, 120, "Recria de bovinos"),
    local(LOCAL.pasto2, "Pasto 2 (equinos)", "pasto", 12, 60, "Equinos"),
    local(LOCAL.piquete, "Piquete dos ovinos", "piquete", 40, 8, "Ovinos"),
    local(LOCAL.confinamento, "Confinamento", "confinamento", 20, 2.5, "Terminação de bovinos"),
    local(LOCAL.curral, "Curral de manejo", "curral", 50, 0.5, "Pesagem e manejo"),
    local(LOCAL.galpao, "Galpão/depósito", "deposito", null, null, "Ração, suplemento e insumos"),
  ];

  // Cada lote é formado no dia em que os primeiros animais dele chegaram.
  const RESPONSAVEL = "João (capataz)";
  const lote = (id, nome, especie, objetivo, formacao, local_id) =>
    ({ id, nome, especie, objetivo, data_formacao: dia(formacao), local_id, responsavel: RESPONSAVEL, observacoes: null, status: "ativo" });
  const lotes = [
    lote(LOTE.recria, "Recria bovinos", "bovino", "recria", -120, LOCAL.pasto1),
    lote(LOTE.confinamento, "Confinamento bovinos", "bovino", "confinamento", -100, LOCAL.confinamento),
    lote(LOTE.ovinos, "Ovinos", "ovino", "cria", -110, LOCAL.piquete),
  ];

  // Categoria, status e observações (Parte 6) são fixos: não usam o sorteio.
  const produto = (id, nome, categoria, estoque_minimo) => ({ id, nome, categoria, unidade: "kg", estoque_minimo, status: "ativo", observacoes: null });
  const produtos = [
    produto(PRODUTO.racaoConf, "Ração de confinamento", "racao", 2000),
    produto(PRODUTO.racaoOvi, "Ração ovinos", "racao", 300),
    produto(PRODUTO.suplemento, "Suplemento mineral", "suplemento", 300),
  ];

  // ---- Estoque: entradas (compras) e consumos ligados ao lote ----
  // custo_centavos do consumo (D1) e animais_no_lote são preenchidos no fim, sem sorteio.
  const movs = [];
  const extras = (d) => ({ fornecedor: null, documento: null, responsavel: null, observacao: null, usuario: "demo", registrado_em: `${dia(d)}T12:00:00.000Z` });
  // Parte 7: o fornecedor de cada compra (texto, como na tela de entrada da Parte 6). Não muda nenhum número.
  const FORNECEDOR_PRODUTO = { [PRODUTO.racaoConf]: FORNECEDOR.racao, [PRODUTO.racaoOvi]: FORNECEDOR.racao, [PRODUTO.suplemento]: FORNECEDOR.suplemento };
  const entrada = (produto_id, d, quantidade, custo, descricao) =>
    movs.push({ produto_id, tipo: "entrada", quantidade, custo_unitario_centavos: custo, custo_centavos: quantidade * custo, data: dia(d), lote_id: null, animais_no_lote: null, descricao, ...extras(d), fornecedor: FORNECEDOR_PRODUTO[produto_id] });
  const consumo = (produto_id, d, quantidade, lote_id, descricao) =>
    movs.push({ produto_id, tipo: "consumo", quantidade, custo_unitario_centavos: null, custo_centavos: null, data: dia(d), lote_id, animais_no_lote: null, descricao, ...extras(d) });

  entrada(PRODUTO.racaoOvi, -105, 1000, 210, "Compra de 1.000 kg de ração ovinos");
  entrada(PRODUTO.racaoConf, -100, 6000, 185, "Compra de 6.000 kg de ração de confinamento");
  entrada(PRODUTO.suplemento, -100, 500, 420, "Compra de 500 kg de suplemento mineral");
  entrada(PRODUTO.racaoConf, -50, 6000, 195, "Compra de 6.000 kg de ração de confinamento");
  for (let d = -98; d <= -7; d += 7) {
    consumo(PRODUTO.racaoConf, d, inteiroEntre(62, 68) * 10, LOTE.confinamento, "Consumo semanal do confinamento");
    consumo(PRODUTO.racaoOvi, d, inteiroEntre(38, 46), LOTE.ovinos, "Consumo semanal dos ovinos");
  }
  for (let d = -98; d <= -14; d += 14) {
    consumo(PRODUTO.suplemento, d, 50, LOTE.recria, "Suplemento no cocho da recria");
  }
  const ordemTipo = { entrada: 0, consumo: 1 };
  movs.sort((a, b) => a.data.localeCompare(b.data) || ordemTipo[a.tipo] - ordemTipo[b.tipo] || a.produto_id - b.produto_id);
  const movimentacoes = movs.map((m, i) => ({ id: i + 1, ...m }));
  // D1: custo de cada consumo pelo custo médio móvel do produto (mesma regra da API).
  for (const p of produtos) {
    const doProduto = movimentacoes.filter((m) => m.produto_id === p.id);
    const t = linhaDoTempoEstoque(doProduto.map((m) => ({ id: m.id, data: m.data, tipo: m.tipo, decimos: Math.round(m.quantidade * 10), custoCentavos: m.custo_centavos })));
    if (t.falha) throw new Error(`seed: ${p.nome} sem saldo em ${t.falha.data}`);
    for (const m of doProduto) if (m.tipo === "consumo") m.custo_centavos = t.custos.get(m.id);
  }

  // ---- Financeiro ----
  const lancs = [];
  const lancar = (l) =>
    lancs.push({ movimentacao_id: null, animal_id: null, lote_id: null, origem: "manual", ...l });

  // Cada entrada de estoque gera UMA despesa ligada a ela (spec 13.4). Consumo não gera despesa.
  for (const m of movimentacoes.filter((x) => x.tipo === "entrada")) {
    lancar({
      tipo: "despesa",
      categoria: "Ração e insumos",
      descricao: m.descricao,
      valor_centavos: m.quantidade * m.custo_unitario_centavos,
      data_competencia: m.data,
      origem: "compra_estoque",
      movimentacao_id: m.id,
    });
  }
  const PRECO_GARROTE = 320_000;
  lancar({
    tipo: "despesa",
    categoria: "Compra de animais",
    descricao: "Compra de 10 garrotes (BOI-031 a BOI-040) para o confinamento",
    valor_centavos: 10 * PRECO_GARROTE,
    data_competencia: dia(-75),
    origem: "compra_animais",
    lote_id: LOTE.confinamento,
  });
  const manuais = [
    [-110, "Combustível", "Diesel para trator e caminhonete", 185_000],
    [-95, "Mão de obra", "Folha de pagamento da equipe", 480_000],
    [-90, "Veterinário", "Visita veterinária e exames do rebanho", 120_000],
    [-80, "Combustível", "Diesel para trator e caminhonete", 192_000],
    [-75, "Frete", "Frete dos 10 garrotes", 140_000],
    [-70, "Manutenção", "Conserto de cerca do Pasto 1", 135_000],
    [-65, "Mão de obra", "Folha de pagamento da equipe", 480_000],
    [-50, "Combustível", "Diesel para trator e caminhonete", 178_000],
    [-50, "Frete", "Frete da ração de confinamento", 45_000],
    [-35, "Mão de obra", "Folha de pagamento da equipe", 480_000],
    [-25, "Veterinário", "Atendimento veterinário no confinamento", 85_000],
    [-20, "Combustível", "Diesel para trator e caminhonete", 189_000],
    [-12, "Manutenção", "Troca da boia do bebedouro do confinamento", 62_000],
    [-5, "Mão de obra", "Folha de pagamento da equipe", 480_000],
  ];
  for (const [d, categoria, descricao, valor] of manuais) {
    lancar({ tipo: "despesa", categoria, descricao, valor_centavos: valor, data_competencia: dia(d) });
  }

  // ---- Animais ----
  // Pesagem mensal (a cada 28 dias) por grupo, com o grupo inteiro pesado no mesmo dia: assim a
  // média do mês no gráfico só muda porque os animais ganharam peso, não porque mudou quem subiu
  // na balança. 28 dias é menor que qualquer mês, então nenhum mês fica sem pesagem, qualquer que
  // seja o dia do reset; os dados cobrem ~120 dias, logo cada grupo tem pesagem em 3 ou mais meses.
  const animais = [];
  const pesagens = [];
  const pesar = (animal_id, d, peso_kg) => pesagens.push({ animal_id, data: dia(d), peso_kg });

  function bovino(n, { lote, local, entradaDia, origem, faixaPeso, faixaGmd, idadeDias, datasPesagem }) {
    const id = animais.length + 1;
    animais.push({
      id,
      codigo: codigo("BOI", n),
      especie: "bovino",
      raca: escolher(["Nelore", "Nelore", "Angus x Nelore"]),
      sexo: "M",
      nascimento: dia(-inteiroEntre(...idadeDias)),
      data_entrada: dia(entradaDia),
      origem_entrada: origem,
      status: "ativo",
      data_saida: null,
      lote_id: lote,
      local_id: local,
      compra_lancamento_id: null,
    });
    const peso0 = umaCasa(entre(...faixaPeso));
    const ganho = entre(...faixaGmd);
    for (const d of datasPesagem) {
      const ruido = d === datasPesagem[0] ? 0 : entre(-1.5, 1.5);
      pesar(id, d, umaCasa(peso0 + ganho * (d - datasPesagem[0]) + ruido));
    }
    return id;
  }

  for (let n = 1; n <= 25; n++) {
    bovino(n, {
      lote: LOTE.recria, local: LOCAL.pasto1, entradaDia: -120, origem: "inicial",
      faixaPeso: [220, 300], faixaGmd: [0.5, 0.7], idadeDias: [420, 600], datasPesagem: [-120, -92, -64, -36, -8],
    });
  }
  for (let n = 26; n <= 40; n++) {
    const comprado = n >= 31;
    bovino(n, {
      lote: LOTE.confinamento, local: LOCAL.confinamento,
      entradaDia: comprado ? -75 : -100, origem: comprado ? "compra" : "inicial",
      faixaPeso: [360, 420], faixaGmd: [1.15, 1.45], idadeDias: [640, 800],
      // Os garrotes comprados entram no dia da pesagem do lote e seguem o mesmo calendário.
      datasPesagem: comprado ? [-75, -47, -19] : [-100, -75, -47, -19],
    });
  }

  for (let n = 1; n <= 20; n++) {
    const id = animais.length + 1;
    animais.push({
      id,
      codigo: codigo("OVI", n),
      especie: "ovino",
      raca: escolher(["Santa Inês", "Dorper", "Santa Inês x Dorper"]),
      sexo: n >= 18 ? "M" : "F",
      nascimento: dia(-inteiroEntre(300, 900)),
      data_entrada: dia(-110),
      origem_entrada: "inicial",
      status: "ativo",
      data_saida: null,
      lote_id: LOTE.ovinos,
      local_id: LOCAL.piquete,
      compra_lancamento_id: null,
    });
    const peso0 = umaCasa(entre(25, 40));
    const ganho = entre(0.12, 0.18);
    pesar(id, -110, peso0);
    for (const d of [-84, -58, -33, -8]) pesar(id, d, umaCasa(peso0 + ganho * (d + 110) + entre(-0.5, 0.5)));
  }

  // Equinos: individuais, sem lote, adultos com peso estável (sobe pouco: 0,04 a 0,09 kg/dia).
  // Pesados juntos uma vez por mês; o EQU-003 perdeu as duas últimas e está há 77 dias sem pesar.
  for (let n = 1; n <= 8; n++) {
    const id = animais.length + 1;
    animais.push({
      id,
      codigo: codigo("EQU", n),
      especie: "equino",
      raca: escolher(["Quarto de Milha", "Crioulo", "Mangalarga Marchador"]),
      sexo: n % 2 === 0 ? "F" : "M",
      nascimento: dia(-inteiroEntre(1800, 5000)),
      data_entrada: dia(-inteiroEntre(400, 1100)),
      origem_entrada: "inicial",
      status: "ativo",
      data_saida: null,
      lote_id: null,
      local_id: LOCAL.pasto2,
      compra_lancamento_id: null,
    });
    const peso0 = umaCasa(entre(380, 450));
    const ganho = entre(0.04, 0.09);
    pesar(id, -105, peso0);
    for (const d of n === 3 ? [-77] : [-77, -49, -21]) {
      pesar(id, d, umaCasa(peso0 + ganho * (d + 105) + entre(-0.4, 0.4)));
    }
  }

  // Venda do BOI-040: muda o status (a ficha fica) e gera UMA receita ligada ao animal.
  const vendido = animais.find((a) => a.codigo === "BOI-040");
  vendido.status = "vendido";
  vendido.data_saida = dia(-4);
  const pesoVenda = pesagens.filter((p) => p.animal_id === vendido.id).at(-1).peso_kg;
  const PRECO_KG_VENDA = 1180; // R$ 11,80/kg vivo (fictício)
  lancar({
    tipo: "receita",
    categoria: "Venda de animais",
    descricao: `Venda do BOI-040 (${String(pesoVenda).replace(".", ",")} kg vivo a R$ 11,80/kg)`,
    valor_centavos: Math.round(pesoVenda * PRECO_KG_VENDA),
    data_competencia: vendido.data_saida,
    origem: "venda_animal",
    animal_id: vendido.id,
  });

  lancs.sort((a, b) => a.data_competencia.localeCompare(b.data_competencia));
  const fornecedorDaMov = new Map(movimentacoes.map((m) => [m.id, m.fornecedor]));
  const lancamentos = lancs.map((l, i) => ({
    id: i + 1,
    tipo: l.tipo,
    categoria: l.categoria,
    descricao: l.descricao,
    valor_centavos: l.valor_centavos,
    data_competencia: l.data_competencia,
    origem: l.origem,
    movimentacao_id: l.movimentacao_id,
    animal_id: l.animal_id,
    lote_id: l.lote_id,
    entrada_id: l.origem === "compra_animais" ? ENTRADA_GARROTES : null,
    // Parte 7: tudo do seed já foi pago/recebido na própria data; a contraparte é fictícia.
    status: "pago",
    data_pagamento: l.data_competencia,
    forma_pagamento: l.origem === "venda_animal" ? "transferencia" : l.categoria === "Mão de obra" ? "transferencia" : l.origem === "manual" ? "pix" : "boleto",
    contraparte:
      l.origem === "compra_estoque"
        ? fornecedorDaMov.get(l.movimentacao_id)
        : l.origem === "compra_animais"
          ? FORNECEDOR.garrotes
          : l.origem === "venda_animal"
            ? COMPRADOR_BOI_040
            : (CONTRAPARTE_CATEGORIA[l.categoria] ?? null),
    observacao: null,
    venda_id: l.origem === "venda_animal" ? VENDA_BOI_040 : null,
    usuario: "demo",
    registrado_em: `${l.data_competencia}T12:00:00.000Z`,
  }));
  // Acerto da demo (30/11, pedido do usuário): sem outras receitas, o resultado de 30 dias
  // abria negativo e passava a ideia de prejuízo. Entram receitas manuais comuns numa fazenda
  // (arrendamento de pasto e venda de esterco), com ids NO FIM da lista: nenhum id antigo muda.
  // O teste parte2-igual tira exatamente estas linhas e confere que o resto ficou igual.
  const receitasExtras = [
    [-100, "Outras receitas", "Arrendamento de pasto (vizinho, fictício)", 450_000, "Sítio Boa Vista (fictício)"],
    [-70, "Outras receitas", "Arrendamento de pasto (vizinho, fictício)", 450_000, "Sítio Boa Vista (fictício)"],
    [-40, "Outras receitas", "Arrendamento de pasto (vizinho, fictício)", 450_000, "Sítio Boa Vista (fictício)"],
    [-18, "Venda de produtos", "Venda de esterco curtido", 135_000, "Horta Campo Verde (fictícia)"],
    [-10, "Outras receitas", "Arrendamento de pasto (vizinho, fictício)", 450_000, "Sítio Boa Vista (fictício)"],
  ];
  for (const [d, categoria, descricao, valor, contraparte] of receitasExtras) {
    lancamentos.push({
      id: lancamentos.length + 1,
      tipo: "receita",
      categoria,
      descricao,
      valor_centavos: valor,
      data_competencia: dia(d),
      origem: "manual",
      movimentacao_id: null,
      animal_id: null,
      lote_id: null,
      entrada_id: null,
      status: "pago",
      data_pagamento: dia(d),
      forma_pagamento: "pix",
      contraparte,
      observacao: null,
      venda_id: null,
      usuario: "demo",
      registrado_em: `${dia(d)}T12:00:00.000Z`,
    });
  }
  const compraGarrotes = lancamentos.find((l) => l.origem === "compra_animais");
  const garrotes = animais.filter((a) => a.origem_entrada === "compra");
  // Parte 5: a compra que já existia vira UMA entrada, ligada à mesma despesa. Rateio exato
  // (3.200.000 / 10 = 320.000 cada): nenhum valor muda. Sem sorteio.
  const custos = ratear(compraGarrotes.valor_centavos, garrotes.length);
  garrotes.forEach((a, i) => {
    a.compra_lancamento_id = compraGarrotes.id;
    a.entrada_id = ENTRADA_GARROTES;
    a.custo_aquisicao_centavos = custos[i];
  });
  for (const a of animais) {
    if (a.origem_entrada === "compra") continue;
    a.entrada_id = null;
    a.custo_aquisicao_centavos = null;
  }
  const entradas = [
    {
      id: ENTRADA_GARROTES,
      tipo: "compra",
      data: compraGarrotes.data_competencia,
      especie: "bovino",
      lote_id: LOTE.confinamento,
      // Chegaram no Curral de manejo (quarentena) e foram para o Confinamento no dia seguinte.
      local_id: LOCAL.curral,
      fornecedor: "Fazenda Santa Rita (fictícia)",
      responsavel: RESPONSAVEL,
      documento: null,
      observacoes: null,
      valor_total_centavos: compraGarrotes.valor_centavos,
      usuario: "demo",
      registrado_em: `${compraGarrotes.data_competencia}T12:00:00.000Z`,
    },
  ];

  // Campos de cadastro da Parte 3 (brinco, nome, categoria, genealogia...). Vêm DEPOIS de todo
  // o sorteio e não chamam sorteio(): pesos, valores e alertas da Parte 2 ficam idênticos.
  completarCadastro(animais, R);

  const entradaDe = new Map(animais.map((a) => [a.id, a.data_entrada]));
  // Parte 5: campos da spec 7.1. As do manejo são do tipo "acompanhamento"; valores e datas não mudam.
  const pesagensComId = pesagens.map((p, i) => ({
    id: i + 1,
    ...p,
    tipo: p.data === entradaDe.get(p.animal_id) ? "entrada" : "acompanhamento",
    equipamento: null,
    responsavel: null,
    observacao: null,
    origem_dado: "manual",
    usuario: "demo",
    registrado_em: `${p.data}T12:00:00.000Z`,
    discrepancia_confirmada: 0,
    anulada_em: null,
    anulada_motivo: null,
    anulada_por: null,
  }));

  // ---- Movimentações de animal (Parte 4) ----
  // Os garrotes comprados chegam no Curral de manejo e vão para o Confinamento no dia
  // seguinte. Terminam onde já estavam (lote e local do animal = destino), então nenhum
  // número das Partes 2 e 3 muda. Sem sorteio.
  const movimentacoesAnimal = animais
    .filter((a) => a.origem_entrada === "compra")
    .map((a, i) => {
      const data = somarDias(a.data_entrada, 1);
      return {
        id: i + 1,
        animal_id: a.id,
        data,
        lote_origem_id: a.lote_id,
        local_origem_id: LOCAL.curral,
        lote_destino_id: a.lote_id,
        local_destino_id: a.local_id,
        motivo: "Fim da quarentena no curral de manejo",
        usuario: "demo",
        registrado_em: `${data}T12:00:00.000Z`,
      };
    });

  // ---- Consumo: quantos animais o lote tinha no dia (D3), pelo histórico de movimentações ----
  const movsPorAnimal = new Map(animais.map((a) => [a.id, movimentacoesAnimal.filter((m) => m.animal_id === a.id)]));
  for (const m of movimentacoes.filter((x) => x.tipo === "consumo")) {
    m.animais_no_lote = animais.filter((a) => {
      const ms = movsPorAnimal.get(a.id);
      return loteNoDia({ ...a, lote_inicial: ms[0]?.lote_origem_id ?? a.lote_id }, ms, m.data) === m.lote_id;
    }).length;
    if (m.animais_no_lote === 0) throw new Error(`seed: consumo ${m.id} num lote vazio`);
  }

  // ---- Alertas: os de estoque e de pesagem saem dos próprios dados ----
  // Estoque mínimo: mesma regra automática da API (Parte 6): abaixo do mínimo = um alerta aberto.
  const alertas = [];
  const alertar = (a) =>
    alertas.push({ id: alertas.length + 1, data_prevista: null, produto_id: null, animal_id: null, lote_id: null, evento_sanitario_id: null, evento_reprodutivo_id: null, tarefa_id: null, chave: null, atualizado_em: null, atualizado_por: null, ...a });

  for (const p of produtos) {
    const t = linhaDoTempoEstoque(
      movimentacoes.filter((m) => m.produto_id === p.id).map((m) => ({ id: m.id, data: m.data, tipo: m.tipo, decimos: Math.round(m.quantidade * 10), custoCentavos: m.custo_centavos })),
      Math.round(p.estoque_minimo * 10),
    );
    if (t.abaixoDesde) {
      alertar({ tipo: "estoque_minimo", titulo: tituloEstoqueMinimo(p.nome, t.saldoDecimos / 10, p.estoque_minimo, p.unidade), status: "novo", criado_em: t.abaixoDesde, produto_id: p.id });
    }
  }

  alertar({
    tipo: "vacina",
    titulo: "Vacina aftosa do lote Recria bovinos",
    status: "novo",
    data_prevista: dia(5),
    criado_em: dia(-2),
    lote_id: LOTE.recria,
  });
  alertar({
    tipo: "vermifugacao",
    titulo: "Vermifugação do lote Ovinos",
    status: "visto",
    data_prevista: dia(10),
    criado_em: dia(-6),
    lote_id: LOTE.ovinos,
  });
  const limite = dia(-60);
  for (const a of animais.filter((x) => x.status === "ativo")) {
    const ultima = pesagensComId.filter((p) => p.animal_id === a.id).map((p) => p.data).sort().at(-1);
    if (ultima < limite) {
      alertar({
        tipo: "sem_pesagem",
        titulo: `${a.codigo} sem pesagem há mais de 60 dias`,
        status: "novo",
        criado_em: somarDias(ultima, 61),
        animal_id: a.id,
      });
    }
  }
  const ovi007 = animais.find((a) => a.codigo === "OVI-007");
  alertar({
    tipo: "parto",
    titulo: "Previsão de parto da OVI-007",
    status: "novo",
    data_prevista: dia(18),
    criado_em: dia(-30),
    animal_id: ovi007.id,
    lote_id: LOTE.ovinos,
  });

  // ---- Venda do BOI-040 (Parte 7): a receita que já existia vira UMA venda, por kg, recebida ----
  const receitaVenda = lancamentos.find((l) => l.origem === "venda_animal");
  const vendas = [
    {
      id: VENDA_BOI_040,
      data: vendido.data_saida,
      comprador: COMPRADOR_BOI_040,
      documento: null,
      responsavel: RESPONSAVEL,
      observacoes: null,
      modo_preco: "kg",
      preco_unitario_centavos: PRECO_KG_VENDA,
      valor_total_centavos: receitaVenda.valor_centavos,
      despesas_centavos: 0,
      despesas_descricao: null,
      recebimento: "recebido",
      usuario: "demo",
      registrado_em: `${vendido.data_saida}T12:00:00.000Z`,
    },
  ];
  const vendaAnimais = [{ venda_id: VENDA_BOI_040, animal_id: vendido.id, peso_kg: pesoVenda, valor_centavos: receitaVenda.valor_centavos, despesas_centavos: 0 }];

  const fornecedor = (id, nome, categoria, contato, telefone, observacoes = null) => ({ id, nome, documento: null, contato, telefone, email: null, categoria, observacoes, status: "ativo" });
  const fornecedores = [
    fornecedor(1, FORNECEDOR.garrotes, "animais", "Sr. Ademir", "(67) 90000-0101", "Garrotes Nelore para o confinamento."),
    fornecedor(2, FORNECEDOR.racao, "racao_insumos", "Paula (vendas)", "(67) 90000-0102", "Ração de confinamento e ração ovinos."),
    fornecedor(3, FORNECEDOR.suplemento, "racao_insumos", "Balcão", "(67) 90000-0103"),
    fornecedor(4, FORNECEDOR.veterinario, "servicos", "Dra. Helena", "(67) 90000-0104", "Visitas e exames do rebanho."),
    fornecedor(5, FORNECEDOR.combustivel, "combustivel", "Gerência", "(67) 90000-0105"),
    fornecedor(6, FORNECEDOR.frete, "servicos", "Marcos", "(67) 90000-0106", "Frete de animais e de ração."),
  ];

  // Conferência interna: nada no futuro (exceto prazos de alerta).
  for (const x of [...pesagensComId, ...movimentacoes, ...movimentacoesAnimal]) if (diasEntre(x.data, R) < 0) throw new Error("seed: data futura");

  // ---- Parte 8: equipe, ponto, atividades, manejo sanitário e reprodução (fixos, sem sorteio) ----
  const funcionario = (id, nome, funcao, telefone, perfil, status, admissao, observacoes = null) =>
    ({ id, nome, funcao, telefone, email: null, perfil, status, admissao: dia(admissao), observacoes });
  const funcionarios = [
    funcionario(1, "Marina Alves (fictícia)", "Gerente da fazenda", "(67) 90000-0301", "administrador", "ativo", -900),
    funcionario(2, "João Batista (fictício)", "Capataz", "(67) 90000-0302", "campo", "ativo", -1500, "Responsável pelo manejo diário."),
    funcionario(3, "Pedro Santos (fictício)", "Vaqueiro", "(67) 90000-0303", "campo", "ativo", -400),
    funcionario(4, "Lucas Ferreira (fictício)", "Tratorista", "(67) 90000-0304", "nenhum", "ativo", -300),
    funcionario(5, "Ana Ribeiro (fictícia)", "Auxiliar de manejo", "(67) 90000-0305", "nenhum", "inativo", -700, "Saiu em outubro."),
  ];
  const NOME_RESP = { joao: RESPONSAVEL, pedro: "Pedro (vaqueiro)" };
  const VETERINARIA = "Dra. Helena (fictícia)";

  // Ponto: dias úteis dos últimos 9 dias, e hoje só a entrada do capataz (jornada aberta).
  const ponto = [];
  for (let d = -9; d <= -1; d++) {
    const data = dia(d);
    const semana = new Date(`${data}T12:00:00Z`).getUTCDay();
    if (semana === 0) continue;
    for (const f of [1, 2, 3, 4]) {
      const entrada = `07:${String((f * 3 + (d + 20)) % 15).padStart(2, "0")}`;
      const saida = semana === 6 ? "11:30" : `${16 + (f % 2)}:${String((f * 7 + (d + 20)) % 30).padStart(2, "0")}`;
      ponto.push({ id: ponto.length + 1, funcionario_id: f, data, entrada, saida, observacao: null, usuario: "demo" });
    }
  }
  ponto.push({ id: ponto.length + 1, funcionario_id: 2, data: R, entrada: "07:02", saida: null, observacao: null, usuario: "demo" });

  const tarefa = (id, titulo, tipo, d, hora, responsavel_id, extra = {}) => {
    const data = dia(d);
    const concluida = extra.concluida ?? false;
    return {
      id, titulo, tipo, data, hora, responsavel_id, animal_id: null, lote_id: null, local_id: null, descricao: null,
      status: concluida ? "concluida" : "pendente",
      concluida_em: concluida ? `${data}T18:00:00.000Z` : null,
      concluida_por: concluida ? "demo" : null,
      usuario: "demo", registrado_em: `${dia(d - 2)}T12:00:00.000Z`,
      ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== "concluida")),
    };
  };
  const tarefas = [
    tarefa(1, "Conferir bebedouros do Pasto 1", "manutencao", -3, "08:00", 2, { concluida: true, local_id: LOCAL.pasto1 }),
    tarefa(2, "Pesagem do lote Confinamento bovinos", "pesagem", -1, "07:30", 3, { concluida: true, lote_id: LOTE.confinamento }),
    tarefa(3, "Consertar a cerca do piquete", "manutencao", -2, null, 4, { local_id: LOCAL.piquete, descricao: "Dois mourões quebrados no canto do córrego." }),
    tarefa(4, "Fornecer ração no confinamento", "alimentacao", 0, "07:00", 3, { lote_id: LOTE.confinamento }),
    tarefa(5, "Separar os ovinos para a vermifugação", "sanidade", 9, "08:00", 2, { lote_id: LOTE.ovinos }),
    tarefa(6, "Vacina aftosa do lote Recria bovinos", "sanidade", 5, "07:30", 2, { lote_id: LOTE.recria }),
    tarefa(7, "Limpeza do curral de manejo", "limpeza", 2, null, 3, { local_id: LOCAL.curral }),
  ];

  // Manejo sanitário: custo atribuído ao animal/lote (sem despesa nova, D1 da Parte 8).
  const noLote = (loteId, data) =>
    animais.filter((a) => {
      const ms = movsPorAnimal.get(a.id);
      return a.data_entrada <= data && (a.data_saida === null || a.data_saida > data) && loteNoDia({ ...a, lote_inicial: ms[0]?.lote_origem_id ?? a.lote_id }, ms, data) === loteId;
    }).length;
  const animalPorCodigo = (c) => animais.find((a) => a.codigo === c).id;
  const manejo = (id, d, tipo, produto, alvo, extra = {}) => {
    const data = dia(d);
    const loteId = alvo.lote ?? null;
    const n = loteId ? noLote(loteId, data) : null;
    if (loteId && n === 0) throw new Error(`seed: manejo ${id} num lote vazio`);
    return {
      id, data, tipo, produto, dose: null, unidade_dose: null,
      animal_id: alvo.animal ? animalPorCodigo(alvo.animal) : null, lote_id: loteId, animais_no_lote: n,
      responsavel: RESPONSAVEL, veterinario: null, custo_centavos: 0, movimentacao_id: null, proxima_data: null, observacao: null,
      usuario: "demo", registrado_em: `${data}T12:00:00.000Z`, anulado_em: null, anulado_motivo: null, anulado_por: null,
      ...extra,
    };
  };
  const eventosSanitarios = [
    manejo(1, -25, "vacinacao", "Vacina contra febre aftosa", { lote: LOTE.recria }, { dose: 2, unidade_dose: "ml", veterinario: VETERINARIA, custo_centavos: 7_500, proxima_data: dia(5), observacao: "Reforço: próxima dose no lote todo." }),
    manejo(2, -20, "vermifugacao", "Vermífugo oral", { lote: LOTE.ovinos }, { dose: 5, unidade_dose: "ml", custo_centavos: 4_000, proxima_data: dia(10) }),
    manejo(3, -40, "medicamento", "Antibiótico injetável", { animal: "BOI-030" }, { dose: 10, unidade_dose: "ml", veterinario: VETERINARIA, custo_centavos: 4_500, observacao: "Tosse e febre leve; recuperado em 5 dias." }),
    manejo(4, -15, "exame", "Exame de anemia infecciosa equina", { animal: "EQU-002" }, { veterinario: VETERINARIA, custo_centavos: 18_000, observacao: "Resultado negativo." }),
    manejo(5, -10, "consulta", "Avaliação do confinamento", { lote: LOTE.confinamento }, { veterinario: VETERINARIA, responsavel: NOME_RESP.pedro }),
    manejo(6, -5, "vacinacao", "Vacina contra influenza equina", { animal: "EQU-001" }, { dose: 1, unidade_dose: "dose", custo_centavos: 6_500 }),
  ];

  // Reprodução: só registro (sem cálculo). A previsão de parto da OVI-007 é a do alerta de parto.
  const reproducao = (id, femea, tipo, d, extra = {}) => ({
    id, femea_id: animalPorCodigo(femea), macho_id: null, tipo, data: dia(d), resultado: null, previsao_parto: null, filhote_id: null,
    responsavel: RESPONSAVEL, observacao: null, usuario: "demo", registrado_em: `${dia(d)}T12:00:00.000Z`, ...extra,
  });
  const eventosReprodutivos = [
    reproducao(1, "OVI-007", "diagnostico", -30, { resultado: "prenhe", previsao_parto: dia(18), responsavel: VETERINARIA, observacao: "Ultrassom: gestação confirmada." }),
    reproducao(2, "OVI-010", "cobertura", -60, { macho_id: animalPorCodigo("OVI-019"), observacao: "Monta natural." }),
    reproducao(3, "OVI-010", "diagnostico", -20, { resultado: "vazia", responsavel: VETERINARIA }),
    reproducao(4, "OVI-012", "cobertura", -45, { macho_id: animalPorCodigo("OVI-019"), observacao: "Monta natural." }),
    reproducao(5, "OVI-012", "diagnostico", -8, { resultado: "inconclusivo", responsavel: VETERINARIA, observacao: "Repetir o ultrassom em 15 dias." }),
  ];
  for (const al of alertas) {
    if (al.tipo === "vacina") al.evento_sanitario_id = 1;
    if (al.tipo === "vermifugacao") al.evento_sanitario_id = 2;
    if (al.tipo === "parto") al.evento_reprodutivo_id = 1;
  }

  return {
    fazenda,
    locais,
    lotes,
    entradas,
    animais,
    pesagens: pesagensComId,
    produtos,
    movimentacoes,
    lancamentos,
    alertas,
    movimentacoesAnimal,
    vendas,
    vendaAnimais,
    fornecedores,
    funcionarios,
    ponto,
    tarefas,
    eventosSanitarios,
    eventosReprodutivos,
  };
}
