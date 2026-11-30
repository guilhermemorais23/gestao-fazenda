// Acerto da demo (30/11): topo do Dashboard = "Semáforo do dia" + manchete (propostas 1 e 2).
// Funções puras, testadas no Node: só leem o que a API do Dashboard já devolve (nada novo na API).
import { moeda, numero, prazo } from "./formato.ts";
import type { Alerta, Dashboard, SeriePeso } from "./tipos.ts";

export type Luz = { chave: "rebanho" | "estoque" | "caixa"; rotulo: string; estado: "ok" | "atencao"; valor: string; frase: string; href: string };
export type Tarefa = { id: number; titulo: string; quando: string; urgente: boolean };

/** Lotes cujo último mês ficou abaixo do mês anterior (só séries com 2 pontos ou mais). */
export function lotesQuePerderamPeso(series: readonly SeriePeso[]): string[] {
  return series.filter((s) => s.pontos.length >= 2 && s.pontos[s.pontos.length - 1].pesoMedioKg < s.pontos[s.pontos.length - 2].pesoMedioKg).map((s) => s.rotulo);
}

/** "R$ 2.983,48" sem quebra de linha entre o "R$" e o número. */
const reais = (centavos: number) => moeda(centavos).replace(/R\$\s/, "R$\u00a0");

const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

export function semaforo(d: Dashboard): Luz[] {
  const c = d.cards;
  const series = d.blocos.peso.series;
  const perderam = lotesQuePerderamPeso(series);
  const comTendencia = series.filter((s) => s.pontos.length >= 2).length;
  const rebanho: Luz = {
    chave: "rebanho",
    rotulo: "Rebanho",
    estado: perderam.length ? "atencao" : "ok",
    valor: plural(c.animaisAtivos.total, "animal", "animais"),
    frase: perderam.length
      ? `${perderam.join(", ")} ${perderam.length === 1 ? "perdeu" : "perderam"} peso no último mês.`
      : comTendencia
        ? "Todos os lotes ganharam peso no último mês."
        : "Ainda sem pesagens para comparar os meses.",
    href: "/pesagens",
  };
  const criticos = d.blocos.estoqueCritico;
  const estoque: Luz = criticos.length
    ? {
        chave: "estoque",
        rotulo: "Estoque",
        estado: "atencao",
        valor: plural(criticos.length, "produto", "produtos"),
        frase: criticos.length === 1 ? `${criticos[0].nome} abaixo do mínimo (faltam ${numero(criticos[0].faltaKg)} ${criticos[0].unidade}).` : `${criticos.map((p) => p.nome).join(", ")} abaixo do mínimo.`,
        href: "/estoque",
      }
    : { chave: "estoque", rotulo: "Estoque", estado: "ok", valor: "Em dia", frase: "Todos os produtos acima do mínimo.", href: "/estoque" };
  const r = c.resultado;
  // Perfil sem dinheiro: o semáforo mostra só Rebanho e Estoque.
  if (d.semDinheiro) return [rebanho, estoque];
  const caixa: Luz = {
    chave: "caixa",
    rotulo: "Caixa",
    estado: r.negativo ? "atencao" : "ok",
    valor: moeda(r.valorCentavos),
    frase: r.negativo
      ? `Despesas acima das receitas nos últimos ${d.periodo.dias} dias.`
      : r.valorCentavos === 0
        ? `Receitas e despesas empatadas nos últimos ${d.periodo.dias} dias.`
        : `Receitas acima das despesas nos últimos ${d.periodo.dias} dias.`,
    href: "/financeiro",
  };
  return [rebanho, estoque, caixa];
}

/** "O que fazer agora": alertas em aberto, os vencidos e sem data primeiro, depois pelo prazo. */
export function oQueFazer(alertas: readonly Alerta[], maximo = 4): Tarefa[] {
  const ordem = (a: Alerta) => (a.diasParaPrazo === null ? -0.5 : a.diasParaPrazo);
  return [...alertas]
    .sort((a, b) => ordem(a) - ordem(b))
    .slice(0, maximo)
    .map((a) => ({ id: a.id, titulo: a.titulo, quando: prazo(a.diasParaPrazo), urgente: a.diasParaPrazo === null || a.diasParaPrazo <= 7 }));
}

/** Uma frase com o principal do período, para ler antes dos números. */
export function manchete(d: Dashboard): string {
  const perderam = lotesQuePerderamPeso(d.blocos.peso.series);
  const temSerie = d.blocos.peso.series.some((s) => s.pontos.length >= 2);
  const peso = !temSerie ? "Ainda faltam pesagens para ver a evolução" : perderam.length ? `${perderam.join(" e ")} ${perderam.length === 1 ? "perdeu" : "perderam"} peso no último mês` : "Os lotes ganharam peso no último mês";
  const r = d.cards.resultado;
  const n0 = d.blocos.estoqueCritico.length;
  if (d.semDinheiro) return `${peso}${n0 ? `; ${plural(n0, "produto está", "produtos estão")} abaixo do estoque mínimo` : ""}.`;
  const caixa = r.negativo ? `as despesas passaram as receitas em ${reais(-r.valorCentavos)}` : r.valorCentavos === 0 ? "o caixa do período ficou empatado" : `o caixa do período fechou positivo em ${reais(r.valorCentavos)}`;
  const n = d.blocos.estoqueCritico.length;
  const estoque = n ? `; ${plural(n, "produto está", "produtos estão")} abaixo do estoque mínimo` : "";
  return `${peso}, e ${caixa}${estoque}.`;
}

/** Rebanho por espécie: no máximo 6 linhas, as maiores primeiro (o card cresce com o número de espécies). */
export const LIMITE_REBANHO = 6;
export function rebanhoVisivel<T extends { quantidade: number }>(itens: readonly T[], limite = LIMITE_REBANHO): T[] {
  return [...itens].sort((a, b) => b.quantidade - a.quantidade).slice(0, limite);
}
