// Parte 10: configuração do modo servidor (Railway), lida das variáveis de ambiente.
// Padrão fechado: sem FAZENDA_PRODUCAO=sim tudo funciona como no computador local.
import { USUARIOS_DEMO } from "./auth.mjs";

const SENHA_MIN = 12;
const SENHA_MAX = 200;
// Mesmo formato aceito pelo hostLocal: só [a-z0-9.-], até 100 caracteres, sem rótulo vazio.
const RE_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/;

/** "a.com, B.com:443" -> ["a.com", "b.com"]. Curinga, URL, caminho ou lixo são descartados. */
export function lerHostsExtras(texto) {
  if (typeof texto !== "string") return [];
  const hosts = [];
  for (const parte of texto.split(",")) {
    const m = /^([^:]*)(?::\d{1,5})?$/.exec(parte.trim().toLowerCase());
    const host = m?.[1] ?? "";
    if (host.length === 0 || host.length > 100 || !RE_HOST.test(host)) continue;
    if (!hosts.includes(host)) hosts.push(host);
  }
  return hosts;
}

function validarSenha(nome, senha, demo) {
  if (typeof senha !== "string" || senha === "") throw new Error(`${nome} ausente: defina a variável no painel do servidor.`);
  if (senha.length < SENHA_MIN || senha.length > SENHA_MAX) {
    throw new Error(`${nome} precisa ter de ${SENHA_MIN} a ${SENHA_MAX} caracteres.`);
  }
  if (senha === demo) throw new Error(`${nome} não pode ser a senha de demo.`);
}

/** { producao, hostsExtras, senhas }. Em produção lança erro (sem ecoar senha) se faltar algo. */
export function lerConfig(env = process.env) {
  const producao = env.FAZENDA_PRODUCAO === "sim";
  const hostsExtras = lerHostsExtras(env.FAZENDA_HOSTS);
  if (!producao) return { producao, hostsExtras, senhas: null };
  const demo = Object.fromEntries(USUARIOS_DEMO.map((u) => [u.login, u.senha]));
  validarSenha("SENHA_ADMIN", env.SENHA_ADMIN, demo.admin);
  validarSenha("SENHA_CAMPO", env.SENHA_CAMPO, demo.campo);
  if (env.SENHA_ADMIN === env.SENHA_CAMPO || env.SENHA_ADMIN === demo.campo || env.SENHA_CAMPO === demo.admin) {
    throw new Error("SENHA_ADMIN e SENHA_CAMPO precisam ser diferentes entre si e das senhas de demo.");
  }
  return { producao, hostsExtras, senhas: { admin: env.SENHA_ADMIN, campo: env.SENHA_CAMPO } };
}
