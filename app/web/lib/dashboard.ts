// Cards e blocos do Dashboard "Visão geral" (spec seção 4).
// Parte 1: só títulos e o que cada um vai mostrar; nenhum número.

export type Card = { titulo: string; dica: string };
export type Bloco = { titulo: string; descricao: string };

export const CARDS: Card[] = [
  { titulo: "Animais ativos", dica: "Total de animais ativos na fazenda." },
  { titulo: "Bovinos · Ovinos · Equinos", dica: "Quantidade de animais de cada espécie." },
  { titulo: "Em confinamento", dica: "Animais que estão no confinamento agora." },
  { titulo: "Peso médio atual", dica: "Média da última pesagem de cada animal." },
  { titulo: "Estoque de ração", dica: "Quantidade de ração e suplemento e o valor estimado." },
  { titulo: "Despesas do período", dica: "Soma das despesas lançadas no período." },
  { titulo: "Receitas do período", dica: "Soma das receitas lançadas no período." },
  { titulo: "Resultado simplificado", dica: "Receitas menos despesas do período (resultado simplificado)." },
];

export const BLOCOS: Bloco[] = [
  { titulo: "Rebanho por espécie", descricao: "Gráfico com a distribuição do rebanho entre bovinos, ovinos e equinos." },
  { titulo: "Peso e evolução", descricao: "Gráfico da evolução de peso com as pesagens da demo." },
  { titulo: "Movimentação financeira", descricao: "Entradas e saídas de dinheiro lado a lado no período." },
  { titulo: "Estoque crítico", descricao: "Produtos abaixo do estoque mínimo." },
  {
    titulo: "Agenda e alertas",
    descricao: "Vacinação, vermifugação, manejo, pesagem pendente e previsão de parto.",
  },
  {
    titulo: "Atividades recentes",
    descricao: "Últimas movimentações de animais, pesagens, manejos e lançamentos financeiros.",
  },
];
