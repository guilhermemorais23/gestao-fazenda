import { mkdirSync } from "node:fs";
import path from "node:path";
import { createApp } from "./app.mjs";
import { sincronizarSenhas } from "./auth.mjs";
import { abrirBanco, VERSAO_ESQUEMA } from "./db/abrir.mjs";
import { CAMINHO_PADRAO, PASTA_DADOS, caminhoDeResetPermitido } from "./db/caminho.mjs";
import { lerConfig } from "./producao.mjs";
import { prepararDemo } from "./seed/aplicar.mjs";
import { hojeLocal } from "./regras.mjs";

// A API fica sempre interna: no servidor (Parte 10) só o Next é exposto.
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT_API ?? 4000);
const DB_PATH = path.resolve(process.env.DB_PATH || CAMINHO_PADRAO);

// Modo servidor (FAZENDA_PRODUCAO=sim): senhas do ambiente, domínio extra, cookie Secure e banco
// protegido. Sem a variável, tudo como no computador local. A mensagem de erro nunca traz senha.
let config;
try {
  config = lerConfig(process.env);
} catch (err) {
  console.error(`[api] ${err.message}`);
  process.exit(1);
}
const { producao, hostsExtras, senhas } = config;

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
  db = abrirBanco(DB_PATH, { producao, recriar: process.env.FAZENDA_RECRIAR_BANCO === "sim" });
  const data = hojeLocal();
  if (prepararDemo(db, data, senhas)) {
    console.log(`[api] banco vazio ou de versão antiga: dados fictícios gerados para ${data} (esquema v${VERSAO_ESQUEMA})`);
  }
  if (producao) {
    const trocados = sincronizarSenhas(db, senhas, new Date().toISOString());
    if (trocados.length > 0) console.log(`[api] senha trocada pelo ambiente: ${trocados.join(", ")}`);
    console.log(`[api] modo servidor; hosts aceitos além dos locais: ${hostsExtras.join(", ") || "nenhum"}`);
  }
  console.log(`[api] banco: ${DB_PATH}`);
} catch (err) {
  console.error(`[api] não consegui abrir o banco ${DB_PATH}: ${err.message}`);
  process.exit(1);
}

// Login obrigatório (Parte 8).
const server = createApp({ db, auth: true, hostsExtras, cookieSeguro: producao }).listen(PORT, HOST, () => {
  console.log(`[api] ouvindo em http://${HOST}:${server.address().port}`);
});

server.on("error", (err) => {
  console.error(`[api] não consegui abrir ${HOST}:${PORT}: ${err.message}`);
  process.exit(1);
});

process.on("exit", () => {
  if (db?.isOpen) db.close();
});

// O Railway pede para parar com SIGTERM: fecha o banco antes de sair.
for (const sinal of ["SIGTERM", "SIGINT"]) {
  process.on(sinal, () => {
    server.close();
    process.exit(0);
  });
}
