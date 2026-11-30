// Formatação pt-BR feita à mão (sem Intl): o resultado é o mesmo no Node, no
// servidor do Next e no navegador, e os espaços são espaços comuns.

const MENOS = "−"; // sinal de menos tipográfico (U+2212)
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function milhar(inteiro: number): string {
  return String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Número com até `casas` decimais, vírgula e milhar com ponto; sem ",0" sobrando. */
function decimal(n: number, casas: number): string {
  const fator = 10 ** casas;
  const arred = Math.round(Math.abs(n) * fator);
  const inteiro = Math.floor(arred / fator);
  const frac = arred % fator;
  const sinal = n < 0 && arred > 0 ? MENOS : "";
  const parteFrac = frac ? "," + String(frac).padStart(casas, "0").replace(/0+$/, "") : "";
  return sinal + milhar(inteiro) + parteFrac;
}

export function numero(n: number): string {
  return decimal(n, 0);
}

/** Centavos -> "R$ 12.345,67"; negativo "−R$ 1.234,00". */
/** Centavos -> "R$ 1.234,56". Sem valor (null: perfil sem acesso a dinheiro) -> "—". */
export function moeda(centavos: number | null | undefined): string {
  if (typeof centavos !== "number" || !Number.isFinite(centavos)) return "—";
  const abs = Math.abs(Math.round(centavos));
  const texto = `R$ ${milhar(Math.floor(abs / 100))},${String(abs % 100).padStart(2, "0")}`;
  return centavos < 0 ? MENOS + texto : texto;
}

/** Centavos -> rótulo curto para eixo: "R$ 950", "R$ 25 mil", "R$ 1,5 mi". */
export function moedaCompacta(centavos: number | null | undefined): string {
  if (typeof centavos !== "number" || !Number.isFinite(centavos)) return "—";
  const reais = centavos / 100;
  const abs = Math.abs(reais);
  if (abs >= 1_000_000) return `R$ ${decimal(reais / 1_000_000, 1)} mi`;
  if (abs >= 1_000) return `R$ ${decimal(reais / 1_000, 1)} mil`;
  return `R$ ${decimal(reais, 0)}`;
}

/** Número do eixo de kg (a unidade vai no título): "350", "47,5". */
export function numeroKg(valor: number): string {
  return decimal(valor, 1);
}

/** "412,5 kg", "6.000 kg". */
export function kg(valor: number): string {
  return `${decimal(valor, 1)} kg`;
}

const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2026-12-02" -> "02/12/2026". */
export function data(iso: string): string {
  const m = RE_DATA.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "—";
}

/** "2026-12-02" -> "02/12". */
export function dataCurta(iso: string): string {
  const m = RE_DATA.exec(iso);
  return m ? `${m[3]}/${m[2]}` : "—";
}

/** "2026-11" -> "nov". */
export function mesCurto(anoMes: string): string {
  return MESES[Number(anoMes.slice(5, 7)) - 1] ?? anoMes;
}

/** "2026-11" -> "nov/2026". */
export function mesAno(anoMes: string): string {
  return `${mesCurto(anoMes)}/${anoMes.slice(0, 4)}`;
}

/** Dias até o prazo do alerta, em palavras. */
export function prazo(dias: number | null): string {
  if (dias === null) return "Sem data";
  if (dias === 0) return "Hoje";
  if (dias === 1) return "Amanhã";
  if (dias > 1) return `Em ${dias} dias`;
  if (dias === -1) return "Venceu ontem";
  return `Venceu há ${-dias} dias`;
}

/** Data de hoje no fuso da máquina: "2026-11-29". */
export function hojeLocal(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
