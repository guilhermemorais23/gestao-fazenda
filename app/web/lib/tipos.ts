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
