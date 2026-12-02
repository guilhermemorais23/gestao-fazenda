// Parte 11 (D10): apaga só o banco da fazenda do cliente no computador local, para testar de novo o
// "primeiro acesso" (a API recria a fazenda vazia ao subir). A demonstração não é tocada.
// Uso (na pasta app, com a API parada): npm.cmd run cliente:zerar
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { CAMINHO_CLIENTE_PADRAO, CAMINHO_PADRAO, PASTA_DADOS, caminhoDeResetPermitido, mesmoArquivo } from "../src/db/caminho.mjs";

const recusar = (motivo) => {
  console.error(`[cliente:zerar] recusado: ${motivo}`);
  process.exit(1);
};

if (process.env.FAZENDA_PRODUCAO === "sim") recusar("no servidor (FAZENDA_PRODUCAO=sim) a fazenda do cliente nunca é apagada por script.");

const cru = process.env.DB_PATH_CLIENTE || CAMINHO_CLIENTE_PADRAO;
const caminho = path.resolve(cru);
if (!caminhoDeResetPermitido(cru)) recusar(`${caminho} (só um arquivo .db dentro de ${PASTA_DADOS}).`);
if (mesmoArquivo(caminho, process.env.DB_PATH || CAMINHO_PADRAO)) recusar("esse é o banco da demonstração.");

let apagou = false;
for (const arquivo of [caminho, `${caminho}-journal`, `${caminho}-wal`, `${caminho}-shm`]) {
  if (!existsSync(arquivo)) continue;
  try {
    rmSync(arquivo);
    apagou = true;
  } catch (err) {
    console.error(`[cliente:zerar] não consegui apagar ${arquivo} (${err.code ?? err.message}).`);
    console.error("[cliente:zerar] A API está ligada? Pare o npm.cmd run dev (Ctrl+C) e rode de novo.");
    process.exit(1);
  }
}
console.log(apagou ? `[cliente:zerar] fazenda do cliente apagada: ${caminho}. Ao subir, a API cria a fazenda vazia de novo.` : `[cliente:zerar] nada a apagar: ${caminho} não existe.`);
