# MVP Fazenda Horizonte — regras do projeto

Demo navegável de um sistema de gestão de fazenda (bovinos, ovinos, equinos) para apresentar ao cliente na **quarta, 02/12/2026**. Dados fictícios ("Fazenda Horizonte").

- Especificação do produto: `Especificacao_MVP_Gestao_Fazenda_Demo.md`
- Design aprovado (stack, partes, visual): `docs/superpowers/specs/2026-11-28-mvp-fazenda-design.md`
- Plano de cada parte: `docs/superpowers/plans/`

## Forma de trabalho (exigência do dono do projeto)

1. **Uma parte por vez.** O Antonio (tech lead, `.claude/agents/antonio.md`) planeja a parte. Depois o **usuário autoriza** e só então backend-dev e frontend-dev implementam. A seguranca revisa e o Antonio faz o portão. Por fim você **mostra o que mudou** e o usuário testa e aprova.
2. **Nunca encadear partes sem aprovação explícita.** Decisões em aberto do plano (D1, D2...) vão ao usuário com uma recomendação.
3. **Git:** cada parte numa branch `feat/parte-N-...` criada a partir da `main`, com commits pequenos por etapa (plano, API, front, segurança). O usuário junta na `main` pelo GitHub (PR). Não faça merge na `main` sem ele pedir.
4. **Sem teste de tela por parte.** Nada de navegador, prints ou conferência visual em várias larguras até a **Parte 9**, que é o ensaio da demo e os acertos finais. Isso economiza tokens. Em cada parte, o portão é: testes + typecheck + lint + build + leitura do diff + segurança leve.
5. **Relatórios curtos**, em português simples: o que mudou para quem usa, os commits, a contagem de testes e os comandos para testar.
6. Não matar nem ocupar processos nas portas 3000/4000: elas são do usuário. Para subir servidor em teste, use 3200/4200.

## Partes

| # | Parte | Situação |
|---|---|---|
| 1 | Base + Dashboard com títulos | na main |
| 2 | Banco + seed, dashboard com números reais | na main |
| 3 | Animais: lista, cadastro, ficha com linha do tempo | na main |
| 4 | Lotes, locais e transferência | na main |
| 5 | Entrada de animal + pesagem manual e GMD | na main |
| 6 | Estoque e ração: entrada, consumo e custo por lote | na main |
| 7 | Financeiro + venda/saída de animal (sem dupla contagem) | branch `feat/parte-7-financeiro-vendas` (local), aguardando teste do usuário |
| 8 | Sanidade, reprodução, equipe, alertas, relatórios, login com 2 perfis (+ checagem de Host/DNS rebinding) | branch `feat/parte-8-manejo-equipe-alertas-login` (local), aguardando teste do usuário |
| 9 | Tela de integrações (balança/RFID/offline como pendente), ensaio da demo e TODO o QA visual | branch `feat/parte-9-integracoes-demo` (local), aguardando teste do usuário; QA visual anotado em `docs/revisao-final.md` |
| — | Acertos da demo: Dashboard com semáforo + manchete e só linhas, resultado de 30 dias positivo, filtro do Financeiro no tablet, lista de animais paginada, relatório de custos mais rápido | branch `feat/ajustes-demo` (a partir da Parte 9), aguardando teste do usuário; roteiro em `docs/testes-partes-7-a-9.md` |
| — | Visual novo (igual às imagens de referência) em Visão geral, Animais, Ficha do animal (7 abas, menu Ações), Estoque, Financeiro (painel + lista completa), Manejo (agenda do mês, nova tela /manejo), Lotes (lista e ficha com 7 abas), Pesagens (busca e anulação na lista), Relatórios (lista e relatório aberto) e Configurações (abas-pílula): 10 telas no visual novo, com a barra lateral verde-escura e a busca global | branch `feat/visual-dashboard-animais`, conferida pelo Antonio em 30/11 e 01/12, aguardando teste do usuário |
| — | Manejo no visual novo: listas de Atividades, Sanidade, Reprodução e Alimentação com filtros e resumos (abas no componente AbasManejo) | na main (PR #10), aguardando teste do usuário |
| 10 | Deploy no Railway: modo servidor (FAZENDA_PRODUCAO), domínio exato, cookie Secure, senhas do ambiente, banco protegido com backup, Dockerfile | na main (PR #12), no ar no Railway |
| 11 | Fazenda do cliente vazia (boas-vindas nas telas) + modo demonstração com a Fazenda Horizonte em banco separado, regravada todo dia | na main (PR #13), no ar no Railway |
| 12 | Visual novo nas telas que faltavam: Vendas, Equipe, Ajuda, Compras, Alertas, Locais e formulários de cadastro | na main (PR #14), no ar no Railway |
| — | Versão 1.1.0: "+ Novo local" e "+ Novo lote" nos cadastros de animal (fazenda vazia não trava), pergunta "Como gostaria de ser chamado?" uma vez na fazenda do cliente (admin e campo), rodapé só com "Versão 1.1.0". 1.1.1: botão "+" ao lado dos campos de local, lote e produto (12 campos), que leva ao cadastro e volta. 1.1.2: o que já estava preenchido fica guardado durante o "+" e volta preenchido, com o item novo já escolhido. Feito direto, sem a equipe, com autorização do usuário (05/12) | branch `feat/parte-13-senha-e-nome`, aguardando teste do usuário |

Atualize esta tabela quando uma parte mudar de situação.

## Stack e comandos

- `app/` é um workspace npm com:
  - `app/web`: Next.js 16 + React 19, TypeScript strict, roda em 127.0.0.1:3000 e repassa `/api` para a API;
  - `app/api`: Express 5, em 127.0.0.1:4000.
- **Banco:** SQLite pelo `node:sqlite` embutido, por isso precisa do **Node 24+**. O arquivo é `app/api/data/fazenda-demo.db` e fica fora do git. A API recria a demo se o esquema estiver velho.
- **Next.js 16 muda APIs.** Leia `app/web/AGENTS.md` e o guia em `node_modules/next/dist/docs/` antes de escrever código Next.
- Comandos, sempre dentro de `app/`:
  - `npm install`
  - `npm test`: testes da API e da web com `node --test`
  - `npm run check`: testes + typecheck + lint + build
  - `npm run demo:reset`: refaz a demo com datas relativas ao dia do reset
  - `npm run dev`: sobe a API e a web juntas
- No Windows do usuário, as instruções usam **`npm.cmd`**, porque o PowerShell dele bloqueia o `npm.ps1`.
- Testes de tela ficam em `app/web/tests` e usam as libs de `app/web/lib` direto no Node.

## Regras de negócio que não podem quebrar

- **Sem dupla contagem.** Cada operação gera exatamente estes lançamentos:

  | Operação | O que gera |
  |---|---|
  | Compra de animal | 1 despesa |
  | Compra de ração | 1 despesa + 1 entrada no estoque |
  | Consumo | baixa no estoque + custo atribuído ao lote, sem despesa nova |
  | Venda | 1 receita + mudança de status do animal, sem apagar |

- Estoque é sempre derivado das movimentações. O valor usa custo médio móvel.
- GMD = (peso atual − peso anterior) ÷ dias, só com intervalo positivo. Pesagem errada é anulada com motivo, nunca apagada.
- Toda alteração entra no histórico de auditoria. O usuário é "demo" até o login da Parte 8.
- `app/api/tests/parte2-igual.test.mjs` congela os números do Dashboard. Só pode mudar com autorização do usuário, explicando o porquê.
- Nada aparece como botão sem ação. O que não existe aparece como *Simulação* ou *Futuro*.

## Visual

- **Cores:** claras e verdes. Fundo `#f4f8f2`, bordas `#d3e3cc`, destaque `#2f7a3d`, folha `#8cc084`, alerta `#b7791f`. Barra lateral verde-escura (aprovada pelo usuário em 30/11/2026, seguindo a imagem de referência da Visão geral).
- **Fontes:** Bricolage Grotesque, Figtree e JetBrains Mono.
- **Gráficos:** de linha, nunca pontos soltos. Exceções aprovadas pelo usuário em 30/11/2026, seguindo as imagens de referência: a rosca da "Composição do rebanho" na Visão geral e, no Financeiro, as barras de "Receitas x Despesas" e a rosca de "Despesas por categoria".
- **Layout:** responsivo em celular, tablet, notebook e desktop.

## Segurança

- Nunca commitar `.env`, chave, token ou dado pessoal.
- SQL sempre parametrizado.
- Push e PR só quando o usuário pedir.
