// Abre o banco SQLite da demo com node:sqlite (embutido no Node 24, sem dependência).
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// Suba este número sempre que schema.sql mudar: o banco antigo é apagado e recriado (no servidor,
// só com backup e FAZENDA_RECRIAR_BANCO=sim; ver prepararEsquema).
export const VERSAO_ESQUEMA = 11;

const ESQUEMA = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");

const doisDigitos = (n) => String(n).padStart(2, "0");

// Servidor (Parte 10): cópia do banco antes de qualquer DROP, na mesma pasta, com data e hora
// locais. Se já existe a do mesmo minuto (reinício seguido), não refaz. Devolve o caminho.
function copiarAntesDeRecriar(db, caminho, agora) {
  const d = agora;
  const marca = `${d.getFullYear()}${doisDigitos(d.getMonth() + 1)}${doisDigitos(d.getDate())}-${doisDigitos(d.getHours())}${doisDigitos(d.getMinutes())}`;
  const destino = path.join(path.dirname(caminho), `${path.basename(caminho, ".db")}-backup-${marca}.db`);
  if (!existsSync(destino)) db.prepare("VACUUM INTO ?").run(destino);
  return destino;
}

const temTabelas = (db) =>
  db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%'").get().n > 0;

// Garante o esquema atual. Devolve true se (re)criou as tabelas (banco fica vazio).
// Local: dados fictícios, o banco de versão antiga é apagado e recriado.
// Servidor (producao): o banco tem dados do cliente. Faz backup e só recria com recriar
// (FAZENDA_RECRIAR_BANCO=sim); sem isso, recusa subir. Banco novo (sem tabelas) é criado normal.
export function prepararEsquema(db, { producao = false, recriar = false, caminho = null, agora = new Date() } = {}) {
  const versao = db.prepare("PRAGMA user_version").get().user_version;
  if (versao === VERSAO_ESQUEMA) return false;
  if (versao > VERSAO_ESQUEMA) {
    throw new Error(
      `Banco com esquema versão ${versao}, mais nova que a deste código (${VERSAO_ESQUEMA}). Rode "npm.cmd run demo:reset".`,
    );
  }
  if (producao && temTabelas(db)) {
    if (!caminho || caminho === ":memory:") throw new Error("Banco do servidor sem arquivo: não dá para fazer a cópia de segurança.");
    const copia = copiarAntesDeRecriar(db, caminho, agora);
    if (!recriar) {
      throw new Error(
        `Banco com esquema versão ${versao} e este código usa a ${VERSAO_ESQUEMA}. Nada foi apagado; cópia salva em ${copia}. ` +
          "Para apagar e recriar a demo, defina FAZENDA_RECRIAR_BANCO=sim, reinicie e depois remova a variável.",
      );
    }
  }
  db.exec("PRAGMA foreign_keys = OFF");
  try {
    db.exec("BEGIN");
    const objetos = db
      .prepare("SELECT type, name FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%'")
      .all();
    for (const { type, name } of objetos) {
      // Nomes vêm do próprio sqlite_master (não do usuário); aspas duplas escapadas.
      db.exec(`DROP ${type === "view" ? "VIEW" : "TABLE"} IF EXISTS "${name.replaceAll('"', '""')}"`);
    }
    db.exec(ESQUEMA);
    db.exec(`PRAGMA user_version = ${VERSAO_ESQUEMA}`);
    db.exec("COMMIT");
  } catch (err) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw err;
  } finally {
    db.exec("PRAGMA foreign_keys = ON");
  }
  return true;
}

// Parte 11 (D11), primeiro deploy: até aqui o único banco era o da demo, e no servidor alguém pode
// ter cadastrado coisa de verdade nele. Se o banco do cliente ainda não existe e a demo tem qualquer
// linha na auditoria, faz uma cópia ANTES de a demo ser recriada/regravada. Devolve o caminho da
// cópia ou null (nada a copiar). Abre a demo só para ler; não cria arquivo que não existe.
export function backupAntesDaParte11({ caminhoDemo, caminhoCliente, agora = new Date() }) {
  if (existsSync(caminhoCliente) || !existsSync(caminhoDemo)) return null;
  const db = new DatabaseSync(caminhoDemo);
  try {
    const temAuditoria = db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'auditoria'").get();
    if (!temAuditoria || db.prepare("SELECT COUNT(*) AS n FROM auditoria").get().n === 0) return null;
    const d = agora;
    const marca = `${d.getFullYear()}${doisDigitos(d.getMonth() + 1)}${doisDigitos(d.getDate())}-${doisDigitos(d.getHours())}${doisDigitos(d.getMinutes())}`;
    const destino = path.join(path.dirname(caminhoDemo), `${path.basename(caminhoDemo, ".db")}-backup-parte11-${marca}.db`);
    if (!existsSync(destino)) db.prepare("VACUUM INTO ?").run(destino);
    return destino;
  } finally {
    db.close();
  }
}

export function bancoVazio(db) {
  return db.prepare("SELECT COUNT(*) AS n FROM fazenda").get().n === 0;
}

// caminho = arquivo .db ou ":memory:" (testes). opcoes = { producao, recriar, agora } (Parte 10).
// v1.1.0: "Como gostaria de ser chamado?" respondido. CREATE IF NOT EXISTS ao abrir qualquer banco:
// é aditiva, não muda a versão do esquema e não apaga nada da fazenda do cliente no servidor.
const SQL_NOME_ESCOLHIDO =
  "CREATE TABLE IF NOT EXISTS nome_escolhido (usuario_id INTEGER PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE, escolhido_em TEXT NOT NULL)";

export function abrirBanco(caminho, opcoes = {}) {
  const db = new DatabaseSync(caminho);
  try {
    db.exec("PRAGMA foreign_keys = ON");
    prepararEsquema(db, { ...opcoes, caminho });
    // v1.1.0: tabela aditiva do nome escolhido (não muda a versão nem apaga nada).
    db.exec(SQL_NOME_ESCOLHIDO);
  } catch (err) {
    db.close();
    throw err;
  }
  return db;
}
