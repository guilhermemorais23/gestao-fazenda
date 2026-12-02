# Parte 11: fazenda do cliente começa vazia, com boas-vindas e "Ver demonstração"

Branch: `feat/parte-11-fazenda-vazia-demo` (criada da `main`, que já tem a Parte 10).
Versão: `app/package.json` e `package-lock.json` 0.12.0 -> **0.13.0**.

## Objetivo (conceito aprovado pelo usuário na maquete)

1. O cliente entra e vê **a fazenda dele, vazia**: banco próprio, só com a linha da fazenda e os 2 usuários.
2. Cada tela vazia mostra "Bem-vindo", o que a tela faz, 3 primeiros passos, o botão de começar e o botão **Ver demonstração**.
3. Em modo demonstração aparece a Fazenda Horizonte (o seed atual) com uma **faixa amarela fixa**:
   "Demonstração: você está vendo dados de exemplo. O que mudar aqui volta ao original toda noite. [Voltar para minha fazenda]".
   A barra lateral tem uma **chave "Modo demonstração"** fixa.
4. Os dois bancos **nunca se misturam**.

Decisões já aceitas pelo usuário: D1 (mexe à vontade na demo; ela volta ao original toda noite e ao subir o servidor),
D2 (botão nas telas vazias + chave na barra lateral), D3 (boas-vindas completas em Visão geral, Animais, Lotes,
Pesagens, Estoque e Financeiro; as outras telas vazias mostram um vazio simples com "Ver demonstração").

## O que existe hoje (lido no código)

- `app/api/src/server.mjs` abre **um** banco (`DB_PATH`, padrão `app/api/data/fazenda-demo.db`), chama
  `prepararDemo` (seed se vazio) e `sincronizarSenhas` em produção, e sobe `createApp({ db, auth: true, ... })`.
- `createApp` (`app/api/src/app.mjs`) fecha sobre `db` em todas as rotas; login, sessão e auditoria usam o mesmo `db`.
- `aplicarSeed(db, dados, { senhas })` (`src/seed/aplicar.mjs`) apaga e regrava tudo numa transação: dá para
  **resetar a demo no lugar**, sem fechar o arquivo.
- `prepararEsquema` (`src/db/abrir.mjs`) em produção faz backup (`VACUUM INTO`) e só recria com `FAZENDA_RECRIAR_BANCO=sim`.
- `fazenda.ficticio` tem `CHECK (ficticio = 1)` e `municipio`, `uf`, `area_ha` são `NOT NULL`: a fazenda do cliente
  não cabe no esquema atual sem inventar dados -> **esquema v11** (ver D8).
- Web: `app/web/lib/api.ts` repassa à API **só** o cookie `fazenda_sessao`; o navegador fala com a API pelo
  rewrite `/api/*` (leva todos os cookies). Escritas no navegador: `lib/envio.ts` (`enviarJson`),
  `components/animais/FormAnimal.tsx`, `components/form/SelectCategoria.tsx`, `BotaoSair.tsx`, `FormLogin.tsx`.
- No Railway o volume é `/srv/app/api/data` e hoje tem `fazenda-demo.db` com o seed + as senhas do ambiente.

## Decisões tomadas (o usuário pediu para seguir sem nova rodada; nenhuma é bloqueante)

- **D4. Como a API escolhe o banco: dois apps e um despachante.** Dois arquivos SQLite na mesma pasta
  (`app/api/data`, que é o volume no Railway): `fazenda-cliente.db` (novo, `DB_PATH_CLIENTE`) e
  `fazenda-demo.db` (o de hoje, `DB_PATH`, mesmo padrão da Parte 10, nada muda no painel do Railway).
  O servidor cria **dois** `createApp` (um por banco) e um app de fora (`src/modos.mjs`) que, a cada pedido,
  lê o cookie `fazenda_modo` e entrega ao app certo. Cookie com valor diferente de `demo` = cliente (padrão fechado).
  Vantagem: nenhuma das 900 linhas de rotas muda; busca global, alertas, relatórios e CSV respeitam o modo sozinhos,
  porque cada app só enxerga o seu banco. Os testes que chamam `createApp({ db })` continuam iguais.
- **D5. Login, sessões e perfis ficam só no banco do cliente.** `createApp` ganha a opção `dbSessao` (padrão = `db`).
  Os dois apps usam `dbSessao = banco do cliente`, então a mesma sessão vale nos dois modos e o perfil Campo
  tem as mesmas restrições (D4 da Parte 8) nos dois. `/api/login`, `/api/logout` e `/api/sessao` sempre vão ao app
  do cliente (um só freio de senha). A auditoria grava no banco do modo em que a mudança aconteceu, com o login real.
  Entrar sempre começa na fazenda do cliente (o login apaga o `fazenda_modo`); sair apaga os dois cookies.
- **D6. Trocar de modo:** `POST /api/modo` com `{ "modo": "demo" | "cliente" }` (só JSON, sessão obrigatória,
  Host/Origin checados como no resto). Responde com `Set-Cookie: fazenda_modo=...; Path=/; HttpOnly; SameSite=Lax;
  Max-Age=12h` (+ `Secure` em produção). `GET /api/sessao` passa a devolver `modo: "cliente" | "demo"`.
  Qualquer perfil pode trocar (Campo também vê a demo, com as restrições dele).
- **D7. Trava contra mistura entre abas.** O navegador manda o cabeçalho `x-fazenda-modo` em toda escrita. Se ele vier
  e for diferente do cookie, a API responde **409** "Você trocou de modo em outra aba. Recarregue a página." e não grava.
  Sem o cabeçalho, segue o cookie (não quebra nada que ainda não mande).
- **D8. Esquema v11 (pequeno).** `fazenda.ficticio CHECK (ficticio IN (0, 1))`; `municipio`, `uf`, `area_ha` passam a
  aceitar `NULL` (mantendo `uf` com 2 letras e `area_ha > 0` quando preenchidos). O banco do cliente nasce com
  `nome = 'Minha fazenda'`, `ficticio = 0`, o resto `NULL`, `data_referencia = hoje`. Dashboard e Configurações
  mostram "—" no que for nulo e não escrevem "fictícia" quando `ficticio = 0`.
  Sem cadastro de nome da fazenda nesta parte (fora do escopo).
- **D9. Reset da demo, dentro do processo, sem cron.** Novo `src/demo-reset.mjs`:
  - ao subir a API, a demo é sempre regravada com a data de hoje (`aplicarSeed(dbDemo, gerarDadosDemo(hoje), { senhas })`);
  - um `setInterval` de 5 minutos (`unref()`) compara `fazenda.data_referencia` da demo com `hojeLocal()`
    (TZ `America/Sao_Paulo` no Docker); mudou o dia -> regrava. Ou seja, **meia-noite** (até 5 min depois);
  - `aplicarSeed` é síncrono e numa transação: nenhum pedido vê a demo pela metade;
  - só o banco da demo é tocado; o reset nunca recebe o banco do cliente (teste prova).
- **D10. No computador local (`npm run dev`) é igual ao servidor:** abre a fazenda do cliente vazia, com "Ver demonstração".
  Motivo: o usuário testa exatamente o que o cliente vai ver, e a demonstração está a um clique. `npm run demo:reset`
  continua refazendo `fazenda-demo.db` (agora quase redundante, porque a API já regrava ao subir). Novo
  `npm run cliente:zerar` apaga só `fazenda-cliente.db` no local (recusa com `FAZENDA_PRODUCAO=sim`), para o usuário
  testar o "primeiro acesso" de novo. `parte2-igual.test.mjs` **não muda**: ele monta o próprio banco em memória com o seed.
- **D11. Produção (Railway), primeiro deploy da Parte 11.**
  - `fazenda-demo.db` continua sendo o arquivo da demo; nasce `fazenda-cliente.db` vazio com as senhas do ambiente
    (`SENHA_ADMIN`/`SENHA_CAMPO`, e `sincronizarSenhas` roda só nele).
  - **Antes de tocar** no `fazenda-demo.db` antigo: se `fazenda-cliente.db` ainda não existe e o demo tem qualquer linha
    na `auditoria` (alguém mexeu), faz `VACUUM INTO fazenda-demo-backup-parte11-AAAAMMDD-HHMM.db` e escreve no log
    "se algo cadastrado era do cliente, está nesta cópia". Nada é apagado sem essa cópia.
  - O banco da demo é aberto com as regras de demo (recria sem pedir), pois é fictício e é regravado todo dia.
    O banco do cliente usa as regras da Parte 10 (backup + `FAZENDA_RECRIAR_BANCO=sim` para recriar).
    `FAZENDA_RECRIAR_BANCO` só vale para o banco do cliente.
  - `DB_PATH` e `DB_PATH_CLIENTE` passam pela mesma regra (`.db` dentro de `app/api/data`) e **precisam ser diferentes**:
    se forem iguais, a API recusa subir.
  - Nenhuma variável nova precisa ser criada no Railway.
- **D12. O que conta como "tela vazia".** Novo `GET /api/inicio` devolve `{ modo, fazenda: { nome, ficticio },
  contagens: { animais, lotes, pesagens, produtos, lancamentos, locais, manejos, tarefas, funcionarios, vendas } }`
  (só contagens, sem dado). Perfil Campo recebe as contagens de dinheiro como `null` (não abre Financeiro mesmo).
  A regra fica em `app/web/lib/boasVindas.ts` (pura, testada):
  Visão geral vazia = 0 animais, 0 lotes, 0 produtos e 0 lançamentos; Animais = 0 animais; Lotes = 0 lotes;
  Pesagens = 0 pesagens; Estoque = 0 produtos; Financeiro = 0 lançamentos. Com filtro na URL nunca é "boas-vindas"
  (é a mensagem de "nada encontrado" de hoje).
- **D13. Botões das boas-vindas (todos levam a páginas que já existem, nada sem ação).**

  | Tela | Botão de começar | 3 primeiros passos |
  |---|---|---|
  | Visão geral | Cadastrar primeiro animal (`/animais/novo`) | cadastre um local; crie um lote; cadastre ou dê entrada nos animais |
  | Animais | Cadastrar primeiro animal (`/animais/novo`) | cadastre um a um; ou dê entrada em grupo (`/animais/entrada`); ou importe planilha (`/animais/importar`) |
  | Lotes | Criar primeiro lote (`/lotes/novo`) | cadastre os locais (`/locais/novo`); crie o lote; transfira os animais |
  | Pesagens | Registrar primeira pesagem (`/pesagens/registrar`) | tenha animais cadastrados; pese; o GMD aparece a partir da 2ª pesagem |
  | Estoque | Cadastrar primeiro produto (`/estoque/produtos/novo`) | cadastre o produto; registre a entrada (compra); registre o consumo por lote |
  | Financeiro | Lançar primeira receita ou despesa (`/financeiro/novo`) | lance despesas; registre compras e vendas; acompanhe o resultado |

  Para o perfil Campo, onde ele não pode gravar (ex.: cadastrar animal, lote, produto), o botão de começar some e
  aparece o texto "Peça ao administrador para fazer o primeiro cadastro". Em Pesagens ele pode registrar.
  Se Pesagens estiver vazia **e** Animais também, o botão vira "Cadastrar primeiro animal".
  Demais telas vazias (Manejo e abas, Alertas, Locais, Equipe, Compras, Vendas, Relatórios): bloco simples
  "Ainda não há registros aqui." + "Ver demonstração", acima do que a tela já mostra.

## Exige `demo:reset`? Muda número do Dashboard?

- **Esquema novo (v11).** No local a API recria sozinha os dois bancos ao subir; **não é obrigatório** rodar
  `demo:reset`. No Railway nada precisa ser feito à mão (D11).
- **Números do Dashboard da demo não mudam.** `parte2-igual.test.mjs` não é tocado. O que muda é que a tela inicial
  do cliente é a fazenda vazia; os números aparecem ao clicar em "Ver demonstração".

## Tarefas

### Backend (backend-dev), na ordem. Commit: "API: dois bancos, modo demonstração e reset diário (Parte 11)"

**B1. Esquema v11 e fazenda do cliente.**
- `app/api/src/db/schema.sql`: tabela `fazenda` como em D8. `src/db/abrir.mjs`: `VERSAO_ESQUEMA = 11`.
- `src/seed/aplicar.mjs`: nova `prepararCliente(db, data, senhas)`: se `bancoVazio`, numa transação insere a fazenda
  (`Minha fazenda`, `ficticio = 0`) e `criarUsuariosDemo(db, senhas)` (sem funcionários: `funcionario_id` fica `NULL`).
  Devolve `true` se criou. Nunca chama o gerador do seed.
- `src/dashboard.mjs` (`fazenda` do topo) e `src/configuracoes.mjs`: aceitar nulos.
- Teste novo `tests/parte11-cliente.test.mjs`: banco em memória + `prepararCliente` -> 1 fazenda (`ficticio = 0`),
  2 usuários, 0 animais/lotes/lançamentos/produtos; rodar de novo não duplica.

**B2. Banco vazio não quebra nenhuma rota.**
- No mesmo teste: `createApp` com o banco do cliente vazio, `GET` em **todas** as rotas de leitura usadas pelas telas
  (dashboard nos 3 períodos, filtros, busca, animais e opções, lotes, locais, entradas/opcoes, pesagens, estoque,
  alimentação, financeiro e painel, vendas, compras, fornecedores, manejo, sanidade, reprodução, atividades, equipe,
  alertas, relatórios de cada chave e `.csv`, configurações) responde 200 com listas vazias, sem `NaN`, sem `null` onde a
  web espera número. Corrigir o que quebrar (divisão por zero, `MAX()` nulo etc.) sem mudar o resultado com dados.
- Perfil Campo sem `funcionarioId` (`app.mjs:817`, equipe/ponto): "minhas tarefas" vazio, sem erro.

**B3. `createApp` com `dbSessao` e `modo`.**
- `src/app.mjs`: opções `dbSessao = db` e `modo = "cliente"`. Login, logout, sessão e o middleware de sessão usam
  `dbSessao`; o resto continua usando `db`. `GET /api/sessao` devolve também `modo: req.modoFazenda ?? modo`.
  O login devolve também o cookie de apagar `fazenda_modo` (D5).
- `GET /api/inicio` (D12), só contagens com SQL fixo, sem parâmetro do usuário.
- Testes: `tests/login.test.mjs` continua verde sem mudança; novo caso: `dbSessao` diferente de `db` -> login no banco A,
  dados lidos do banco B.

**B4. Despachante de modos `src/modos.mjs`.**
- `criarServidorDoisModos({ dbCliente, dbDemo, hoje, agora, hostsExtras, cookieSeguro })`: cria os 2 apps
  (`auth: true`, `dbSessao: dbCliente`) e o app de fora com:
  - `criarChecarHost(hostsExtras)` em `/api`;
  - `POST /api/modo` (D6): sessão conferida em `dbCliente`, só JSON, corpo `{ modo }` validado com lista fixa, cookie como
    em D6, nunca reflete o valor recebido;
  - login/logout/sessão sempre para o app do cliente; logout apaga também `fazenda_modo`;
  - trava D7 (409) para `POST/PUT/PATCH/DELETE` com `x-fazenda-modo` diferente do modo do cookie;
  - o resto: `req.modoFazenda = modo` e entrega ao app do modo.
- `src/auth.mjs`: `COOKIE_MODO = "fazenda_modo"`, `cookieModo(valor, { apagar, seguro })`, `lerModo(cabecalho)`
  (só `"demo"` vira demo).
- Teste novo `tests/parte11-modos.test.mjs` (dois bancos em memória: cliente vazio + demo com seed):
  1. sem cookie de modo: `/api/dashboard` mostra 0 animais; com `fazenda_modo=demo`: os números da demo;
  2. cadastrar animal em modo demo não aparece no cliente e vice-versa (contagem nos dois bancos);
  3. auditoria da escrita vai só para o banco do modo, com o login real;
  4. a mesma sessão vale nos dois modos; perfil Campo recebe 403 em `/api/financeiro` nos dois;
  5. `POST /api/modo` sem sessão = 401; modo inválido = 400; sem JSON = 415; Origin de fora = 403;
  6. cookie `fazenda_modo=qualquer` = cliente;
  7. trava D7: escrita com `x-fazenda-modo: cliente` e cookie demo = 409 e nada gravado;
  8. busca global, alertas e `/api/relatorios/<chave>.csv` respondem com o banco do modo;
  9. `/api/sessao` traz `modo`; login apaga `fazenda_modo`.

**B5. Reset da demo `src/demo-reset.mjs` (D9).**
- `precisaResetar(dataDoBanco, hoje)` (pura), `resetarDemo(dbDemo, data, senhas)` (= `aplicarSeed`) e
  `agendarResetDemo({ dbDemo, senhas, hoje, intervaloMs = 300_000 })` que devolve o timer (`unref`).
- Teste novo `tests/parte11-reset.test.mjs`: mexe na demo, roda `resetarDemo` -> voltou ao seed (contagens iguais às do
  seed, auditoria vazia); `precisaResetar` com mesma data = false e com dia novo = true; o banco do cliente passado
  junto não é tocado.

**B6. `server.mjs`, migração da produção e scripts (D10, D11).**
- `src/db/caminho.mjs`: `CAMINHO_CLIENTE_PADRAO = data/fazenda-cliente.db`.
- `server.mjs`: valida `DB_PATH` e `DB_PATH_CLIENTE` com `caminhoDeResetPermitido` e exige caminhos diferentes;
  backup único D11 (função nova `backupAntesDaParte11` em `src/db/abrir.mjs`, testável com arquivos numa pasta temporária
  dentro de `app/api/data/`); abre o cliente com `{ producao, recriar }` e a demo com `{ producao: false }`;
  `prepararCliente`; `sincronizarSenhas` só no cliente; reset da demo ao subir + agendamento; sobe `criarServidorDoisModos`;
  fecha os dois bancos ao sair. Log sem senha.
- `app/api/scripts/zerar-cliente.mjs` + script `cliente:zerar` em `app/api/package.json` e `app/package.json` (D10).
- `tests/parte10-start.test.mjs` / `parte10-producao.test.mjs`: ajustar só o que depender de um único banco, sem afrouxar
  regra. Teste novo do backup D11: demo com auditoria e sem cliente -> cria a cópia; cliente já existente -> não cria.
- Versão: `app/package.json` e `app/package-lock.json` -> 0.13.0.

### Frontend (frontend-dev), depois do backend. Commit: "Web: boas-vindas, chave e faixa do modo demonstração (Parte 11)"

**F1. Modo no servidor do Next.** `app/web/lib/api.ts`: `chamar` repassa também o cookie `fazenda_modo`;
`buscarInicio()` para `/api/inicio`; tipo `Sessao` ganha `modo`, tipo `Inicio` novo em `lib/tipos.ts`.
`app/layout.tsx`: `<body data-modo=...>` e passa `modo` ao `Shell`.

**F2. Chave e faixa.** `components/Shell.tsx` + novo `components/shell/ChaveModo.tsx` (cliente): chave
"Modo demonstração" fixa na barra lateral (`role="switch"`, `aria-checked`, funciona com a barra recolhida e na gaveta),
que faz `POST /api/modo` e depois `router.refresh()` (e vai para `/` ao voltar para a fazenda do cliente).
Novo `components/shell/FaixaDemo.tsx`: faixa amarela fixa no topo do conteúdo (fundo amarelo claro, borda e texto
`#b7791f`), texto de D-objetivo 3 e o botão "Voltar para minha fazenda". Mesmo componente de troca usado pelo botão
"Ver demonstração" (nenhum botão sem ação).

**F3. Trava D7 no navegador.** `lib/envio.ts` (`enviarJson`), `FormAnimal.tsx` e `SelectCategoria.tsx` mandam
`x-fazenda-modo` lido de `document.body.dataset.modo`; em 409 mostram a mensagem da API. Login e sair não mandam.

**F4. Boas-vindas.** Novo `lib/boasVindas.ts` (puro: textos de D13, `telaVazia(tela, contagens, temFiltro)`,
`botaoComecar(tela, perfil, contagens)`), novo `components/BoasVindas.tsx` (título "Bem-vindo à sua fazenda",
o que a tela faz, 3 passos numerados, botão de começar, botão "Ver demonstração") e `components/VazioSimples.tsx`.
Usar em `app/page.tsx`, `app/animais/page.tsx`, `app/lotes/page.tsx`, `app/pesagens/page.tsx`, `app/estoque/page.tsx`,
`app/financeiro/page.tsx` (boas-vindas no lugar do conteúdo vazio) e o vazio simples nas listas de Manejo (abas),
Alertas, Locais, Equipe, Compras, Vendas e Relatórios. Em modo demonstração nunca aparece boas-vindas.
Cores e fontes do CLAUDE.md, responsivo (grade de 1 coluna no celular).
- Teste novo `app/web/tests/boasVindas.test.ts`: as 6 telas têm 3 passos e botão; todo `href` está numa lista de rotas
  que existem (`app/web/app/**/page.tsx`, conferido com `fs`); Campo sem permissão não recebe botão de começar;
  com filtro não é boas-vindas; Pesagens sem animais aponta para `/animais/novo`.
- Teste `app/web/tests/envio.test.ts`: caso novo do 409 de troca de modo (mensagem da API aparece).

### Segurança (seguranca), depois do front. Commit de correções: "Segurança: ... (Parte 11)"

Revisar o diff `main...HEAD`, com foco em:
1. **Isolamento:** nenhum caminho de código usa o banco errado (reset só na demo; `sincronizarSenhas` só no cliente;
   rotas de dados só no `db` do app do modo); escrita sem cabeçalho não muda de banco por surpresa.
2. Cookie `fazenda_modo`: HttpOnly, SameSite=Lax, Secure em produção, valor de lista fixa, nunca refletido;
   `POST /api/modo` com sessão, só JSON e Host/Origin checados (sem CSRF por formulário de outro site).
3. Perfil Campo: mesmas restrições nos dois modos; `/api/inicio` não vaza valor em R$.
4. Produção: backup D11 antes de qualquer `DELETE/DROP` no arquivo antigo; `DB_PATH` e `DB_PATH_CLIENTE` iguais =
   recusa; `FAZENDA_RECRIAR_BANCO` não apaga o cliente sem backup; `cliente:zerar` recusa em produção.
5. SQL parametrizado; sem `dangerouslySetInnerHTML`; nenhum segredo, `.env` ou `.db` no diff; logs sem senha.
6. Regras de negócio: nada de dupla contagem nem estoque/GMD alterados; `parte2-igual.test.mjs` intocado.

### Portão (Antonio)

`npm test` (contagem API e web), `npm run check`, leitura do diff inteiro, parecer da seguranca sem pendência grave,
versão 0.13.0, `parte2-igual.test.mjs` sem mudança, atualizar a tabela de partes do `CLAUDE.md`.

## O que o usuário testa (local, dentro de `app/`)

```
npm.cmd install
npm.cmd run cliente:zerar   (opcional: volta ao "primeiro acesso")
npm.cmd run dev
```

1. Entrar com `admin` / `fazenda-admin`: a Visão geral mostra "Bem-vindo", os 3 passos e "Cadastrar primeiro animal".
2. Abrir Animais, Lotes, Pesagens, Estoque e Financeiro: cada um com suas boas-vindas. Manejo, Alertas etc.: vazio simples.
3. "Ver demonstração": aparece a Fazenda Horizonte com os números de sempre e a faixa amarela; a chave da barra lateral
   fica ligada. Cadastrar um animal na demo.
4. "Voltar para minha fazenda": o animal da demo **não** aparece. Cadastrar um animal na sua fazenda; ligar a demo: ele não aparece lá.
5. Parar e subir de novo o `npm.cmd run dev`: a demo volta ao original; o animal da sua fazenda continua.
6. Entrar como `campo` / `fazenda-campo`: boas-vindas sem botão de cadastro onde ele não pode; a chave funciona; Financeiro continua sem acesso.

No Railway (depois do merge, quando o usuário quiser): o deploy cria a fazenda vazia do cliente; o log mostra se fez a
cópia `fazenda-demo-backup-parte11-...db`. Nenhuma variável nova.

## Fora do escopo

Cadastro do nome/município da fazenda do cliente, importar dados da demo para a fazenda do cliente, vários clientes
por servidor, reset da demo em horário configurável, teste de tela no navegador.
