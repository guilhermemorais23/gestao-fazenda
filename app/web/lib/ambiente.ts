// Modo servidor (Parte 10): com FAZENDA_PRODUCAO=sim, as telas não mostram as senhas de demo
// nem o comando de recriar a demo, porque lá as senhas vêm do ambiente e o cliente não roda comandos.
// Lido em tempo de execução: a página que usa chama `await connection()` antes, para não
// congelar o valor do build.

export function emProducao(env: Record<string, string | undefined> = process.env): boolean {
  return env.FAZENDA_PRODUCAO === "sim";
}

export type ContaDaTela = { perfil: "Administrador" | "Campo/Operador"; login: string; senha: string | null };

// Contas mostradas no login, na Ajuda e em Configurações. No servidor, só o login.
export function contasDaTela(producao: boolean): ContaDaTela[] {
  return [
    { perfil: "Administrador", login: "admin", senha: producao ? null : "fazenda-admin" },
    { perfil: "Campo/Operador", login: "campo", senha: producao ? null : "fazenda-campo" },
  ];
}

export const AVISO_LOGIN_SERVIDOR = "Use o usuário e a senha que você recebeu.";

// Painel "Recriar a demo" das Configurações.
export type TextoReset = { texto: string; pasta: string | null; comando: string | null };

export function textoReset(producao: boolean): TextoReset {
  if (producao) {
    return { texto: "Feito pela equipe de suporte.", pasta: null, comando: null };
  }
  return {
    texto: "Feito no computador da apresentação, fora da tela. Apaga o que foi lançado e refaz os dados com as datas contadas a partir do dia do reset.",
    pasta: "app",
    comando: "npm.cmd run demo:reset",
  };
}

export function notaContas(producao: boolean): string {
  return producao
    ? "Só o usuário: a senha é entregue à parte. O que cada perfil vê está em Usuários e perfis."
    : "Usuário / senha. O que cada perfil vê está em Usuários e perfis.";
}
