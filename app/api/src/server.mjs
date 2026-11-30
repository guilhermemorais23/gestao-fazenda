import { mkdirSync } from "node:fs";
import path from "node:path";
import { createApp } from "./app.mjs";
import { abrirBanco, VERSAO_ESQUEMA } from "./db/abrir.mjs";
import { CAMINHO_PADRAO, PASTA_DADOS, caminhoDeResetPermitido } from "./db/caminho.mjs";
import { prepararDemo } from "./seed/aplicar.mjs";
import { hojeLocal } from "./regras.mjs";

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT_API ?? 4000);
const DB_PATH = path.resolve(process.env.DB_PATH || CAMINHO_PADRAO);

// abrirBanco recria as tabelas de um banco de versão antiga: só aceita o banco da demo,
// pela mesma regra do reset, para não apagar tabelas de outro SQLite por engano.
if (!caminhoDeResetPermitido(process.env.DB_PATH || CAMINHO_PADRAO)) {
  console.error(`[api] DB_PATH recusado: ${DB_PATH}`);
  console.error(`[api] o banco da demo precisa ser um arquivo .db dentro de ${PASTA_DADOS}`);
  process.exit(1);
}

let db;
try {
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = abrirBanco(DB_PATH);
  const data = hojeLocal();
  if (prepararDemo(db, data)) {
    console.log(`[api] banco vazio ou de versão antiga: dados fictícios gerados para ${data} (esquema v${VERSAO_ESQUEMA})`);
  }
  console.log(`[api] banco: ${DB_PATH}`);
} catch (err) {
  console.error(`[api] não consegui abrir o banco ${DB_PATH}: ${err.message}`);
  process.exit(1);
}

// Login obrigatório (Parte 8).
const server = createApp({ db, auth: true }).listen(PORT, HOST, () => {
  console.log(`[api] ouvindo em http://${HOST}:${PORT}`);
});

server.on("error", (err) => {
  console.error(`[api] não consegui abrir ${HOST}:${PORT}: ${err.message}`);
  process.exit(1);
});

process.on("exit", () => {
  if (db?.isOpen) db.close();
});
