// Sobe a API (:4000) e o site (:3000) juntos. Se uma porta estiver ocupada,
// avisa e sai com codigo 1 sem encerrar o programa que esta usando a porta.
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";

const PORTAS = [3000, 4000];

function tentarOuvir(porta, host) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", (err) => resolve(err.code));
    srv.listen({ port: porta, host, exclusive: true }, () => srv.close(() => resolve(null)));
  });
}

// Sem IPv6 na maquina, ::1 nao existe: trata como livre nesse endereco.
const SEM_ENDERECO = new Set(["EADDRNOTAVAIL", "EAFNOSUPPORT"]);

async function portaLivre(porta) {
  // Confere no 127.0.0.1 (onde a API e o site escutam), no ::1 (quem escuta so em
  // [::1], ex. Node em "localhost", tomaria o localhost:porta) e no endereco padrao.
  for (const host of ["127.0.0.1", "::1", undefined]) {
    const erro = await tentarOuvir(porta, host);
    if (erro && !(host === "::1" && SEM_ENDERECO.has(erro))) return erro;
  }
  return null;
}

for (const porta of PORTAS) {
  const erro = await portaLivre(porta);
  if (erro) {
    console.error(`Porta ${porta} ocupada por outro programa — feche-o ou avise (${erro})`);
    process.exit(1);
  }
}

const filhos = [];
let encerrando = false;

function prefixar(stream, prefixo, destino) {
  let resto = "";
  stream.setEncoding("utf8");
  stream.on("data", (pedaco) => {
    const linhas = (resto + pedaco).split(/\r?\n/);
    resto = linhas.pop();
    for (const linha of linhas) destino.write(`${prefixo} ${linha}\n`);
  });
  stream.on("end", () => {
    if (resto) destino.write(`${prefixo} ${resto}\n`);
  });
}

function encerrarTodos(codigo) {
  if (encerrando) return;
  encerrando = true;
  for (const filho of filhos) {
    if (filho.exitCode !== null) continue;
    if (process.platform === "win32") {
      // shell:true cria um cmd.exe; /T encerra a arvore que este script abriu.
      spawnSync("taskkill", ["/pid", String(filho.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      filho.kill("SIGTERM");
    }
  }
  process.exitCode = codigo;
}

function subir(nome) {
  const filho = spawn(`npm run dev -w ${nome}`, {
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, FORCE_COLOR: "1", NEXT_TELEMETRY_DISABLED: "1" },
  });
  prefixar(filho.stdout, `[${nome}]`, process.stdout);
  prefixar(filho.stderr, `[${nome}]`, process.stderr);
  filho.on("error", (err) => {
    console.error(`[${nome}] não consegui iniciar: ${err.message}`);
    encerrarTodos(1);
  });
  filho.on("exit", (codigo, sinal) => {
    if (!encerrando) {
      console.error(`[${nome}] parou (código ${codigo ?? sinal}); encerrando o outro processo.`);
      encerrarTodos(codigo || 1);
    }
  });
  filhos.push(filho);
}

subir("api");
subir("web");

for (const sinal of ["SIGINT", "SIGTERM"]) {
  process.on(sinal, () => {
    console.log("\nEncerrando api e web...");
    encerrarTodos(0);
  });
}
