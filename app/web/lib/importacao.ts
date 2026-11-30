// Importar animais por CSV: leitura do arquivo, conferência de cada linha e o corpo do
// POST /api/animais (o mesmo do "Cadastrar animal"). Funções puras, testadas no Node.
// A conferência aqui só adianta os erros mais comuns; quem decide de verdade é a API.
import { codigoValido, numeroBR } from "./animais.ts";
import { normalizarTexto } from "./listaAnimais.ts";
import type { Especie, OpcoesAnimais, Sexo } from "./tipos.ts";

/** Tamanho máximo do arquivo e de linhas por importação (cada linha é um cadastro). */
export const LIMITE_BYTES = 512 * 1024;
export const LIMITE_LINHAS = 200;

export type ColunaImportacao = { chave: string; obrigatoria: boolean; dica: string };

/** Colunas do modelo, na ordem do formulário de cadastro. */
export const COLUNAS_IMPORTACAO: readonly ColunaImportacao[] = [
  { chave: "especie", obrigatoria: true, dica: "bovino, ovino ou equino" },
  { chave: "sexo", obrigatoria: true, dica: "M ou F" },
  { chave: "categoria", obrigatoria: true, dica: "ex.: garrote, novilha, ovelha, egua" },
  { chave: "origem", obrigatoria: true, dica: "nascimento, transferencia ou outro (compra entra pela Nova entrada)" },
  { chave: "data_entrada", obrigatoria: true, dica: "AAAA-MM-DD ou DD/MM/AAAA" },
  { chave: "local", obrigatoria: true, dica: "nome do local (pasto, piquete, curral...)" },
  { chave: "lote", obrigatoria: false, dica: "nome do lote (vazio = sem lote)" },
  { chave: "brinco", obrigatoria: false, dica: "letras, números e hífen" },
  { chave: "nome", obrigatoria: false, dica: "" },
  { chave: "raca", obrigatoria: false, dica: "" },
  { chave: "nascimento", obrigatoria: false, dica: "AAAA-MM-DD ou DD/MM/AAAA" },
  { chave: "nascimento_estimado", obrigatoria: false, dica: "sim ou não" },
  { chave: "peso_entrada_kg", obrigatoria: false, dica: "ex.: 285,5" },
  { chave: "pai", obrigatoria: false, dica: "código do pai (ex.: BOI-001)" },
  { chave: "mae", obrigatoria: false, dica: "código da mãe" },
  { chave: "observacoes", obrigatoria: false, dica: "" },
];

const CHAVES = COLUNAS_IMPORTACAO.map((c) => c.chave);

// ---------- Leitura do CSV ----------

export type CsvLido = { cabecalho: string[]; linhas: { numero: number; valores: string[] }[]; erro: string | null };

/** Separador do arquivo: ";" (Excel em português) ou ",", pelo que aparece mais na 1ª linha. */
export function separadorDe(primeiraLinha: string): ";" | "," {
  let pv = 0;
  let v = 0;
  let aspas = false;
  for (const c of primeiraLinha) {
    if (c === '"') aspas = !aspas;
    else if (!aspas && c === ";") pv++;
    else if (!aspas && c === ",") v++;
  }
  return v > pv ? "," : ";";
}

/**
 * Lê o texto do CSV (com ou sem BOM, CRLF ou LF, campos entre aspas com "" dentro).
 * Linhas em branco são puladas; `numero` é a linha do arquivo (1 = cabeçalho).
 */
export function lerCsv(texto: string): CsvLido {
  const t = texto.replace(/^﻿/, "");
  const fimPrimeira = t.search(/\r?\n/);
  const sep = separadorDe(fimPrimeira === -1 ? t : t.slice(0, fimPrimeira));
  const registros: { numero: number; valores: string[] }[] = [];
  let campo = "";
  let valores: string[] = [];
  let aspas = false;
  let linha = 1;
  let inicio = 1;
  const fecharRegistro = () => {
    valores.push(campo);
    if (valores.some((x) => x.trim() !== "")) registros.push({ numero: inicio, valores });
    valores = [];
    campo = "";
  };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else {
        if (c === "\n") linha++;
        campo += c;
      }
      continue;
    }
    if (c === '"' && campo === "") aspas = true;
    else if (c === sep) {
      valores.push(campo);
      campo = "";
    } else if (c === "\r" && t[i + 1] === "\n") continue;
    else if (c === "\n" || c === "\r") {
      fecharRegistro();
      linha++;
      inicio = linha;
    } else campo += c;
  }
  if (aspas) return { cabecalho: [], linhas: [], erro: `Aspas sem fechar a partir da linha ${inicio}.` };
  if (campo !== "" || valores.length) fecharRegistro();
  if (!registros.length) return { cabecalho: [], linhas: [], erro: "O arquivo está vazio." };
  const [cab, ...linhas] = registros;
  return { cabecalho: cab.valores.map((x) => x.trim()), linhas, erro: null };
}

/** "Data de entrada" / "data_entrada" / "DATA-ENTRADA" -> "data_entrada"; "Espécie" -> "especie". */
export function chaveDaColuna(nome: string): string {
  const n = normalizarTexto(nome).replace(/[()]/g, "").replace(/[\s-]+/g, "_").replace(/_de_/g, "_");
  const apelidos: Record<string, string> = { peso_entrada: "peso_entrada_kg", peso: "peso_entrada_kg", data: "data_entrada", entrada: "data_entrada", observacao: "observacoes", obs: "observacoes" };
  return Object.hasOwn(apelidos, n) ? apelidos[n] : n;
}

// ---------- Conferência ----------

export type ContextoImportacao = {
  hoje: string;
  especies: readonly Especie[];
  categoriasPorEspecie: OpcoesAnimais["categoriasPorEspecie"];
  lotes: OpcoesAnimais["lotes"];
  locais: OpcoesAnimais["locais"];
  limites: Pick<OpcoesAnimais["limites"], "brinco" | "nome" | "raca" | "observacoes" | "pesoMaxKg">;
};

export type LinhaConferida = {
  numero: number;
  /** Resumo para a prévia. */
  resumo: { especie: string; sexo: string; categoria: string; brinco: string; nome: string; local: string; lote: string };
  /** Corpo do POST /api/animais; null quando a linha tem erro. */
  corpo: Record<string, unknown> | null;
  erros: string[];
};

export type Conferencia = { erroArquivo: string | null; avisos: string[]; linhas: LinhaConferida[] };

const ESPECIE_TEXTO: Record<string, Especie> = {
  bovino: "bovino", bovinos: "bovino", boi: "bovino",
  ovino: "ovino", ovinos: "ovino",
  equino: "equino", equinos: "equino",
};
const SEXO_TEXTO: Record<string, Sexo> = { m: "M", macho: "M", f: "F", femea: "F" };
const ORIGEM_TEXTO: Record<string, string> = { nascimento: "nascimento", transferencia: "transferencia", outro: "outro", outra: "outro" };
const SIM = new Set(["sim", "s", "true", "1", "x", "verdadeiro"]);
const NAO = new Set(["", "nao", "n", "false", "0", "falso"]);

/** "2026-11-05" ou "05/11/2026" -> "2026-11-05"; data que não existe (31/02) -> null. */
export function dataDoCsv(v: string): string | null {
  const t = v.trim();
  let a: string, m: string, d: string;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (iso) [, a, m, d] = iso;
  else if (br) {
    [, d, m, a] = br;
    d = d.padStart(2, "0");
    m = m.padStart(2, "0");
  } else return null;
  const dt = new Date(`${a}-${m}-${d}T00:00:00Z`);
  if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== `${a}-${m}-${d}`) return null;
  return `${a}-${m}-${d}`;
}

const porNomeOuId = <T extends { id: number; nome: string }>(lista: readonly T[], v: string): T | undefined => {
  const n = normalizarTexto(v);
  return lista.find((x) => String(x.id) === v.trim() || normalizarTexto(x.nome) === n);
};

/** Confere cada linha e monta o corpo do cadastro. Brinco repetido no arquivo também é erro. */
export function conferirCsv(lido: CsvLido, ctx: ContextoImportacao): Conferencia {
  if (lido.erro) return { erroArquivo: lido.erro, avisos: [], linhas: [] };
  const chaves = lido.cabecalho.map(chaveDaColuna);
  const faltando = COLUNAS_IMPORTACAO.filter((c) => c.obrigatoria && !chaves.includes(c.chave)).map((c) => c.chave);
  if (faltando.length) {
    return { erroArquivo: `Faltam colunas obrigatórias: ${faltando.join(", ")}. Use o modelo.`, avisos: [], linhas: [] };
  }
  if (!lido.linhas.length) return { erroArquivo: "O arquivo só tem o cabeçalho: nenhum animal para importar.", avisos: [], linhas: [] };
  if (lido.linhas.length > LIMITE_LINHAS) {
    return { erroArquivo: `O arquivo tem ${lido.linhas.length} animais; o limite é ${LIMITE_LINHAS} por vez.`, avisos: [], linhas: [] };
  }
  const ignoradas = lido.cabecalho.filter((_, i) => !CHAVES.includes(chaves[i]) && lido.cabecalho[i] !== "");
  const avisos = ignoradas.length ? [`Colunas ignoradas (não fazem parte do cadastro): ${ignoradas.join(", ")}.`] : [];

  const brincos = new Map<string, number>();
  const linhas = lido.linhas.map(({ numero, valores }) => {
    const v = (k: string) => {
      const i = chaves.indexOf(k);
      return i === -1 ? "" : (valores[i] ?? "").trim();
    };
    const erros: string[] = [];

    const especie = ESPECIE_TEXTO[normalizarTexto(v("especie"))] ?? null;
    if (!especie || !ctx.especies.includes(especie)) erros.push("Espécie: use bovino, ovino ou equino.");
    const sexo = SEXO_TEXTO[normalizarTexto(v("sexo"))] ?? null;
    if (!sexo) erros.push("Sexo: use M ou F.");

    let categoria: string | null = null;
    const catTexto = normalizarTexto(v("categoria"));
    if (!catTexto) erros.push("Categoria: obrigatória.");
    else if (especie) {
      const lista = ctx.categoriasPorEspecie[especie] ?? [];
      const c = lista.find((x) => x.valor === catTexto || normalizarTexto(x.rotulo) === catTexto);
      if (!c) erros.push(`Categoria "${v("categoria")}" não existe para ${especie}.`);
      else if (sexo && c.sexo && c.sexo !== sexo) erros.push(`Categoria ${c.rotulo} não combina com o sexo ${sexo}.`);
      else categoria = c.valor;
    }

    const origemTexto = normalizarTexto(v("origem"));
    const origem = ORIGEM_TEXTO[origemTexto] ?? null;
    if (origemTexto === "compra") erros.push("Origem compra: use a Nova entrada, que também lança a despesa.");
    else if (!origem) erros.push("Origem: use nascimento, transferencia ou outro.");

    const dataEntrada = dataDoCsv(v("data_entrada"));
    if (!dataEntrada) erros.push("Data de entrada: use AAAA-MM-DD ou DD/MM/AAAA.");
    else if (dataEntrada > ctx.hoje) erros.push("Data de entrada no futuro.");

    let nascimento: string | null = null;
    if (v("nascimento")) {
      nascimento = dataDoCsv(v("nascimento"));
      if (!nascimento) erros.push("Nascimento: use AAAA-MM-DD ou DD/MM/AAAA.");
      else if (dataEntrada && nascimento > dataEntrada) erros.push("Nascimento depois da data de entrada.");
    }
    // Nascido na fazenda: a API exige nascimento = data de entrada. Vazio, usa a entrada; diferente, avisa já na prévia.
    if (origem === "nascimento" && dataEntrada) {
      if (!v("nascimento")) nascimento = dataEntrada;
      else if (nascimento && nascimento !== dataEntrada) erros.push("Origem nascimento: o nascimento é a mesma data da entrada.");
    }
    const est = normalizarTexto(v("nascimento_estimado"));
    const nascimentoEstimado = SIM.has(est);
    if (!SIM.has(est) && !NAO.has(est)) erros.push("Nascimento estimado: use sim ou não.");

    let pesoEntradaKg: number | null = null;
    if (v("peso_entrada_kg")) {
      const p = numeroBR(v("peso_entrada_kg"));
      if (typeof p !== "number" || p <= 0 || p > ctx.limites.pesoMaxKg) erros.push(`Peso de entrada: número entre 0 e ${ctx.limites.pesoMaxKg} kg.`);
      else pesoEntradaKg = p;
    }

    let localId: number | null = null;
    const localTexto = v("local");
    if (!localTexto) erros.push("Local: obrigatório.");
    else {
      const l = porNomeOuId(ctx.locais, localTexto);
      if (!l) erros.push(`Local "${localTexto}" não encontrado.`);
      else if (l.tipo === "deposito") erros.push(`Local ${l.nome} é depósito, não recebe animal.`);
      else localId = l.id;
    }

    let loteId: number | null = null;
    const loteTexto = v("lote");
    if (loteTexto) {
      const l = porNomeOuId(ctx.lotes, loteTexto);
      if (!l) erros.push(`Lote "${loteTexto}" não encontrado.`);
      else if (especie && l.especie !== especie) erros.push(`Lote ${l.nome} é de outra espécie.`);
      else loteId = l.id;
    }

    const brinco = v("brinco").toUpperCase();
    if (brinco) {
      if (!/^[A-Z0-9-]+$/.test(brinco)) erros.push("Brinco: só letras, números e hífen.");
      else if (brinco.length > ctx.limites.brinco) erros.push(`Brinco: no máximo ${ctx.limites.brinco} caracteres.`);
      else if (brincos.has(brinco)) erros.push(`Brinco ${brinco} repetido (linha ${brincos.get(brinco)}).`);
      else brincos.set(brinco, numero);
    }
    const tamanho = (k: string, rotulo: string, max: number) => {
      if (v(k).length > max) erros.push(`${rotulo}: no máximo ${max} caracteres.`);
    };
    tamanho("nome", "Nome", ctx.limites.nome);
    tamanho("raca", "Raça", ctx.limites.raca);
    tamanho("observacoes", "Observações", ctx.limites.observacoes);

    const parente = (k: string, rotulo: string) => {
      const c = v(k).toUpperCase();
      if (c && !codigoValido(c)) erros.push(`${rotulo}: use o código do animal (ex.: BOI-001).`);
      return c || null;
    };
    const paiCodigo = parente("pai", "Pai");
    const maeCodigo = parente("mae", "Mãe");

    const vazioNull = (k: string) => v(k) || null;
    const corpo = erros.length
      ? null
      : {
          especie,
          origem,
          dataEntrada,
          localId,
          loteId,
          pesoEntradaKg,
          brinco: brinco || null,
          nome: vazioNull("nome"),
          raca: vazioNull("raca"),
          sexo,
          categoria,
          nascimento,
          nascimentoEstimado,
          paiCodigo,
          maeCodigo,
          observacoes: vazioNull("observacoes"),
        };
    return {
      numero,
      resumo: { especie: v("especie"), sexo: v("sexo"), categoria: v("categoria"), brinco, nome: v("nome"), local: localTexto, lote: loteTexto },
      corpo,
      erros,
    };
  });
  return { erroArquivo: null, avisos, linhas };
}

/** Modelo para baixar: cabeçalho + um exemplo (com o primeiro local que recebe animal). */
export function modeloCsv(localExemplo: string): string {
  const cab = CHAVES.join(";");
  const exemplo = ["bovino", "M", "garrote", "transferencia", "2026-11-02", localExemplo, "", "BR-9001", "", "Nelore", "2025-06-10", "sim", "285,5", "", "", "Veio de outra fazenda do grupo"];
  const esc = (t: string) => (/[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t);
  return `﻿${cab}\r\n${exemplo.map(esc).join(";")}\r\n`;
}

/** Mensagem do erro da API numa linha só (os erros por campo juntos). */
export function mensagemDaApi(erro: string | null, campos?: Record<string, string>): string {
  const lista = campos ? Object.values(campos) : [];
  if (lista.length) return lista.join(" ");
  return erro ?? "Não foi possível cadastrar agora. A API está ligada?";
}
