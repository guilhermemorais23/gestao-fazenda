// v1.1.0: "Bem-vindo! Como gostaria de ser chamado?" — regras da tela (testadas no Node).
import type { ModoFazenda, Usuario } from "./tipos.ts";

export const MAX_NOME_USUARIO = 40;
/** O menu do usuário dispara este evento para abrir a troca de nome. */
export const EVENTO_TROCAR_NOME = "fazenda:trocar-nome";

/** Pergunta só na fazenda do cliente, uma vez (a API diz se já respondeu). API antiga sem o campo: não pergunta. */
export function devePerguntarNome(usuario: Pick<Usuario, "nomeDefinido">, modo: ModoFazenda): boolean {
  return modo === "cliente" && usuario.nomeDefinido === false;
}

/** Mesma regra da API: aparado, 1 a 40 caracteres, sem < > nem caracteres de controle. */
export function validarNome(cru: string): { nome: string } | { erro: string } {
  const nome = cru.replace(/\s+/g, " ").trim();
  if (!nome) return { erro: "Escreva como gostaria de ser chamado." };
  if (nome.length > MAX_NOME_USUARIO) return { erro: `Use até ${MAX_NOME_USUARIO} caracteres.` };
  if (/[\u0000-\u001f\u007f<>]/.test(nome)) return { erro: "Use só letras, números e pontuação simples." };
  return { nome };
}
