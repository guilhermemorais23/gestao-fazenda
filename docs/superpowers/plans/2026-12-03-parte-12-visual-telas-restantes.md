# Parte 12: visual novo nas telas restantes

Branch: `feat/parte-12-visual-telas-restantes` (criada da `main`, que já tem as Partes 10 e 11).
Versão: `app/package.json` e `package-lock.json` 0.13.0 -> **0.14.0**.
Só frontend (`app/web`). Nenhuma mudança na API, nos endpoints, nas regras de negócio ou nos números
(`app/api/tests/parte2-igual.test.mjs` intocado). **Não exige `demo:reset`. Nenhum número do Dashboard muda.**

## Objetivo

Levar ao visual novo as telas que ainda estão no visual antigo, coerentes com as já convertidas
(Estoque, Animais, Lotes, Financeiro, Manejo, Relatórios, Configurações). Não há imagem de referência:
o padrão é o que já existe no código. Nada de design paralelo.

Ordem de prioridade: (1) Vendas, (2) Equipe, (3) Ajuda, (4) Compras e fornecedores, (5) Alertas,
(6) Locais, (7) formulários de cadastro e edição.

## O que existe hoje (lido no código)

- Telas convertidas usam `className="pagina animais-v3 ..."`, `<header className="cabecalho">` com `h1` +
  `.cabecalho-subtitulo` (sem selo), cards `.vg-card` (+ `.vg-card-icone`, `.vg-card-textos`, `.vg-card-valor`,
  `.vg-card-titulo`), abas-pílula `.abas-especie/.aba-especie`, busca `.busca-v3` (com `next/form`),
  tabela num cartão `.cartao-tabela` + `.tabela-animais.tabela-animais-v3`, `Paginacao` + `lib/paginacao.ts`
  (`paginar`), `Icone`, `MenuAcoesFicha` (`AcaoFicha = { chave, rotulo, href }`), `.vg-painel`, e um CSS por tela
  com prefixo (`estoque.css` -> `est-*`, `lotes.css` -> `lot-*`, `relatorios.css` -> `rel-*`).
- **Não existe componente de card compartilhado:** cada tela tem um `function Card` local (estoque, lotes,
  pesagens, configuracoes, manejo/*, fichas). A trilha (`.fa-trilha`) mora em `app/animais/[codigo]/ficha.css`.
- Visual antigo: `vendas/page.tsx`, `equipe/page.tsx`, `alertas/page.tsx` (`pagina pagina-lotes`, `grade-cards`,
  `.card`, selo "DADOS FICTÍCIOS", `.bloco`, `.lista`); `compras/page.tsx` (`tabela-dados`, `FiltrosUrl`);
  `locais/page.tsx` (`pagina-locais`, `tabela-animais` antiga + `cartoes-animais`); fichas `vendas/[id]`,
  `equipe/[id]`, `compras/fornecedores/[id]` (`pagina pagina-ficha`, `grade-ficha`, `.bloco`);
  `ajuda/page.tsx` (`pagina-ajuda`, já usa `.vg-painel`); **25 páginas de formulário** com
  `pagina pagina-form`, link "← Voltar para a lista" e os componentes `Form*` (`.grupo-form`, `.campo`, `.acoes-form`).
- Parte 11 em uso nessas telas: `VazioSimples` (vendas, equipe, alertas, compras, locais), `BoasVindas` nas
  telas principais, envio com `x-fazenda-modo` em `lib/envio.ts`/`FormAnimal`. Admin-only por
  `exigirAdministrador()` em 11 páginas de formulário. **Tudo isso fica como está.**

## Regras para as duas pessoas (frontend-dev A e frontend-dev B, em paralelo)

1. **T0 vem antes e é só do A.** B começa depois do commit do T0.
2. Componentes e CSS compartilhados **novos** ficam com o A (pasta `app/web/components/visual/`). B só **usa**.
   Se B precisar de algo a mais num compartilhado, pede ao A (ou cria local na tela dele, com prefixo próprio).
3. **Ninguém mexe em `app/web/app/globals.css`**, em `components/Shell.tsx`, `components/shell/*`, `lib/api.ts`,
   `lib/envio.ts`, `lib/boasVindas.ts`, `lib/modo.ts`, `VazioSimples`, `BoasVindas`, nem nos `Form*` além do
   indicado. CSS novo vai num arquivo por tela com prefixo (A: `ven-`, `cmp-`, `alr-`; B: `eqp-`, `ajd-`, `loc-`).
4. Cada um faz `git add` **só dos seus arquivos** e commita por etapa. Não usar `git add -A`.
5. Manter: `VazioSimples`/`BoasVindas` onde já estão, `exigirAdministrador()`, as regras do Campo
   (sem R$, sem botões de admin, `so-admin`), o aviso de erro "A API está ligada?", `notFound()` nas fichas,
   `connection()` onde houver, e `aria-*` existentes. Nada de botão sem ação.
6. Lógica nova (busca, filtro, resumo, paginação) vai num `lib/*.ts` puro com teste em `app/web/tests/`.

## Tarefas

### T0 (frontend-dev A) Base compartilhada — commit "Front: base do visual novo para as telas restantes"
Arquivos novos: `components/visual/CardIndicador.tsx`, `components/visual/CabecalhoTela.tsx`,
`components/visual/Trilha.tsx`, `components/visual/CabecalhoForm.tsx`, `components/visual/visual.css`.
- `CardIndicador`: o `.vg-card` com `icone` (NomeIcone do `Icone`), `tom` (verde, azul, amarelo, laranja, vermelho),
  `titulo`, `valor`, `sub?`, `href?` (vira `Link`, com `aria-current` quando `ativo`). Mesmo HTML/classe dos cards de Estoque.
- `CabecalhoTela`: `BotaoVoltar` + `h1` + `.cabecalho-subtitulo` + slot `acoes` à direita (quebra no celular).
- `Trilha`: `nav aria-label="Você está em"` com `ol` (itens `{ rotulo, href? }`, o último com `aria-current="page"`), classe `vn-trilha` copiando o visual de `.fa-trilha`.
- `CabecalhoForm`: `Trilha` + link de voltar + `h1` + subtítulo opcional (texto ou nós, para manter os links atuais).
- `visual.css` (importado pelos componentes): `.vn-trilha`, `.vn-cabecalho`, e o **formulário no visual novo** escopado em
  `.pagina-form.vn-form`: cada `.grupo-form` como cartão branco (borda `#d3e3cc`, raio e sombra iguais a `.vg-painel`),
  `legend` no estilo dos títulos de painel, `.grade-form` em 2 colunas no desktop/1 no celular, `.acoes-form` alinhado à direita.
  Sem escopo `.vn-form`, nada muda (os forms não convertidos ficam iguais).
- Teste: sem lógica pura nova; prova = typecheck + lint + build.

### Frontend-dev A (depois do T0)
- **A1 Vendas** (`app/vendas/page.tsx`, `app/vendas/[id]/page.tsx`, `app/vendas/nova/page.tsx`, novo `app/vendas/vendas.css`,
  novo `lib/listaVendas.ts` + `tests/listaVendas.test.ts`).
  Lista: `CabecalhoTela` com "Registrar venda" (ícone `mais`); 3 `CardIndicador` (vendas, receita, a receber); busca `.busca-v3`
  por comprador/código (`?q=`), abas-pílula de recebimento (Todas / Recebidas / A receber, `?rec=`) e tabela `.cartao-tabela`
  (data, animais, comprador, modo de preço, peso, valor, recebimento, botão olho) com `Paginacao` (20 por página).
  Texto de morte/perda/descarte continua (como nota abaixo). Ficha: `Trilha` (Vendas > Venda), cabeçalho no padrão `fa-topo`
  sem foto, cards (valor, peso, animais, recebimento), painéis `.vg-painel` para Valores e Lançamentos, tabela de animais em `.cartao-tabela`.
  Nova: `CabecalhoForm` + `vn-form`. Teste: filtro/busca/resumo/aba em `listaVendas.test.ts`.
  Commit "Front: Vendas no visual novo".
- **A2 Compras e fornecedores** (`app/compras/page.tsx`, `app/compras/fornecedores/[id]/page.tsx`,
  `.../fornecedores/novo/page.tsx`, `.../fornecedores/[id]/editar/page.tsx`, novo `app/compras/compras.css`, novo `lib/listaCompras.ts` + teste).
  Cards, filtros atuais (`FiltrosUrl`) trocados por abas-pílula/busca na URL com os **mesmos parâmetros** que a página já lê,
  tabela em `.cartao-tabela` com paginação; fornecedores em painel lateral/lista em cartão. Ficha do fornecedor no padrão de ficha
  (trilha, cards, painéis). Forms com `CabecalhoForm` + `vn-form`. Commit "Front: Compras e fornecedores no visual novo".
- **A3 Alertas** (`app/alertas/page.tsx`, novo `app/alertas/alertas.css`). Cards por status (clicáveis = filtro), abas-pílula de status,
  seletor de tipo, lista em cartão com ícone/tom por tipo e as ações atuais do alerta (`acoesDoAlerta`, sem mudar o que fazem).
  Lógica nova (tom e ícone por tipo, contagem por status) num `lib/listaAlertas.ts` novo + `tests/listaAlertas.test.ts`
  (não mexer em `lib/manejo.ts`, que o B pode precisar ler). Commit "Front: Alertas no visual novo".
- **A4 Formulários grupo 1** (só os `page.tsx`): `financeiro/novo`, `financeiro/[id]/editar`, `estoque/produtos/novo`,
  `estoque/produtos/[id]/editar`, `estoque/entrada`, `estoque/consumo`, `animais/entrada`. Trocar o cabeçalho por `CabecalhoForm`
  (trilha da tela de origem) e a classe por `pagina pagina-form vn-form`. Commit "Front: formulários de financeiro e estoque no visual novo".
- **A5 Versão**: `app/package.json` e `app/package-lock.json` 0.13.0 -> 0.14.0 (só o A mexe). Commit junto do A4 ou separado.

### Frontend-dev B (depois do T0)
- **B1 Equipe** (`app/equipe/page.tsx`, `app/equipe/[id]/page.tsx`, `app/equipe/novo/page.tsx`, `app/equipe/[id]/editar/page.tsx`,
  novo `app/equipe/equipe.css`, novo `lib/listaEquipe.ts` + `tests/listaEquipe.test.ts`).
  Lista: `CabecalhoTela` com "Cadastrar funcionário"; 3 `CardIndicador` (ativos, no trabalho hoje, horas na semana); abas-pílula
  Ativos/Inativos/Todos (`?status=`), busca por nome/função; tabela em cartão (avatar com iniciais, nome, função, perfil, ponto hoje,
  horas na semana, pendências, olho/lápis). Ficha: `Trilha`, cabeçalho com iniciais + etiqueta de status, `MenuAcoesFicha` só se
  houver 2+ ações reais (ex.: Editar, Registrar ponto em `#ponto`), cards, painéis Dados, Ponto (tabela em cartão, `FormPonto` intacto),
  Atividades e Histórico. Forms com `CabecalhoForm` + `vn-form`. Commit "Front: Equipe no visual novo".
- **B2 Ajuda** (`app/ajuda/page.tsx`, novo `app/ajuda/ajuda.css`). `CabecalhoTela`, cards de atalho para as 4 seções (âncoras),
  painéis com ícone. **Conteúdo e regra de produção (`contasDaTela`, `emProducao`) intactos**; suporte continua "Simulação".
  Commit "Front: Ajuda no visual novo".
- **B3 Locais** (`app/locais/page.tsx`, `app/locais/novo/page.tsx`, `app/locais/[id]/editar/page.tsx`, novo `app/locais/locais.css`).
  Cards (locais, área, ocupação), abas por tipo se `lib/locais.ts` já der o tipo, tabela em `.cartao-tabela` (ocupação com
  `EtiquetaCapacidade` existente), forms com `CabecalhoForm` + `vn-form`. Lógica nova vai em `lib/locais.ts` só se for função nova
  (com teste em `tests/locais.test.ts`). Commit "Front: Locais no visual novo".
- **B4 Formulários grupo 2** (só os `page.tsx`): `animais/novo`, `animais/[codigo]/editar`, `animais/transferir`, `animais/importar`,
  `lotes/novo`, `lotes/[id]/editar`, `lotes/[id]/pesar`, `manejo/atividades/nova`, `manejo/sanidade/novo`, `manejo/reproducao/novo`,
  `pesagens/registrar`. Mesma troca do A4. Commit "Front: formulários de animais, lotes, manejo e pesagem no visual novo".

Arquivos que **ninguém** dos dois toca: `globals.css`, componentes `Form*`, `lib/api.ts`, `lib/envio.ts`, `app/package.json` (só A5),
`app/api/**`. Se um `Form*` precisar de ajuste para o `vn-form` ficar bom, vira pendência para o Antonio decidir no portão.

### Segurança (depois dos dois)
Revisão leve do diff web: nenhum `dangerouslySetInnerHTML`, parâmetros de URL novos (`q`, `rec`, `status`) com limite de tamanho e
lista fechada, nenhum link para rota inexistente, perfil Campo sem R$ e sem ação de admin, nada vazando na Ajuda em produção.

### Portão (Antonio)
`npm test` (API e web verdes, contagem anotada), `npm run check`, leitura do diff `main...HEAD`, `parte2-igual` intocado,
versão 0.14.0, atualizar a tabela de partes do `CLAUDE.md`.

## Decisões (o usuário pediu para seguir sem nova rodada; nenhuma é bloqueante)

- **D1. Selo "DADOS FICTÍCIOS" sai** das telas convertidas, como já saiu nas outras (na fazenda do cliente ele seria falso; a faixa do modo demonstração já avisa).
- **D2. Busca, abas e paginação só no front**, sobre a lista que a API já entrega (como Estoque e Lotes). Sem endpoint novo. 20 por página.
- **D3. Formulários: só a "embalagem"** (trilha, cabeçalho, grupos em cartão, botões) por CSS escopado em `.vn-form`. Campos, validação e envio
  dos `Form*` não mudam. Recomendo assim pelo risco e pelo prazo; refazer os campos fica para depois, se o usuário quiser.
- **D4. Fora do escopo:** fichas `financeiro/[id]`, `estoque/produtos/[id]`, `entradas/[id]`, `manejo/sanidade/[id]`, e `login`, `sem-acesso`,
  `not-found`. Entra só `lotes/[id]/pesar` (é formulário, no B4). Recomendo uma rodada curta depois, se sobrar tempo.
- **D5. Sem "Exportar" novo** em Vendas, Compras, Equipe e Alertas nesta parte (nada de botão a mais; o relatório de Vendas já existe em Relatórios).
- **D6. Card compartilhado novo (`CardIndicador`)** só nas telas desta parte; as telas já convertidas mantêm o `Card` local delas (não refatorar o que está aprovado).

Nenhuma decisão é BLOQUEANTE.
