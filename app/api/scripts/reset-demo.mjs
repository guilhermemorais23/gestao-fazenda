// Apaga o banco da demo e recria tudo a partir do seed central, com a data de hoje.
// Uso (na pasta app): npm.cmd run demo:reset
import { rmSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { abrirBanco, VERSAO_ESQUEMA } from "../src/db/abrir.mjs";
import { CAMINHO_CLIENTE_PADRAO, CAMINHO_PADRAO, PASTA_DADOS, caminhoDeResetPermitido, mesmoArquivo } from "../src/db/caminho.mjs";
import { gerarDadosDemo } from "../src/seed/gerar.mjs";
import { aplicarSeed } from "../src/seed/aplicar.mjs";
import { hojeLocal } from "../src/regras.mjs";

const caminho = path.resolve(process.env.DB_PATH || CAMINHO_PADRAO);

if (!caminhoDeResetPermitido(caminho)) {
  console.error(`[demo:reset] recusado: ${caminho}`);
  console.error(`[demo:reset] o reset só apaga um arquivo .db dentro de ${PASTA_DADOS}`);
  process.exit(1);
}

// Parte 11: nunca apaga a fazenda do cliente, nem por engano no DB_PATH, nem no servidor.
if (process.env.FAZENDA_PRODUCAO === "sim") {
  console.error("[demo:reset] recusado no servidor (FAZENDA_PRODUCAO=sim): a API já regrava a demonstração sozinha.");
  process.exit(1);
}
if (mesmoArquivo(caminho, process.env.DB_PATH_CLIENTE || CAMINHO_CLIENTE_PADRAO)) {
  console.error("[demo:reset] recusado: esse é o banco da fazenda do cliente.");
  process.exit(1);
}

mkdirSync(PASTA_DADOS, { recursive: true });

for (const arquivo of [caminho, `${caminho}-journal`, `${caminho}-wal`, `${caminho}-shm`]) {
  if (!existsSync(arquivo)) continue;
  try {
    rmSync(arquivo);
  } catch (err) {
    console.error(`[demo:reset] não consegui apagar ${arquivo} (${err.code ?? err.message}).`);
    console.error("[demo:reset] A API está ligada? Pare o npm.cmd run dev (Ctrl+C) e rode o reset de novo.");
    process.exit(1);
  }
}

const dataReferencia = hojeLocal();
const db = abrirBanco(caminho);
try {
  aplicarSeed(db, gerarDadosDemo(dataReferencia));

  // O resumo é contado no banco gravado, não no gerador.
  const n = (sql, ...p) => db.prepare(sql).get(...p).n;
  const ativos = Object.fromEntries(
    db.prepare("SELECT especie, COUNT(*) AS n FROM animais WHERE status = 'ativo' GROUP BY especie").all().map((r) => [r.especie, r.n]),
  );
  const abaixo = db
    .prepare(`SELECT p.nome FROM produtos p JOIN movimentacoes_estoque m ON m.produto_id = p.id
               GROUP BY p.id HAVING SUM(CASE m.tipo WHEN 'entrada' THEN m.quantidade ELSE -m.quantidade END) < p.estoque_minimo`)
    .all()
    .map((r) => r.nome);
  const f = db.prepare("SELECT * FROM fazenda").get();
  const [a, m, d] = f.data_referencia.split("-");

  console.log(`[demo:reset] ${f.nome} (fictícia) — ${f.municipio}/${f.uf}, ${f.area_ha} ha`);
  console.log(
    `[demo:reset] ${n("SELECT COUNT(*) AS n FROM animais")} animais ` +
      `(${n("SELECT COUNT(*) AS n FROM animais WHERE status = 'ativo'")} ativos: ` +
      `${ativos.bovino ?? 0} bovinos, ${ativos.ovino ?? 0} ovinos, ${ativos.equino ?? 0} equinos; ` +
      `${n("SELECT COUNT(*) AS n FROM animais WHERE status = 'vendido'")} vendido), ` +
      `${n("SELECT COUNT(*) AS n FROM lotes")} lotes, ${n("SELECT COUNT(*) AS n FROM locais")} locais, ` +
      `${n("SELECT COUNT(*) AS n FROM pesagens")} pesagens, ` +
      `${n("SELECT COUNT(*) AS n FROM movimentacoes_animal")} transferências de animal`,
  );
  console.log(
    `[demo:reset] ${n("SELECT COUNT(*) AS n FROM produtos")} produtos, ` +
      `${n("SELECT COUNT(*) AS n FROM movimentacoes_estoque")} movimentações de estoque, ` +
      `${n("SELECT COUNT(*) AS n FROM lancamentos")} lançamentos, ${n("SELECT COUNT(*) AS n FROM alertas")} alertas; ` +
      `abaixo do mínimo: ${abaixo.join(", ") || "nenhum"}`,
  );
  console.log(
    `[demo:reset] cadastro: ${n("SELECT COUNT(*) AS n FROM animais WHERE brinco IS NOT NULL")} com brinco, ` +
      `${n("SELECT COUNT(*) AS n FROM animais WHERE nome IS NOT NULL")} com nome, ` +
      `${n("SELECT COUNT(*) AS n FROM animais WHERE pai_id IS NOT NULL OR mae_id IS NOT NULL")} com pai/mãe; ` +
      `auditoria vazia (${n("SELECT COUNT(*) AS n FROM auditoria")} registros); esquema v${VERSAO_ESQUEMA}`,
  );
  console.log(
    `[demo:reset] financeiro: ${n("SELECT COUNT(*) AS n FROM vendas")} venda(s), ${n("SELECT COUNT(*) AS n FROM fornecedores")} fornecedores, ` +
      `${n("SELECT COUNT(*) AS n FROM lancamentos WHERE status <> 'pago'")} lançamento(s) em aberto`,
  );
  console.log(`[demo:reset] dados gerados para ${d}/${m}/${a} em ${caminho}`);
} catch (err) {
  console.error(`[demo:reset] falhou ao gravar os dados: ${err.message}`);
  process.exitCode = 1;
} finally {
  db.close();
}
