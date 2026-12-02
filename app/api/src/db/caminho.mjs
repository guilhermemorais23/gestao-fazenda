// Onde fica o arquivo do banco da demo e o que o reset pode apagar.
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PASTA_DADOS = path.resolve(fileURLToPath(new URL("../../data", import.meta.url)));
export const CAMINHO_PADRAO = path.join(PASTA_DADOS, "fazenda-demo.db");
// Parte 11: a fazenda do cliente (começa vazia), na mesma pasta (o volume no Railway).
export const CAMINHO_CLIENTE_PADRAO = path.join(PASTA_DADOS, "fazenda-cliente.db");

/** Os dois bancos precisam ser arquivos diferentes (sem diferenciar maiúsculas, por causa do Windows). */
export const mesmoArquivo = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

// O reset apaga arquivos: só aceita um .db diretamente dentro de app/api/data/.
export function caminhoDeResetPermitido(caminho) {
  if (typeof caminho !== "string" || caminho === "" || caminho === ":memory:") return false;
  const absoluto = path.resolve(caminho);
  if (path.dirname(absoluto).toLowerCase() !== PASTA_DADOS.toLowerCase()) return false;
  return /^[\w.-]+\.db$/i.test(path.basename(absoluto));
}
