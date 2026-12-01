// Configurações (visual novo): abas-pílula na URL (?aba=), etiquetas de cada perfil e as regras
// dos alertas. Regras puras, testadas no Node. Nada aqui edita configuração: a tela é só consulta.
import { moeda } from "./formato.ts";
import type { Configuracoes, Integracao, Perfil } from "./tipos.ts";

export type ChaveAbaConfig = "fazenda" | "usuarios" | "categorias" | "integracoes" | "alertas" | "historico" | "demo";
export type AbaConfig = { chave: ChaveAbaConfig; rotulo: string };

export const ABAS_CONFIG: readonly AbaConfig[] = [
  { chave: "fazenda", rotulo: "Fazenda" },
  { chave: "usuarios", rotulo: "Usuários e perfis" },
  { chave: "categorias", rotulo: "Categorias" },
  { chave: "integracoes", rotulo: "Integrações" },
  { chave: "alertas", rotulo: "Regras dos alertas" },
  { chave: "historico", rotulo: "Histórico" },
  { chave: "demo", rotulo: "Sobre a demo" },
];

/** O Campo não recebe o histórico de auditoria (a API já manda null para ele). */
export function abasConfigDoPerfil(perfil: Perfil): AbaConfig[] {
  return ABAS_CONFIG.filter((a) => perfil === "administrador" || a.chave !== "historico");
}

/** Aba pedida na URL, se existe para o perfil; senão a primeira (Fazenda). */
export function lerAbaConfig(v: unknown, perfil: Perfil): ChaveAbaConfig {
  return abasConfigDoPerfil(perfil).find((a) => a.chave === v)?.chave ?? "fazenda";
}

export function hrefAbaConfig(aba: ChaveAbaConfig): string {
  return aba === "fazenda" ? "/configuracoes" : `/configuracoes?aba=${aba}`;
}

/** total = vê e altera tudo; parcial = vê e registra parte; sem = não entra. A cor só reforça o texto. */
export type NivelAcesso = "total" | "parcial" | "sem";
export type EtiquetaAcesso = { area: string; texto: string; nivel: NivelAcesso };

export function nivelDoTexto(texto: string): NivelAcesso {
  const t = texto.trim().toLowerCase();
  if (t === "sem acesso") return "sem";
  if (t === "vê e altera tudo" || t === "todos") return "total";
  return "parcial";
}

/** Uma etiqueta por área da tabela de permissões da API, para o cartão do perfil. */
export function etiquetasDoPerfil(permissoes: Configuracoes["permissoes"], perfil: Perfil): EtiquetaAcesso[] {
  return permissoes.map((p) => {
    const texto = perfil === "administrador" ? p.administrador : p.campo;
    return { area: p.area, texto, nivel: nivelDoTexto(texto) };
  });
}

/** Quantas integrações estão ligadas (nenhuma, na demo), em descoberta e como Futuro. */
export function contagemIntegracoes(lista: readonly Pick<Integracao, "situacao">[]): { ligadas: number; descoberta: number; futuro: number } {
  return {
    ligadas: 0,
    descoberta: lista.filter((i) => i.situacao === "descoberta").length,
    futuro: lista.filter((i) => i.situacao === "futuro").length,
  };
}

export type RegraAlerta = { assunto: string; regra: string };

/** Regras dos alertas da demo. A de despesas (em R$) só vai para o Administrador. */
export function regrasDosAlertas(regras: Configuracoes["regras"], perfil: Perfil): RegraAlerta[] {
  const lista: RegraAlerta[] = [
    { assunto: "Estoque", regra: "Saldo do produto abaixo do mínimo cadastrado; resolve sozinho quando volta." },
    { assunto: "Vacina, vermifugação e manejo", regra: "Na próxima data marcada no registro." },
    { assunto: "Parto", regra: "Na previsão de parto do diagnóstico de prenhez." },
    { assunto: "Pesagem", regra: `Animal sem pesagem há mais de ${regras.diasSemPesagem} dias.` },
    { assunto: "Atividade", regra: "Pendente com a data já passada." },
  ];
  if (perfil === "administrador") lista.push({ assunto: "Despesas", regra: `Total do mês acima de ${moeda(regras.limiteDespesaMesCentavos)}.` });
  return lista;
}

/** "1 registro" / "1.234 registros". */
export function textoRegistros(n: number): string {
  return n === 1 ? "1 registro" : `${n.toLocaleString("pt-BR")} registros`;
}
