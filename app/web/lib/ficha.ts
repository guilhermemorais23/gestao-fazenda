// Ficha do animal (visual novo): abas por perfil, ações do menu "Ações", resumo do peso,
// status sanitário, situação reprodutiva e próximas ações. Funções puras, testadas no Node.
import { ABAS_FICHA } from "./animais.ts";
import type { ChaveAba } from "./animais.ts";
import { acoesDoAnimal } from "./listaAnimais.ts";
import type { AcaoAnimal, Perfil } from "./listaAnimais.ts";
import { hrefManejo } from "./manejo.ts";
import type { EventoReprodutivo, Manejo, ProximaAcao, Sexo, StatusAnimal } from "./tipos.ts";

// ---------- Abas ----------

/** Custos (R$) é só do administrador: o Campo nem vê a aba. */
export function abasDoPerfil(perfil: Perfil) {
  return ABAS_FICHA.filter((a) => perfil === "administrador" || a.chave !== "custos");
}

/** Aba da URL que o perfil pode ver; outra coisa (ou Custos para o Campo) volta ao Resumo. */
export function lerAbaDoPerfil(v: unknown, perfil: Perfil): ChaveAba {
  return abasDoPerfil(perfil).find((a) => a.chave === v)?.chave ?? "resumo";
}

// ---------- Menu "Ações" ----------

export type AcaoFicha = { chave: string; rotulo: string; href: string };

/**
 * Registrar nova ação no animal, com ele já escolhido na tela de destino. Mesmas regras do "⋯"
 * da lista (só animal ativo; Vender só administrador) e, para fêmea ativa, o evento reprodutivo.
 */
export function acoesDaFicha(a: { codigo: string; status: StatusAnimal; sexo: Sexo }, perfil: Perfil): AcaoFicha[] {
  const base: AcaoAnimal[] = acoesDoAnimal(a, perfil).filter((x) => x.chave !== "ficha");
  const acoes: AcaoFicha[] = base.map((x) => (x.chave === "manejo" ? { ...x, rotulo: "Registrar manejo sanitário" } : x));
  if (a.status === "ativo" && a.sexo === "F") {
    const i = acoes.findIndex((x) => x.chave === "manejo");
    acoes.splice(i + 1, 0, { chave: "reproducao", rotulo: "Registrar evento reprodutivo", href: `/manejo/reproducao/novo?animal=${encodeURIComponent(a.codigo)}` });
  }
  return acoes;
}

// ---------- Peso ----------

export type ResumoPeso = { inicialKg: number; atualKg: number; ganhoKg: number; dias: number; gmdMedio: number | null };

const diaDe = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/**
 * Faixa de baixo do gráfico: primeira e última pesagem válida, ganho total e o GMD médio do
 * período (ganho ÷ dias, só com intervalo positivo). Recebe as válidas em ordem de data.
 */
export function resumoDoPeso(validas: readonly { data: string; pesoKg: number }[]): ResumoPeso | null {
  if (validas.length === 0) return null;
  const p0 = validas[0];
  const p1 = validas[validas.length - 1];
  const dias = Math.round(diaDe(p1.data) - diaDe(p0.data));
  const ganhoKg = Math.round((p1.pesoKg - p0.pesoKg) * 10) / 10;
  return { inicialKg: p0.pesoKg, atualKg: p1.pesoKg, ganhoKg, dias, gmdMedio: dias > 0 ? (p1.pesoKg - p0.pesoKg) / dias : null };
}

/** Dias entre duas datas ISO (b − a). */
export function diasEntre(a: string, b: string): number {
  return Math.round(diaDe(b) - diaDe(a));
}

/** "hoje", "ontem", "há 5 dias", "em 3 dias". */
export function textoDias(de: string, hoje: string): string {
  const d = diasEntre(de, hoje);
  if (!Number.isFinite(d)) return "";
  if (d === 0) return "hoje";
  if (d === 1) return "ontem";
  if (d === -1) return "amanhã";
  return d > 0 ? `há ${d} dias` : `em ${-d} dias`;
}

/** "+52,0 kg", "−3,5 kg", "0 kg". */
export function textoGanho(kgValor: number): string {
  if (Math.abs(kgValor) < 0.05) return "0 kg";
  const abs = Math.abs(kgValor).toFixed(1).replace(".", ",");
  return `${kgValor > 0 ? "+" : "−"}${abs} kg`;
}

// ---------- Sanidade ----------

export type StatusSanitario = {
  ultimaVacina: Manejo | null;
  ultimaVermifugacao: Manejo | null;
  ultimoTratamento: Manejo | null;
  /** Data do próximo manejo marcado (a mais próxima a partir de hoje), se houver. */
  proximo: { data: string; manejo: Manejo } | null;
  registros: number;
};

/** O mais recente de cada tipo, sem os anulados. Lista da API vem em qualquer ordem. */
export function statusSanitario(manejos: readonly Manejo[], hoje: string): StatusSanitario {
  const validos = manejos.filter((m) => !m.anulado).sort((x, y) => y.data.localeCompare(x.data) || y.id - x.id);
  const ultimo = (tipos: string[]) => validos.find((m) => tipos.includes(m.tipo)) ?? null;
  const futuros = validos.filter((m) => m.proximaData !== null && m.proximaData >= hoje).sort((x, y) => x.proximaData!.localeCompare(y.proximaData!));
  return {
    ultimaVacina: ultimo(["vacinacao"]),
    ultimaVermifugacao: ultimo(["vermifugacao"]),
    ultimoTratamento: ultimo(["medicamento", "procedimento", "ocorrencia"]),
    proximo: futuros.length ? { data: futuros[0].proximaData!, manejo: futuros[0] } : null,
    registros: validos.length,
  };
}

// ---------- Reprodução ----------

export type SituacaoReprodutiva = { texto: string; tom: "verde" | "amarelo" | "neutro"; detalhe: string | null; evento: EventoReprodutivo | null };

/** Só para fêmea: o evento mais recente diz a situação. Sem evento: "Sem registro". */
export function situacaoReprodutiva(eventos: readonly EventoReprodutivo[], codigo: string, hoje: string): SituacaoReprodutiva {
  const dela = eventos.filter((e) => e.femeaCodigo === codigo).sort((x, y) => y.data.localeCompare(x.data) || y.id - x.id);
  const e = dela[0];
  if (!e) return { texto: "Sem registro", tom: "neutro", detalhe: "Nenhum evento reprodutivo registrado.", evento: null };
  if (e.resultado === "prenhe") {
    const futuro = e.previsaoParto !== null && e.previsaoParto >= hoje;
    return { texto: "Prenhe", tom: "verde", detalhe: e.previsaoParto ? `${futuro ? "Parto previsto" : "Parto era previsto"} para ${dataBR(e.previsaoParto)}` : null, evento: e };
  }
  if (e.tipo === "parto") return { texto: "Pariu", tom: "verde", detalhe: `${e.resultadoRotulo ?? "Parto"} em ${dataBR(e.data)}`, evento: e };
  if (e.resultado === "vazia") return { texto: "Vazia", tom: "amarelo", detalhe: `Diagnóstico em ${dataBR(e.data)}`, evento: e };
  return { texto: e.tipoRotulo, tom: "neutro", detalhe: `${e.resultadoRotulo ? `${e.resultadoRotulo} · ` : ""}${dataBR(e.data)}`, evento: e };
}

const dataBR = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "—";
};

// ---------- Próximas ações ----------

/** Tela onde a próxima ação se resolve. */
export function hrefProximaAcao(p: ProximaAcao): string {
  if (p.tipo === "manejo" && p.manejoId !== null) return hrefManejo(p.manejoId);
  if (p.tipo === "parto") return "/manejo/reproducao";
  if (p.tipo === "atividade") return "/manejo/atividades";
  return "/alertas";
}

export const ROTULO_PROXIMA: Record<ProximaAcao["tipo"], string> = {
  manejo: "Manejo",
  parto: "Reprodução",
  atividade: "Atividade",
  alerta: "Alerta",
};
