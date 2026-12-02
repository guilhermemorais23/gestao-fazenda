// Produção (Railway, Linux): sobe a API interna (127.0.0.1:PORT_API, padrão 4000) e o Next em
// 0.0.0.0:$PORT (padrão 3000). Se um cair, derruba o outro e sai com código 1 (o Railway reinicia).
// No Windows do computador local, use "npm.cmd run dev".
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORTA = process.env.PORT || "3000";

if (!/^[1-9]\d{0,4}$/.test(PORTA) || Number(PORTA) > 65535) {
  console.error(`[start] PORT inválida: ${JSON.stringify(PORTA).slice(0, 20)}`);
  process.exit(1);
}

const NEXT = createRequire(path.join(RAIZ, "web", "package.json")).resolve("next/dist/bin/next");
const filhos = [];
let encerrando = false;

function encerrarTodos(codigo) {
  if (encerrando) return;
  encerrando = true;
  process.exitCode = codigo;
  for (const f of filhos) if (f.exitCode === null && f.signalCode === null) f.kill("SIGTERM");
  // Quem não parar em 10 s é forçado (o Railway espera pouco mais que isso).
  setTimeout(() => {
    for (const f of filhos) if (f.exitCode === null && f.signalCode === null) f.kill("SIGKILL");
  }, 10_000).unref();
}

// O site não precisa das senhas: só a API recebe SENHA_ADMIN e SENHA_CAMPO.
const { SENHA_ADMIN: _a, SENHA_CAMPO: _c, ...ENV_SEM_SENHAS } = process.env;

function subir(nome, args, cwd, env = process.env) {
  const filho = spawn(process.execPath, args, { cwd, stdio: "inherit", env });
  filho.on("error", (err) => {
    console.error(`[${nome}] não consegui iniciar: ${err.message}`);
    encerrarTodos(1);
  });
  filho.on("exit", (codigo, sinal) => {
    if (!encerrando) {
      console.error(`[${nome}] parou (${codigo ?? sinal}); encerrando o outro processo.`);
      encerrarTodos(1);
    }
  });
  filhos.push(filho);
}

subir("api", ["src/server.mjs"], path.join(RAIZ, "api"));
subir("web", [NEXT, "start", "-H", "0.0.0.0", "-p", PORTA], path.join(RAIZ, "web"), ENV_SEM_SENHAS);
console.log(`[start] site em 0.0.0.0:${PORTA}; API interna em 127.0.0.1:${process.env.PORT_API || 4000}`);

for (const sinal of ["SIGTERM", "SIGINT"]) {
  process.on(sinal, () => encerrarTodos(0));
}
