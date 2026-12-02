// Parte 11 (D9): a demonstração volta ao original ao subir a API e quando muda o dia (meia-noite,
// até intervaloMs depois). Sem cron: um setInterval dentro do processo. aplicarSeed é síncrono e
// numa transação só, então nenhum pedido vê a demo pela metade. Só o banco da demo é tocado.
import { gerarDadosDemo } from "./seed/gerar.mjs";
import { aplicarSeed } from "./seed/aplicar.mjs";
import { hojeLocal } from "./regras.mjs";

/** O banco da demo está com a data de outro dia (ou sem data)? */
export const precisaResetar = (dataDoBanco, hoje) => dataDoBanco !== hoje;

const dataDaDemo = (db) => db.prepare("SELECT data_referencia FROM fazenda WHERE id = 1").get()?.data_referencia ?? null;

/** Regrava a demo com o seed da data. Recusa o banco da fazenda do cliente (ficticio = 0). */
export function resetarDemo(dbDemo, data, senhas = null) {
  const f = dbDemo.prepare("SELECT ficticio FROM fazenda WHERE id = 1").get();
  if (f && f.ficticio !== 1) throw new Error("Reset da demo recusado: este é o banco da fazenda do cliente.");
  aplicarSeed(dbDemo, gerarDadosDemo(data), { senhas });
}

/** Confere a cada intervaloMs se o dia mudou e, se mudou, regrava a demo. Devolve o timer (unref). */
export function agendarResetDemo({ dbDemo, senhas = null, hoje = hojeLocal, intervaloMs = 300_000 }) {
  const timer = setInterval(() => {
    try {
      const dia = hoje();
      if (!precisaResetar(dataDaDemo(dbDemo), dia)) return;
      resetarDemo(dbDemo, dia, senhas);
      console.log(`[api] demonstração regravada para ${dia}`);
    } catch (err) {
      console.error(`[api] não consegui regravar a demonstração: ${err.message}`);
    }
  }, intervaloMs);
  timer.unref();
  return timer;
}
