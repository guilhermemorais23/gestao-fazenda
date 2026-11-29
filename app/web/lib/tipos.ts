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
  ficticio: boolean;
  fazenda: { nome: string; municipio: string; uf: string; areaHa: number } | null;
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
};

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
};

export type ListaAnimais = { total: number; itens: AnimalDaLista[] };

export type CategoriaOpcao = { valor: string; rotulo: string; sexo: Sexo };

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
};

export type PesagemDaFicha = {
  data: string;
  pesoKg: number;
  tipo: string;
  diasDesdeAnterior: number | null;
  ganhoKg: number | null;
  gmdDesdeAnterior: number | null;
};

export type Mudanca = { campo: string; rotulo: string; antes: unknown; depois: unknown };

export type RegistroAuditoria = { dataHora: string; acao: "criado" | "editado"; usuario: string; mudancas: Mudanca[] };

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
  auditoria: RegistroAuditoria[];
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

export type ListaLotes = { total: number; itens: LoteDaLista[] };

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
};

/** GET /api/lotes/:id. */
export type DetalheLote = {
  lote: LoteDaLista;
  animais: AnimalDoLote[];
  resumo: { animais: number; pesoMedioKg: number | null; animaisPesados: number };
  lancamentos: { id: number; data: string; tipo: "receita" | "despesa"; categoria: string; descricao: string; valorCentavos: number; origem: string }[];
  consumo: { totalKg: number; produtos: { produtoId: number; nome: string; kg: number }[] };
  auditoria: RegistroAuditoria[];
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
