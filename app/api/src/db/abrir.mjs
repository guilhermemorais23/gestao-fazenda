// Abre o banco SQLite da demo com node:sqlite (embutido no Node 24, sem dependência).
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

// Suba este número sempre que schema.sql mudar: o banco antigo é apagado e recriado.
export const VERSAO_ESQUEMA = 10;

const ESQUEMA = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");

// Garante o esquema atual. Devolve true se (re)criou as tabelas (banco fica vazio).
// Nesta fase só existem dados fictícios; com dado real isto vira migração de verdade.
export function prepararEsquema(db) {
  const versao = db.prepare("PRAGMA user_version").get().user_version;
  if (versao === VERSAO_ESQUEMA) return false;
  if (versao > VERSAO_ESQUEMA) {
    throw new Error(
      `Banco com esquema versão ${versao}, mais nova que a deste código (${VERSAO_ESQUEMA}). Rode "npm.cmd run demo:reset".`,
    );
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

export function bancoVazio(db) {
  return db.prepare("SELECT COUNT(*) AS n FROM fazenda").get().n === 0;
}

// caminho = arquivo .db ou ":memory:" (testes).
export function abrirBanco(caminho) {
  const db = new DatabaseSync(caminho);
  db.exec("PRAGMA foreign_keys = ON");
  prepararEsquema(db);
  return db;
}
