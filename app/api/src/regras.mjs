// Regras puras (sem banco): datas, GMD e validação dos filtros do dashboard.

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
