// Formato das respostas da API (app/api/src/dashboard.mjs).
// Dinheiro em centavos inteiros, peso e estoque em kg, datas "AAAA-MM-DD".

export type Especie = "bovino" | "ovino" | "equino";
export type Periodo = 30 | 90 | 365;

export type Lote = { id: number; nome: string; especie: Especie };

export type OpcoesFiltro = {
  periodos: { valor: Periodo; rotulo: string; padrao?: boolean }[];
  especies: { valor: Especie; rotulo: string }[];
  lotes: Lote[];
};

export type Produto = {
  id: number;
  nome: string;
  unidade: string;
  saldoKg: number;
  minimoKg: number;
  valorEstimadoCentavos: number;
  abaixoMinimo: boolean;
};

export type PontoPeso = { mes: string; pesoMedioKg: number; pesagens: number };

/** Uma série por lote ("lote-1") ou, para animais sem lote, por espécie ("sem-lote-equino").
 * A API já omite série sem ponto e mês com menos de `minimoPesagens` pesagens. */
export type SeriePeso = {
  chave: string;
  rotulo: string;
  especie: Especie;
  loteId: number | null;
  pontos: PontoPeso[];
};

/** Meses do gráfico de peso ("AAAA-MM"), sempre os últimos 6, inclusive. */
export type JanelaPeso = { meses: number; inicio: string; fim: string };

export type BarraFinanceira = { inicio: string; fim: string; receitasCentavos: number; despesasCentavos: number };

export type Alerta = {
  id: number;
  tipo: string;
  titulo: string;
  status: "novo" | "visto";
  dataPrevista: string | null;
  diasParaPrazo: number | null;
  criadoEm: string;
  loteNome: string | null;
  animalCodigo: string | null;
  produtoNome: string | null;
};

export type Atividade = {
  data: string;
  tipo: string;
  descricao: string;
  especie: Especie | null;
  loteId: number | null;
  loteNome: string | null;
  animalCodigo: string | null;
  quantidade: number | null;
  pesoMedioKg: number | null;
  valorCentavos: number | null;
};

export type Dashboard = {
  /** true para quem não é administrador: os valores em R$ vêm null e a tela esconde o dinheiro. */
  semDinheiro?: boolean;
  ficticio: boolean;
  // Parte 11 (D8): na fazenda do cliente município, UF e área podem vir null.
  fazenda: { nome: string; municipio: string | null; uf: string | null; areaHa: number | null } | null;
  dataReferencia: string | null;
  hoje: string;
  periodo: { dias: number; inicio: string; fim: string };
  filtros: { periodo: number; especie: Especie | null; lote: number | null };
  semResultado: boolean;
  cards: {
    animaisAtivos: { total: number };
    especies: { bovinos: number; ovinos: number; equinos: number };
    confinamento: { total: number };
    pesoMedio: { kg: number | null; animaisPesados: number };
    estoque: { saldoKg: number; valorEstimadoCentavos: number; fazendaToda: boolean; produtos: Produto[] };
    despesas: { valorCentavos: number; fazendaToda: boolean };
    receitas: { valorCentavos: number; fazendaToda: boolean };
    resultado: { valorCentavos: number; negativo: boolean; rotulo: string; fazendaToda: boolean };
  };
  blocos: {
    rebanho: { especie: Especie; rotulo: string; quantidade: number }[];
    /** Não muda com o filtro de período (só com espécie e lote). */
    peso: {
      agrupamento: "mes";
      minimoPesagens: number;
      janela?: JanelaPeso;
      independeDoPeriodo?: boolean;
      series: SeriePeso[];
    };
    financeiro: { agrupamento: "semana" | "mes"; fazendaToda: boolean; barras: BarraFinanceira[] };
    estoqueCritico: { id: number; nome: string; unidade: string; saldoKg: number; minimoKg: number; faltaKg: number }[];
    alertas: Alerta[];
    atividades: Atividade[];
  };
  /** Visão geral nova: KPIs com variação e o financeiro por semana/mês. Pode faltar (API antiga). */
  topo?: TopoDashboard;
};

/** Barra do financeiro do topo ("Sem 1", "dez/26"). */
export type PontoFinanceiroTopo = { rotulo: string; receitasCentavos: number; despesasCentavos: number };

/** variacaoPct: % contra o período anterior; null = sem base para comparar (a pílula some). */
export type TopoDashboard = {
  rebanho: { atual: number; variacaoPct: number | null };
  estoqueKg: { atual: number; variacaoPct: number | null };
  /** null para quem não vê dinheiro (Campo). */
  financeiro: { resultadoCentavos: number; variacaoPct: number | null } | null;
  tarefas: { pendentes: number };
  pesoMedio: { variacaoPct: number | null };
  financeiroSemanal: PontoFinanceiroTopo[];
  financeiroMensal: PontoFinanceiroTopo[];
  receitasTotalCentavos: number | null;
  despesasTotalCentavos: number | null;
};

/** GET /api/busca?q= (busca do cabeçalho). */
export type TipoResultadoBusca = "animal" | "lote" | "produto" | "lancamento";
export type ResultadoBusca = { tipo: TipoResultadoBusca; titulo: string; subtitulo: string; href: string };

// ---------- Animais (Parte 3: app/api/src/animais.mjs) ----------

export type Sexo = "M" | "F";
export type StatusAnimal = "ativo" | "vendido" | "morto" | "baixado";

/** Uma linha de GET /api/animais. */
export type AnimalDaLista = {
  codigo: string;
  brinco: string | null;
  nome: string | null;
  especie: Especie;
  raca: string | null;
  sexo: Sexo;
  categoria: string;
  loteId: number | null;
  loteNome: string | null;
  localId: number | null;
  localNome: string | null;
  status: StatusAnimal;
  dataEntrada: string;
  pesoAtualKg: number | null;
  dataUltimaPesagem: string | null;
  /** GMD da última pesagem válida contra a válida anterior; null sem dado (D6). */
  gmdKgDia: number | null;
};

export type ListaAnimais = { total: number; itens: AnimalDaLista[] };

/** sexo null = categoria criada pelo usuário ("+ Nova categoria"): vale para os dois sexos. */
export type CategoriaOpcao = { valor: string; rotulo: string; sexo: Sexo | null };

/** GET /api/animais/opcoes. */
export type OpcoesAnimais = {
  especies: { valor: Especie; rotulo: string }[];
  sexos: { valor: Sexo; rotulo: string }[];
  categoriasPorEspecie: Record<Especie, CategoriaOpcao[]>;
  origens: { valor: string; rotulo: string }[];
  status: { valor: StatusAnimal; rotulo: string; editavel: boolean }[];
  lotes: Lote[];
  locais: { id: number; nome: string; tipo: string }[];
  proximoCodigo: Record<Especie, string>;
  limites: { brinco: number; nome: number; raca: number; observacoes: number; motivoSaida: number; pesoMaxKg: number; busca: number };
};

export type Parente = { codigo: string; nome: string | null };

export type AnimalDaFicha = {
  codigo: string;
  brinco: string | null;
  nome: string | null;
  especie: Especie;
  raca: string | null;
  sexo: Sexo;
  categoria: string;
  nascimento: string | null;
  nascimentoEstimado: boolean;
  idadeMeses: number | null;
  origem: string;
  origemRotulo: string;
  dataEntrada: string;
  loteId: number | null;
  loteNome: string | null;
  localId: number | null;
  localNome: string | null;
  localTipo: string | null;
  status: StatusAnimal;
  dataSaida: string | null;
  motivoSaida: string | null;
  observacoes: string | null;
  pai: Parente | null;
  mae: Parente | null;
  filhos: { codigo: string; nome: string | null; sexo: Sexo; nascimento: string | null }[];
  /** Evento de entrada (Parte 5): a compra, o nascimento ou a transferência que criou o animal. */
  entrada?: EntradaDoAnimal | null;
  /** Parte 7: a venda do animal (a parte dele no valor). */
  venda?: { id: number; data: string; comprador: string; valorCentavos: number } | null;
};

export type EntradaDoAnimal = {
  id: number;
  tipo: string;
  tipoRotulo: string;
  data: string;
  quantidade: number;
  fornecedor: string | null;
  documento: string | null;
  lancamentoId: number | null;
  valorTotalCentavos: number | null;
};

/** Pesagem da ficha e da lista. Anulada (D3) vem marcada: fica na tabela, sai do gráfico e do GMD. */
export type PesagemDaFicha = {
  id: number;
  data: string;
  pesoKg: number;
  tipo: string;
  tipoRotulo?: string;
  diasDesdeAnterior: number | null;
  ganhoKg: number | null;
  gmdDesdeAnterior: number | null;
  equipamento?: string | null;
  responsavel?: string | null;
  observacao?: string | null;
  usuario?: string | null;
  registradoEm?: string | null;
  discrepanciaConfirmada?: boolean;
  anulada?: boolean;
  anulacao?: { motivo: string; usuario: string; em: string } | null;
};

export type Mudanca = { campo: string; rotulo: string; antes: unknown; depois: unknown };

export type RegistroAuditoria = { dataHora: string; acao: "criado" | "editado" | "anulado"; usuario: string; mudancas: Mudanca[] };

/** Ponta de uma transferência (Parte 4): lote e local de origem ou de destino. */
export type PontaMovimentacao = { loteId: number | null; loteNome: string | null; localId: number | null; localNome: string | null };

/** Linha da aba Movimentações. Transferência (Parte 4) traz origem, destino, motivo e usuário. */
export type MovimentacaoDaFicha = {
  data: string;
  tipo: string;
  texto: string;
  loteNome: string | null;
  localNome: string | null;
  valorCentavos: number | null;
  origem?: PontaMovimentacao;
  destino?: PontaMovimentacao;
  motivo?: string | null;
  usuario?: string;
};

/** GET /api/animais/:codigo. Pesagens da mais antiga para a mais nova; linha do tempo e auditoria ao contrário. */
export type FichaAnimal = {
  animal: AnimalDaFicha;
  pesagens: PesagemDaFicha[];
  pesoAtualKg: number | null;
  gmdUltimo: number | null;
  custoAquisicaoCentavos: number | null;
  movimentacoes: MovimentacaoDaFicha[];
  linhaDoTempo: { data: string; tipo: string; texto: string }[];
  /** Parte 6 (D3). */
  custoAlimentacao: CustoAlimentacaoAnimal;
  /** Parte 7 (spec 13.6). */
  custoConsolidado: CustoConsolidadoAnimal;
  /** Parte 8: manejos do animal (e dos lotes em que estava) e eventos reprodutivos. */
  manejo: Manejo[];
  reproducao: EventoReprodutivo[];
  auditoria: RegistroAuditoria[];
  /** Visual novo da ficha (app/api/src/ficha-extra.mjs). Opcional: API antiga não manda. */
  alimentacao?: AlimentacaoAnimal;
  proximasAcoes?: ProximaAcao[];
};

/** Um fornecimento ao lote em que o animal estava no dia, com a parte dele (estimada). R$ null para o Campo. */
export type FornecimentoDoAnimal = {
  id: number;
  data: string;
  loteId: number;
  loteNome: string;
  produtoId: number;
  produto: string;
  unidade: string;
  quantidadeLote: number;
  animaisNoLote: number;
  quantidadeAnimal: number;
  custoLoteCentavos: number | null;
  custoAnimalCentavos: number | null;
};
export type AlimentacaoAnimal = {
  itens: FornecimentoDoAnimal[];
  totalPorUnidade: { unidade: string; quantidade: number }[];
  custoTotalCentavos: number | null;
  nota: string;
};
export type ProximaAcao = {
  tipo: "manejo" | "parto" | "atividade" | "alerta";
  data: string | null;
  titulo: string;
  alvo: "animal" | "lote";
  atrasada?: boolean;
  manejoId: number | null;
  tarefaId: number | null;
  alertaId: number | null;
};

// ---------- Lotes e locais (Parte 4: app/api/src/lotes.mjs e locais.mjs) ----------

export type StatusLote = "ativo" | "encerrado";
export type StatusLocal = "ativo" | "inativo";

/** Uma linha de GET /api/lotes. Peso médio = média da última pesagem de cada animal ativo. */
export type LoteDaLista = {
  id: number;
  nome: string;
  especie: Especie;
  objetivo: string;
  objetivoRotulo: string;
  dataFormacao: string;
  localId: number | null;
  localNome: string | null;
  responsavel: string | null;
  observacoes: string | null;
  status: StatusLote;
  animais: number;
  pesoMedioKg: number | null;
  animaisPesados: number;
};

/** Linha de GET /api/lotes: GMD médio (último GMD dos ativos) e custo consolidado (null para o Campo). */
export type LoteDaListaCompleta = LoteDaLista & { gmdMedioKgDia: number | null; animaisComGmd: number; custoTotalCentavos: number | null };

export type ListaLotes = { total: number; itens: LoteDaListaCompleta[] };

/** GET /api/lotes/opcoes. Os locais já vêm só os ativos que recebem animal. */
export type OpcoesLotes = {
  especies: { valor: Especie; rotulo: string }[];
  objetivos: { valor: string; rotulo: string }[];
  status: { valor: StatusLote; rotulo: string }[];
  locais: { id: number; nome: string; tipo: string }[];
};

export type AnimalDoLote = {
  codigo: string;
  brinco: string | null;
  nome: string | null;
  sexo: Sexo;
  categoria: string;
  localId: number | null;
  localNome: string | null;
  pesoAtualKg: number | null;
  dataUltimaPesagem: string | null;
  /** Último GMD válido (duas pesagens válidas); null sem isso. */
  gmdUltimo?: number | null;
};

/** GET /api/lotes/:id. */
export type DetalheLote = {
  lote: LoteDaLista;
  animais: AnimalDoLote[];
  resumo: {
    animais: number;
    pesoMedioKg: number | null;
    animaisPesados: number;
    gmdMedioKgDia?: number | null;
    animaisComGmd?: number;
    ultimaPesagem?: { data: string; animais: number } | null;
  };
  lancamentos: { id: number; data: string; tipo: "receita" | "despesa"; categoria: string; descricao: string; valorCentavos: number; origem: string }[];
  consumo: { totalKg: number; produtos: { produtoId: number; nome: string; kg: number }[] };
  /** Parte 6: custo dos fornecimentos ao lote (custo médio móvel de cada consumo, D1). */
  custoAlimentacao: CustoAlimentacaoLote;
  /** Parte 7 (spec 13.6): custo consolidado estimado. */
  custoConsolidado: CustoConsolidadoLote;
  /** Pesagens válidas dos animais que estão hoje no lote, por dia. */
  pesagens: PesagemDoLotePorDia[];
  /** Entradas, transferências (chegada, partida, mudança de local) e saídas, da mais nova à mais antiga. */
  movimentacoes: MovimentacaoDoLote[];
  auditoria: RegistroAuditoria[];
};

export type PesagemDoLotePorDia = { data: string; animais: number; pesoMedioKg: number };

export type MovimentacaoDoLote = {
  tipo: "entrada" | "chegada" | "partida" | "local" | "saida";
  data: string;
  animais: number;
  codigos: string[];
  maisCodigos: number;
  origem: PontaMovimentacao | null;
  destino: PontaMovimentacao | null;
  motivo: string | null;
  usuario: string | null;
  entradaId?: number;
  entradaTipo?: "compra" | "nascimento" | "transferencia";
  statusSaida?: "vendido" | "morto" | "baixado";
};

/** Uma linha de GET /api/locais. */
export type LocalDaLista = {
  id: number;
  nome: string;
  tipo: string;
  tipoRotulo: string;
  recebeAnimal: boolean;
  capacidade: number | null;
  areaHa: number | null;
  status: StatusLocal;
  observacoes: string | null;
  animais: number;
  lotes: { id: number; nome: string }[];
  acimaDaCapacidade: boolean;
};

export type ListaLocais = {
  total: number;
  itens: LocalDaLista[];
  tipos: { valor: string; rotulo: string; recebeAnimal: boolean }[];
  status: { valor: StatusLocal; rotulo: string }[];
};

/** GET /api/locais/:id. */
export type DetalheLocal = { local: LocalDaLista; auditoria: RegistroAuditoria[] };

// ---------- Entrada e pesagem (Parte 5: app/api/src/entradas.mjs e pesagens.mjs) ----------

/** GET /api/entradas/opcoes. */
export type OpcoesEntradas = {
  tipos: { valor: string; rotulo: string }[];
  especies: { valor: Especie; rotulo: string }[];
  sexos: { valor: Sexo; rotulo: string }[];
  categoriasPorEspecie: Record<Especie, CategoriaOpcao[]>;
  lotes: { id: number; nome: string; especie: Especie; localId: number | null }[];
  locais: { id: number; nome: string; tipo: string }[];
  proximoCodigo: Record<Especie, string>;
  limites: { animais: number; pesoMaxKgPorEspecie: Record<Especie, number> } & Record<string, unknown>;
};

/** GET /api/entradas/:id. */
export type DetalheEntrada = {
  id: number;
  tipo: string;
  tipoRotulo: string;
  data: string;
  especie: Especie;
  loteId: number | null;
  loteNome: string | null;
  localId: number | null;
  localNome: string | null;
  fornecedor: string | null;
  responsavel: string | null;
  documento: string | null;
  observacoes: string | null;
  valorTotalCentavos: number | null;
  quantidade: number;
  usuario: string;
  registradoEm: string;
  lancamento: { id: number; descricao: string; categoria: string; valorCentavos: number; dataCompetencia: string } | null;
  animais: {
    codigo: string;
    brinco: string | null;
    nome: string | null;
    sexo: Sexo;
    categoria: string;
    nascimento: string | null;
    status: StatusAnimal;
    custoAquisicaoCentavos: number | null;
    pesoEntradaKg: number | null;
  }[];
};

/** GET /api/pesagens/opcoes. */
export type OpcoesPesagens = {
  hoje: string;
  tipos: { valor: string; rotulo: string }[];
  tipoPadrao: string;
  especies: { valor: Especie; rotulo: string }[];
  periodos: { valor: Periodo; rotulo: string }[];
  lotes: { id: number; nome: string; especie: Especie; animais: number }[];
  limites: { itens: number; pesoMaxKgPorEspecie: Record<Especie, number> } & Record<string, unknown>;
};

export type PesagemDaLista = PesagemDaFicha & {
  codigo: string;
  animalNome: string | null;
  especie: Especie;
  loteId: number | null;
  loteNome: string | null;
  /** Tela nova de Pesagens (podem faltar numa API antiga). */
  brinco?: string | null;
  raca?: string | null;
  animalStatus?: StatusAnimal;
  /** Peso da pesagem válida anterior (base do GMD); null sem base ou na anulada. */
  pesoAnteriorKg?: number | null;
  origemDado?: string;
};

/** GET /api/pesagens. Anuladas vêm marcadas e não entram no resumo. */
export type ListaPesagens = {
  filtros: { periodo: number; especie: Especie | null; lote: number | null; q?: string | null };
  periodo: { dias: number; inicio: string; fim: string };
  total: number;
  truncado: boolean;
  pagina: number;
  paginas: number;
  porPagina: number;
  resumo: {
    pesagens: number;
    animais: number;
    pesoMedioKg: number | null;
    anuladas: number;
    /** Média dos GMD das pesagens válidas do período (só intervalo positivo). */
    gmdMedioKgDia?: number | null;
    pesagensComGmd?: number;
    /** Animais ativos (espécie e lote do filtro) sem pesagem válida há mais de `dias`. */
    semPesagem?: { dias: number; animais: number };
  };
  /** Pesagens de cada espécie com os outros filtros (abas). */
  porEspecie?: Record<Especie, number>;
  itens: PesagemDaLista[];
};

// ---------- Estoque e alimentação (Parte 6: app/api/src/estoque.mjs) ----------

export type UnidadeEstoque = "kg" | "litro" | "unidade";
export type StatusProduto = "ativo" | "inativo";

/** Uma linha de GET /api/estoque. Saldo com uma casa; custo médio = valor em estoque ÷ saldo (D1). */
export type ProdutoDoEstoque = {
  id: number;
  nome: string;
  categoria: string;
  categoriaRotulo: string;
  unidade: UnidadeEstoque;
  estoqueMinimo: number;
  saldo: number;
  valorEstimadoCentavos: number;
  custoMedioCentavos: number | null;
  abaixoMinimo: boolean;
  status: StatusProduto;
  observacoes: string | null;
  movimentacoes: number;
  ultimaMovimentacao: string | null;
};

/** Linha da lista: + consumo médio por dia dos últimos 30 dias e cobertura em dias (null = sem consumo). */
export type ProdutoDaListaEstoque = ProdutoDoEstoque & { consumoMedioDia: number | null; coberturaDias: number | null };

export type ListaEstoque = {
  total: number;
  itens: ProdutoDaListaEstoque[];
  totais: { valorEstimadoCentavos: number; abaixoMinimo: number };
};

/** D2: kg, litro e unidade, sem conversão; "inteira" = só números inteiros (unidade). */
export type UnidadeOpcao = { valor: UnidadeEstoque; rotulo: string; inteira: boolean };

/** GET /api/estoque/opcoes. Produtos e lotes já vêm só os ativos. */
export type OpcoesEstoque = {
  hoje: string;
  categorias: { valor: string; rotulo: string }[];
  unidades: UnidadeOpcao[];
  status: { valor: StatusProduto; rotulo: string }[];
  produtos: { id: number; nome: string; categoria: string; unidade: UnidadeEstoque; saldo: number; custoMedioCentavos: number | null }[];
  lotes: { id: number; nome: string; especie: Especie; dataFormacao: string; animais: number }[];
  limites: Record<string, number>;
};

/** Uma movimentação no histórico do produto (mais nova primeiro). */
export type MovimentacaoEstoque = {
  id: number;
  data: string;
  tipo: "entrada" | "consumo";
  quantidade: number;
  saldoApos: number;
  custoUnitarioCentavos: number | null;
  custoCentavos: number;
  loteId: number | null;
  loteNome: string | null;
  animaisNoLote: number | null;
  fornecedor: string | null;
  documento: string | null;
  responsavel: string | null;
  observacao: string | null;
  descricao: string | null;
  lancamentoId: number | null;
  usuario: string | null;
  registradoEm: string | null;
};

/** GET /api/estoque/produtos/:id. */
export type DetalheProduto = {
  produto: ProdutoDoEstoque & { temMovimentacao: boolean };
  movimentacoes: MovimentacaoEstoque[];
  auditoria: RegistroAuditoria[];
};

export type ConsumoPorProduto = { produtoId: number; nome: string; unidade: UnidadeEstoque; quantidade: number; custoCentavos: number };

/** Detalhe do lote: custo de alimentação de todo o histórico do lote. */
export type CustoAlimentacaoLote = { totalCentavos: number; fornecimentos: number; produtos: ConsumoPorProduto[] };

/** Ficha do animal (D3): parte estimada do animal, rateio por cabeça em cada fornecimento. */
export type CustoAlimentacaoAnimal = {
  estimado: boolean;
  rotulo: string;
  totalCentavos: number;
  fornecimentos: number;
  porLote: { loteId: number; loteNome: string; custoCentavos: number; fornecimentos: number }[];
};

export type Fornecimento = {
  id: number;
  data: string;
  produtoId: number;
  produtoNome: string;
  unidade: UnidadeEstoque;
  quantidade: number;
  /** Custo retorna null para o perfil Campo. */
  custoCentavos: number | null;
  loteId: number;
  loteNome: string;
  animaisNoLote: number;
  responsavel: string | null;
  observacao: string | null;
  usuario: string | null;
  registradoEm: string | null;
};

/** GET /api/alimentacao?periodo=&lote=. Fornecimentos do mais novo para o mais antigo. */
export type ListaAlimentacao = {
  periodo: { dias: number; inicio: string; fim: string };
  filtros: { periodo: number; lote: number | null };
  totalCentavos: number;
  porLote: { loteId: number; loteNome: string; especie: Especie; custoCentavos: number; fornecimentos: number; produtos: ConsumoPorProduto[] }[];
  fornecimentos: Fornecimento[];
};

// ---------- Financeiro, vendas e compras (Parte 7: app/api/src/financeiro.mjs, vendas.mjs e compras.mjs) ----------

export type TipoLancamento = "receita" | "despesa";
export type StatusLancamento = "previsto" | "pendente" | "pago" | "cancelado";
export type OrigemLancamento = "manual" | "compra_animais" | "compra_estoque" | "venda_animal" | "despesa_venda";
export type Opcao = { valor: string; rotulo: string };

export type Lancamento = {
  id: number;
  tipo: TipoLancamento;
  categoria: string;
  descricao: string;
  valorCentavos: number;
  dataCompetencia: string;
  status: StatusLancamento;
  statusRotulo: string;
  dataPagamento: string | null;
  formaPagamento: string | null;
  formaPagamentoRotulo: string | null;
  contraparte: string | null;
  observacao: string | null;
  loteId: number | null;
  loteNome: string | null;
  animalId: number | null;
  animalCodigo: string | null;
  origem: { tipo: OrigemLancamento; rotulo: string; href: string | null };
  automatico: boolean;
  usuario: string;
  registradoEm: string | null;
};

export type CustoDoLoteNaLista = {
  loteId: number;
  loteNome: string;
  especie: Especie;
  status: string;
  animaisAtivos: number;
  aquisicaoCentavos: number;
  alimentacaoCentavos: number;
  sanidadeCentavos: number;
  outrosCentavos: number;
  totalCentavos: number;
  receitaVendasCentavos: number;
};

export type ListaFinanceiro = {
  periodo: { dias: number | null; inicio: string; fim: string; todos: boolean };
  filtros: { periodo: number | "todos"; tipo: string | null; categoria: string | null; status: string | null; origem: string | null };
  resumo: {
    receitasCentavos: number;
    despesasCentavos: number;
    resultadoCentavos: number;
    recebidoCentavos: number;
    pagoCentavos: number;
    lancamentos: number;
    aReceberCentavos: number;
    aPagarCentavos: number;
    emAberto: number;
    rotulo: string;
  };
  porCategoria: { receitas: { categoria: string; valorCentavos: number; lancamentos: number }[]; despesas: { categoria: string; valorCentavos: number; lancamentos: number }[] };
  custosPorLote: CustoDoLoteNaLista[];
  total: number;
  lancamentos: Lancamento[];
};

export type OpcoesFinanceiro = {
  hoje: string;
  categorias: { receita: (Opcao & { manual: boolean })[]; despesa: (Opcao & { manual: boolean })[] };
  status: Opcao[];
  formas: Opcao[];
  origens: Opcao[];
  lotes: { id: number; nome: string; especie: Especie; status: string }[];
  limites: { descricao: number; contraparte: number; observacao: number; valorMaxCentavos: number };
};

export type DetalheLancamento = { lancamento: Lancamento; auditoria: RegistroAuditoria[] };

/** GET /api/financeiro/painel (visual novo): variação, 6 meses, últimas e contas a vencer. */
export type LancamentoCurto = Pick<Lancamento, "id" | "tipo" | "categoria" | "descricao" | "valorCentavos" | "dataCompetencia" | "status">;
export type PainelFinanceiro = {
  hoje: string;
  periodo: { dias: number | null; inicio: string; fim: string; todos: boolean };
  atual: { receitasCentavos: number; despesasCentavos: number; resultadoCentavos: number };
  anterior: { inicio: string; fim: string; receitasCentavos: number; despesasCentavos: number; resultadoCentavos: number } | null;
  variacao: { receitasPct: number | null; despesasPct: number | null; resultadoPct: number | null };
  meses: { inicio: string; fim: string; pontos: { mes: string; receitasCentavos: number; despesasCentavos: number }[] };
  ultimas: LancamentoCurto[];
  aVencer: { total: number; itens: (LancamentoCurto & { dias: number })[] };
  /** O banco não guarda vencimento: a data de competência faz o papel dele. */
  vencimentoPor: "data_competencia";
};

export type CustoConsolidadoAnimal = {
  estimado: true;
  aquisicaoCentavos: number;
  alimentacaoCentavos: number;
  sanidadeCentavos: number;
  outrosCentavos: number;
  totalCentavos: number;
  sanidade: { eventoId: number; data: string; tipo: string; produto: string | null; valorCentavos: number; rateado: boolean }[];
  outros: { lancamentoId: number; data: string; categoria: string; descricao: string; valorCentavos: number; rateado: boolean }[];
  venda: { id: number; data: string; comprador: string; receitaCentavos: number; despesasCentavos: number; resultadoCentavos: number } | null;
  nota: string;
};

export type CustoConsolidadoLote = {
  estimado: true;
  aquisicaoCentavos: number;
  animaisComprados: number;
  alimentacaoCentavos: number;
  sanidadeCentavos: number;
  outrosCentavos: number;
  totalCentavos: number;
  outros: { lancamentoId: number; data: string; categoria: string; descricao: string; valorCentavos: number }[];
  vendas: { animais: number; receitaCentavos: number; despesasCentavos: number };
  nota: string;
};

export type Venda = {
  id: number;
  data: string;
  comprador: string;
  documento: string | null;
  responsavel: string | null;
  observacoes: string | null;
  modoPreco: "total" | "cabeca" | "kg";
  modoPrecoRotulo: string;
  precoUnitarioCentavos: number | null;
  valorTotalCentavos: number;
  despesasCentavos: number;
  despesasDescricao: string | null;
  liquidoCentavos: number;
  recebimento: "pendente" | "recebido";
  quantidade: number;
  pesoTotalKg: number | null;
  animais: { codigo: string; nome: string | null; especie: Especie; loteNome: string | null; pesoKg: number | null; valorCentavos: number; despesasCentavos: number }[];
  receitaLancamentoId: number | null;
  despesaLancamentoId: number | null;
  usuario: string;
  registradoEm: string;
};

export type ListaVendas = {
  total: number;
  totais: { animais: number; valorCentavos: number; despesasCentavos: number; pendenteCentavos: number };
  vendas: Venda[];
};

export type OpcoesVendas = {
  hoje: string;
  animais: { codigo: string; nome: string | null; especie: Especie; loteId: number | null; loteNome: string | null; pesoAtualKg: number | null; dataUltimaPesagem: string | null }[];
  lotes: { id: number; nome: string; especie: Especie }[];
  modos: Opcao[];
  formas: Opcao[];
  limites: { animais: number; comprador: number; documento: number; responsavel: number; observacoes: number; despesasDescricao: number };
};

export type DetalheVenda = { venda: Venda; auditoria: RegistroAuditoria[] };

export type Compra = {
  tipo: "animais" | "estoque";
  id: string;
  data: string;
  descricao: string;
  fornecedor: string | null;
  fornecedorId: number | null;
  documento: string | null;
  valorCentavos: number;
  lancamentoId: number | null;
  status: StatusLancamento | null;
  statusRotulo: string | null;
  href: string;
};

export type Fornecedor = {
  id: number;
  nome: string;
  documento: string | null;
  contato: string | null;
  telefone: string | null;
  email: string | null;
  categoria: string;
  categoriaRotulo: string;
  observacoes: string | null;
  status: "ativo" | "inativo";
};

export type FornecedorDaLista = Fornecedor & { compras: number; comprasCentavos: number; ultimaCompra: string | null };

export type ListaCompras = {
  periodo: { dias: number | null; inicio: string; fim: string; todos: boolean };
  totais: { compras: number; valorCentavos: number; animaisCentavos: number; estoqueCentavos: number };
  porFornecedor: { fornecedor: string; fornecedorId: number | null; compras: number; valorCentavos: number }[];
  compras: Compra[];
  fornecedores: FornecedorDaLista[];
};

export type ListaFornecedores = { total: number; itens: FornecedorDaLista[]; categorias: Opcao[]; limites: Record<string, number> };

export type DetalheFornecedor = {
  fornecedor: Fornecedor;
  compras: Compra[];
  lancamentos: { id: number; tipo: TipoLancamento; categoria: string; descricao: string; valorCentavos: number; data: string; status: StatusLancamento; statusRotulo: string; origem: OrigemLancamento }[];
  totais: { comprasCentavos: number; lancamentosCentavos: number };
  auditoria: RegistroAuditoria[];
  categorias: Opcao[];
  limites: Record<string, number>;
};

// ---------- Parte 8: login, sanidade, reprodução, equipe, atividades, alertas e relatórios ----------

export type Perfil = "administrador" | "campo";
/** nomeDefinido (v1.1.0): já respondeu "Como gostaria de ser chamado?" (API antiga não manda). */
export type Usuario = { login: string; nome: string; perfil: Perfil; funcionarioId: number | null; nomeDefinido?: boolean };
/** Parte 11: "cliente" = a fazenda de quem usa; "demo" = a Fazenda Horizonte de exemplo. */
export type ModoFazenda = "cliente" | "demo";
/** modo: Parte 11 (API antiga não manda: vale "cliente"). */
export type Sessao = { usuario: Usuario; perfis: Opcao[]; login: boolean; modo?: ModoFazenda };

/** Parte 11 (D12): só contagens. Para o perfil Campo as de dinheiro vêm null. */
export type ContagensInicio = {
  animais: number;
  lotes: number;
  pesagens: number;
  produtos: number;
  lancamentos: number | null;
  locais: number;
  manejos: number;
  tarefas: number;
  funcionarios: number | null;
  vendas: number | null;
};
export type Inicio = { modo: ModoFazenda; fazenda: { nome: string; ficticio: boolean } | null; contagens: ContagensInicio };

export type Manejo = {
  id: number;
  data: string;
  tipo: string;
  tipoRotulo: string;
  produto: string | null;
  dose: number | null;
  unidadeDose: string | null;
  animalCodigo: string | null;
  /** Espécie e raça do animal (avatar da lista); null quando o alvo é um lote. */
  animalEspecie?: Especie | null;
  animalRaca?: string | null;
  loteId: number | null;
  loteNome: string | null;
  animaisNoLote: number | null;
  alvo: string;
  responsavel: string | null;
  veterinario: string | null;
  /** Custo retorna null para o perfil Campo. */
  custoCentavos: number | null;
  proximaData: string | null;
  observacao: string | null;
  usuario: string;
  registradoEm: string | null;
  anulado: boolean;
  anuladoEm: string | null;
  anuladoMotivo: string | null;
  anuladoPor: string | null;
  alerta: { id: number; status: StatusAlerta } | null;
};
export type ListaManejos = {
  resumo: { registros: number; vacinacoes: number; custoCentavos: number | null; proximos: number };
  proximos: { id: number; data: string; tipoRotulo: string; produto: string | null; alvo: string }[];
  manejos: Manejo[];
};
export type OpcoesManejo = {
  hoje: string;
  tipos: Opcao[];
  unidades: Opcao[];
  lotes: { id: number; nome: string; especie: string }[];
  limites: Record<string, number>;
  nota: string;
};
export type DetalheManejo = { manejo: Manejo; auditoria: RegistroAuditoria[] };

export type EventoReprodutivo = {
  id: number;
  data: string;
  tipo: string;
  tipoRotulo: string;
  femeaCodigo: string;
  femeaNome: string | null;
  /** Brinco e raça da fêmea (lista da Reprodução: "Brinco:" e avatar). */
  femeaBrinco?: string | null;
  femeaRaca?: string | null;
  especie: string;
  machoCodigo: string | null;
  resultado: string | null;
  resultadoRotulo: string | null;
  previsaoParto: string | null;
  filhoteCodigo: string | null;
  responsavel: string | null;
  observacao: string | null;
  usuario: string;
  registradoEm: string | null;
};
export type ListaReproducao = {
  resumo: { eventos: number; prenhezes: number };
  previstos: { femeaCodigo: string; previsaoParto: string; eventoId: number }[];
  eventos: EventoReprodutivo[];
};
export type AnimalSimples = { codigo: string; nome: string | null; especie: string };
export type OpcoesReproducao = {
  hoje: string;
  tipos: Opcao[];
  resultados: (Opcao & { tipos: string[] })[];
  femeas: AnimalSimples[];
  machos: AnimalSimples[];
  limites: Record<string, number>;
  nota: string;
};

export type Funcionario = {
  id: number;
  nome: string;
  funcao: string;
  telefone: string | null;
  email: string | null;
  perfil: "administrador" | "campo" | "nenhum";
  perfilRotulo: string;
  status: "ativo" | "inativo";
  admissao: string | null;
  observacoes: string | null;
};
export type FuncionarioDaLista = Funcionario & {
  atividadesPendentes: number;
  minutosSemana: number;
  diasSemana: number;
  pontoHoje: { entrada: string; saida: string | null } | null;
};
export type ListaEquipe = {
  hoje: string;
  periodoPonto: { inicio: string; fim: string };
  funcionarios: FuncionarioDaLista[];
  perfis: Opcao[];
  limites: Record<string, number>;
  nota: string;
};
export type RegistroPonto = { id: number; funcionarioId: number; nome: string; data: string; entrada: string; saida: string | null; minutos: number | null; observacao: string | null };
export type Tarefa = {
  id: number;
  titulo: string;
  tipo: string;
  tipoRotulo: string;
  data: string;
  hora: string | null;
  responsavelId: number | null;
  responsavelNome: string | null;
  animalCodigo: string | null;
  loteId: number | null;
  loteNome: string | null;
  localId: number | null;
  localNome: string | null;
  descricao: string | null;
  status: "pendente" | "concluida";
  atrasada: boolean;
  concluidaEm: string | null;
  concluidaPor: string | null;
};
export type DetalheFuncionario = {
  funcionario: Funcionario;
  usuario: { login: string; perfil: Perfil } | null;
  ponto: { inicio: string; fim: string; registros: RegistroPonto[]; minutos: number };
  atividades: Tarefa[];
  auditoria: RegistroAuditoria[];
};
export type ListaAtividades = {
  hoje: string;
  resumo: { pendentes: number; atrasadas: number; hoje: number; concluidas: number };
  atividades: Tarefa[];
};
export type OpcoesAtividades = {
  hoje: string;
  tipos: Opcao[];
  funcionarios: { id: number; nome: string; funcao: string }[];
  lotes: { id: number; nome: string }[];
  locais: { id: number; nome: string }[];
  limites: Record<string, number>;
};

export type StatusAlerta = "novo" | "visto" | "resolvido";
export type AlertaCompleto = {
  id: number;
  tipo: string;
  tipoRotulo: string;
  titulo: string;
  status: StatusAlerta;
  dataPrevista: string | null;
  diasParaPrazo: number | null;
  criadoEm: string;
  loteNome: string | null;
  animalCodigo: string | null;
  produtoNome: string | null;
  automatico: boolean;
  atualizadoEm: string | null;
  atualizadoPor: string | null;
  link: { href: string; rotulo: string } | null;
};
export type ListaAlertasCompleta = {
  hoje: string;
  filtros: { status: string; tipo: string | null };
  contagem: Record<StatusAlerta, number>;
  tipos: Opcao[];
  status: Opcao[];
  regras: { limiteDespesaMesCentavos: number; diasSemPesagem: number };
  alertas: AlertaCompleto[];
};

export type InfoRelatorio = { chave: string; titulo: string; descricao: string; periodo: boolean; dinheiro: boolean };
export type ColunaRelatorio = { chave: string; rotulo: string; tipo: "texto" | "numero" | "moeda" | "data" };
export type Relatorio = InfoRelatorio & {
  periodoEscolhido: number | "todos" | null;
  inicio: string | null;
  fim: string;
  colunas: ColunaRelatorio[];
  linhas: Record<string, string | number | null>[];
  resumo: string[];
};

// ---------- Parte 9: Configurações e integrações ----------

export type Integracao = {
  chave: string;
  titulo: string;
  situacao: "descoberta" | "futuro";
  rotuloSituacao: string;
  descricao: string;
  hoje: string;
  link: { href: string; rotulo: string } | null;
};
export type ItemHistorico = { id: number; dataHora: string; usuario: string; acao: string; acaoRotulo: string; entidade: string; entidadeRotulo: string; registroId: number };
export type Configuracoes = {
  fazenda: { nome: string; municipio: string | null; uf: string | null; areaHa: number | null; dataReferencia: string; ficticio: boolean } | null;
  numeros: { animaisAtivos: number; locais: number; funcionariosAtivos: number; usuarios: number };
  integracoes: Integracao[];
  perfis: Opcao[];
  permissoes: { area: string; administrador: string; campo: string }[];
  regras: { limiteDespesaMesCentavos: number; diasSemPesagem: number };
  sessaoHoras: number;
  historico: ItemHistorico[] | null;
  totalHistorico: number | null;
};
