// Configurações e integrações (Parte 9, spec 20 e 21). Só leitura nesta etapa:
// dados da fazenda, situação honesta de cada integração, perfis, regras de alerta
// e as últimas alterações do histórico de auditoria (só para o Administrador).
import { PERFIS } from "./auth.mjs";
import { REGRAS_ALERTA } from "./regras-manejo.mjs";

// Nenhuma integração é declarada como real (spec 20): cada uma diz o que existe hoje.
export const INTEGRACOES = [
  {
    chave: "balanca",
    titulo: "Balança",
    situacao: "descoberta",
    rotuloSituacao: "Descoberta técnica pendente",
    descricao: "Ler o peso direto da balança. Falta conhecer o modelo, o protocolo e testar com o equipamento físico.",
    hoje: "Pesagem digitada à mão, com cálculo do GMD.",
    link: { href: "/pesagens/registrar", rotulo: "Registrar pesagem manual" },
  },
  {
    chave: "rfid",
    titulo: "RFID / brinco eletrônico",
    situacao: "futuro",
    rotuloSituacao: "Futuro",
    descricao: "Identificar o animal pelo leitor de brinco. Falta definir leitor, frequência, protocolo e conexão.",
    hoje: "O animal é achado pelo código ou pelo número do brinco na busca.",
    link: { href: "/animais", rotulo: "Buscar animal" },
  },
  {
    chave: "mensagens",
    titulo: "WhatsApp e e-mail",
    situacao: "futuro",
    rotuloSituacao: "Futuro",
    descricao: "Mandar os alertas para fora do sistema. Depende de provedor, credenciais, custo e aprovação.",
    hoje: "Alertas internos, na tela de Alertas e no Dashboard.",
    link: { href: "/alertas", rotulo: "Ver alertas" },
  },
  {
    chave: "offline",
    titulo: "Uso sem internet (offline)",
    situacao: "futuro",
    rotuloSituacao: "Futuro",
    descricao: "Registrar no campo sem sinal e sincronizar depois. Antes, confirmar a internet na fazenda e a prioridade real.",
    hoje: "Online: precisa de conexão para salvar.",
    link: null,
  },
  {
    chave: "pdf",
    titulo: "Relatórios em PDF",
    situacao: "futuro",
    rotuloSituacao: "Futuro",
    descricao: "Gerar os relatórios em PDF para imprimir.",
    hoje: "Relatórios na tela e em CSV, que abre no Excel.",
    link: { href: "/relatorios", rotulo: "Ver relatórios" },
  },
];

export const PERMISSOES = [
  { area: "Dashboard, animais, lotes, locais e pesagens", administrador: "Vê e altera tudo", campo: "Vê; registra pesagem e transferência" },
  { area: "Estoque e alimentação", administrador: "Vê e altera tudo", campo: "Vê; registra consumo" },
  { area: "Sanidade, reprodução e atividades", administrador: "Vê e altera tudo", campo: "Vê e registra" },
  { area: "Alertas e relatórios", administrador: "Todos", campo: "Sem os de dinheiro" },
  { area: "Financeiro, compras, vendas e equipe", administrador: "Vê e altera tudo", campo: "Sem acesso" },
];

const ROTULO_ENTIDADE = {
  animal: "Animal",
  lote: "Lote",
  local: "Local",
  entrada: "Entrada",
  pesagem: "Pesagem",
  produto: "Produto",
  lancamento: "Lançamento",
  venda: "Venda",
  fornecedor: "Fornecedor",
  manejo: "Manejo",
  reproducao: "Reprodução",
  funcionario: "Funcionário",
  tarefa: "Atividade",
  ponto: "Ponto",
  alerta: "Alerta",
  usuario: "Usuário",
};
const ROTULO_ACAO = { criado: "Criado", editado: "Editado", anulado: "Anulado" };

export function montarConfiguracoes(db, { admin }) {
  const fazenda = db.prepare("SELECT nome, municipio, uf, area_ha AS areaHa, ficticio, data_referencia AS dataReferencia FROM fazenda WHERE id = 1").get() ?? null;
  const n = (sql) => db.prepare(sql).get().n;
  const numeros = {
    animaisAtivos: n("SELECT count(*) AS n FROM animais WHERE status = 'ativo'"),
    locais: n("SELECT count(*) AS n FROM locais WHERE status = 'ativo'"),
    funcionariosAtivos: n("SELECT count(*) AS n FROM funcionarios WHERE status = 'ativo'"),
    usuarios: n("SELECT count(*) AS n FROM usuarios WHERE ativo = 1"),
  };
  const historico = admin
    ? db
        .prepare("SELECT id, data_hora AS dataHora, usuario, acao, entidade, registro_id AS registroId FROM auditoria ORDER BY id DESC LIMIT 15")
        .all()
        .map((h) => ({ ...h, acaoRotulo: ROTULO_ACAO[h.acao] ?? h.acao, entidadeRotulo: ROTULO_ENTIDADE[h.entidade] ?? h.entidade }))
    : null;
  return {
    // Parte 11: a fazenda do cliente tem ficticio = 0 e município, UF e área podem ser nulos.
    fazenda: fazenda ? { ...fazenda, ficticio: fazenda.ficticio === 1 } : null,
    numeros,
    integracoes: INTEGRACOES,
    perfis: PERFIS,
    permissoes: PERMISSOES,
    regras: REGRAS_ALERTA,
    sessaoHoras: 12,
    historico,
    totalHistorico: admin ? n("SELECT count(*) AS n FROM auditoria") : null,
  };
}
