import { mkdirSync } from "node:fs";
import path from "node:path";
import { criarServidorDoisModos } from "./modos.mjs";
import { sincronizarSenhas } from "./auth.mjs";
import { abrirBanco, backupAntesDaParte11, VERSAO_ESQUEMA } from "./db/abrir.mjs";
import { CAMINHO_CLIENTE_PADRAO, CAMINHO_PADRAO, PASTA_DADOS, caminhoDeResetPermitido, mesmoArquivo } from "./db/caminho.mjs";
import { lerConfig } from "./producao.mjs";
import { prepararCliente } from "./seed/aplicar.mjs";
import { agendarResetDemo, resetarDemo } from "./demo-reset.mjs";
import { hojeLocal } from "./regras.mjs";

// A API fica sempre interna: no servidor (Parte 10) só o Next é exposto.
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT_API ?? 4000);
// Parte 11: dois bancos que nunca se misturam. DB_PATH = demonstração (o arquivo de sempre);
// DB_PATH_CLIENTE = a fazenda do cliente, que começa vazia.
const CRU_DEMO = process.env.DB_PATH || CAMINHO_PADRAO;
const CRU_CLIENTE = process.env.DB_PATH_CLIENTE || CAMINHO_CLIENTE_PADRAO;
const DB_PATH = path.resolve(CRU_DEMO);
const DB_PATH_CLIENTE = path.resolve(CRU_CLIENTE);

// Modo servidor (FAZENDA_PRODUCAO=sim): senhas do ambiente, domínio extra, cookie Secure e banco
// do cliente protegido. Sem a variável, tudo como no computador local. O erro nunca traz senha.
let config;
try {
  config = lerConfig(process.env);
} catch (err) {
  console.error(`[api] ${err.message}`);
  process.exit(1);
}
const { producao, hostsExtras, senhas } = config;

// abrirBanco recria as tabelas de um banco de versão antiga: só aceita arquivos .db dentro de
// app/api/data, pela mesma regra do reset, para não apagar tabelas de outro SQLite por engano.
for (const [nome, cru, absoluto] of [
  ["DB_PATH", CRU_DEMO, DB_PATH],
  ["DB_PATH_CLIENTE", CRU_CLIENTE, DB_PATH_CLIENTE],
]) {
  if (!caminhoDeResetPermitido(cru)) {
    console.error(`[api] ${nome} recusado: ${absoluto}`);
    console.error(`[api] o banco precisa ser um arquivo .db dentro de ${PASTA_DADOS}`);
    process.exit(1);
  }
}
if (mesmoArquivo(DB_PATH, DB_PATH_CLIENTE)) {
  console.error("[api] DB_PATH (demonstração) e DB_PATH_CLIENTE (fazenda do cliente) precisam ser diferentes.");
  process.exit(1);
}

let dbCliente;
let dbDemo;
try {
  mkdirSync(PASTA_DADOS, { recursive: true });
  const data = hojeLocal();

  // D11: no primeiro deploy da Parte 11, a cópia da demo antiga vem ANTES de qualquer recriação.
  if (producao) {
    const copia = backupAntesDaParte11({ caminhoDemo: DB_PATH, caminhoCliente: DB_PATH_CLIENTE });
    if (copia) console.log(`[api] cópia do banco antigo da demo: ${copia} (se algo cadastrado era do cliente, está nesta cópia)`);
  }

  // Fazenda do cliente: regras da Parte 10 (no servidor, backup e FAZENDA_RECRIAR_BANCO=sim para recriar).
  dbCliente = abrirBanco(DB_PATH_CLIENTE, { producao, recriar: process.env.FAZENDA_RECRIAR_BANCO === "sim" });
  if (prepararCliente(dbCliente, data, senhas)) console.log(`[api] fazenda do cliente criada vazia (esquema v${VERSAO_ESQUEMA})`);
  if (producao) {
    const trocados = sincronizarSenhas(dbCliente, senhas, new Date().toISOString());
    if (trocados.length > 0) console.log(`[api] senha trocada pelo ambiente: ${trocados.join(", ")}`);
    console.log(`[api] modo servidor; hosts aceitos além dos locais: ${hostsExtras.join(", ") || "nenhum"}`);
  }

  // Demonstração: fictícia e regravada todo dia, então é recriada sem pedir (como no local).
  dbDemo = abrirBanco(DB_PATH, { producao: false });
  // A demo não guarda as senhas reais: o login só usa o banco do cliente.
  resetarDemo(dbDemo, data, null);
  agendarResetDemo({ dbDemo, senhas: null });
  console.log(`[api] demonstração regravada para ${data}`);
  console.log(`[api] bancos: cliente ${DB_PATH_CLIENTE}; demonstração ${DB_PATH}`);
} catch (err) {
  console.error(`[api] não consegui abrir os bancos: ${err.message}`);
  if (dbCliente?.isOpen) dbCliente.close();
  if (dbDemo?.isOpen) dbDemo.close();
  process.exit(1);
}

// Login obrigatório (Parte 8); o cookie fazenda_modo escolhe o banco (Parte 11).
const server = criarServidorDoisModos({ dbCliente, dbDemo, hostsExtras, cookieSeguro: producao }).listen(PORT, HOST, () => {
  console.log(`[api] ouvindo em http://${HOST}:${server.address().port}`);
});

server.on("error", (err) => {
  console.error(`[api] não consegui abrir ${HOST}:${PORT}: ${err.message}`);
  process.exit(1);
});

process.on("exit", () => {
  if (dbCliente?.isOpen) dbCliente.close();
  if (dbDemo?.isOpen) dbDemo.close();
});

// O Railway pede para parar com SIGTERM: fecha os bancos antes de sair.
for (const sinal of ["SIGTERM", "SIGINT"]) {
  process.on(sinal, () => {
    server.close();
    process.exit(0);
  });
}
