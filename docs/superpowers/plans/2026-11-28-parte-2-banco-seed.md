# Parte 2 — Banco + dados fictícios; dashboard com números reais da demo — Plano de implementação

> **Para quem executa:** use superpowers:subagent-driven-development (ou superpowers:executing-plans), tarefa por tarefa. Passos em checkbox (`- [ ]`).
> **Status:** aguardando autorização do usuário. Nada é executado antes disso.

**Goal:** a API passa a ter um banco SQLite com os dados fictícios da Fazenda Horizonte (68 animais, 3 lotes, pesagens, estoque, financeiro, alertas). O Dashboard "Visão geral" mostra números e gráficos calculados desse banco, e os filtros Período, Espécie e Lote funcionam de verdade. Um comando apaga tudo e recria a demo do zero.

**Architecture:** o banco é um arquivo SQLite aberto pela API com `node:sqlite` (já vem no Node 24.21; nada a instalar). O esquema fica num arquivo `.sql` e o seed num gerador determinístico em JavaScript. As contas do dashboard são consultas SQL na API (`GET /api/dashboard`), porque regra de negócio fica no servidor (spec 32). A página `/` do Next vira página de servidor: lê os filtros da URL (`/?periodo=30&especie=bovino&lote=2`), busca o JSON na API e desenha cards e gráficos. Os gráficos são SVG feitos por nós, sem biblioteca.

**Tech Stack:** o mesmo da Parte 1 + `node:sqlite` (SQLite 3.53, embutido no Node). Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-11-28-mvp-fazenda-design.md` (Parte 2) e `Especificacao_MVP_Gestao_Fazenda_Demo.md` seções 4 (dashboard), 6 (lotes e locais), 7.2 (GMD), 9.3 (saldo vem das movimentações), 13.4 (sem dupla contagem), 18 (alertas), 22 (dados fictícios), 29 (consistência), 32 (seed central, regra no backend).

---

## Decisões (em português simples)

| Decisão | Por quê | Se estiver errada, custa |
|---|---|---|
| **O arquivo do banco fica em `app/api/data/fazenda-demo.db`** e não vai para o git (o `.gitignore` já tem `*.db`). Dá para trocar o caminho com `DB_PATH`. | Fica junto da API, fácil de achar e de apagar. | Nada: é só mudar o caminho. |
| **O esquema é um arquivo `schema.sql`.** A API o aplica ao abrir o banco e grava um número de versão dentro do banco (`PRAGMA user_version`). Se a versão do arquivo for mais velha que a do código, a API **apaga e recria a demo sozinha**. | Nesta fase o banco só tem dados fictícios e é descartável. Assim cada parte nova pode mudar tabelas sem dor. | Quando entrar dado real do cliente, isso vira migração de verdade. Fica anotado para essa hora; até lá, nenhum dado real existe. |
| **Comando para resetar a demo:** `npm.cmd run demo:reset` (na pasta `app`). Ele apaga o arquivo e recria tudo a partir do seed central. Se o banco não existir, a API cria e semeia na primeira vez que sobe. | Um único lugar para os dados fictícios (spec 32). Antes da apresentação basta um comando. | Nada. |
| **Datas relativas ao dia do reset**, não fixas. O seed recebe uma "data de referência" (hoje, no reset) e cria tudo como "há 75 dias", "há 3 dias", "daqui a 5 dias". Os testes passam uma data fixa e ficam sempre iguais. | Com datas fixas, os alertas ("vacina em 5 dias", "sem pesagem há 60 dias") e o filtro "últimos 30 dias" ficariam errados se a demo fosse aberta em outro dia. Rodando o reset na manhã de 02/12, tudo fica atual. | Se esquecerem o reset, as datas ficam alguns dias atrasadas. Nada quebra, só os prazos ficam um pouco diferentes. O dia do reset fica gravado e aparece no rodapé do dashboard ("dados gerados em 02/12/2026"). |
| **Dinheiro em centavos inteiros** (`valor_centavos`). Peso em kg com uma casa decimal. | Evita erro de arredondamento em soma de dinheiro (spec 32: validar valores monetários). | Nada. |
| **Números são sempre calculados, nunca guardados prontos.** Saldo de estoque = soma das movimentações. Peso atual = última pesagem. Animais ativos = contagem por status. | Spec 9.3 e 29: o saldo vem do histórico, e um número nunca contradiz outro. | Consultas um pouco maiores. Com 68 animais isso não pesa. |
| **Sem dupla contagem (spec 13.4 e 29):** a compra de ração gera **uma** despesa e **uma** entrada de estoque, ligadas entre si. O consumo de ração baixa o estoque e marca o lote, **sem** criar despesa. A venda do animal gera **uma** receita e muda o animal para "vendido", sem apagar a ficha. | É a regra que o cliente vai cobrar. Os testes conferem. | Se a regra estiver errada, o financeiro mostra valor dobrado. Por isso há teste específico. |
| **Gráficos em SVG próprio**, sem biblioteca. São três: barras (rebanho), linha (peso médio) e barras lado a lado (receitas × despesas). | São três desenhos simples. Não entra pacote novo, nada vem de fora e as cores do design ficam garantidas. | Sem animações nem dicas ao passar o mouse. Cada gráfico tem os números escritos ao lado (lista ou tabela pequena), o que também ajuda na leitura. |
| **Filtros pela URL** (`?periodo=&especie=&lote=`). Trocar um filtro atualiza a página na hora, sem botão "Aplicar". | O link guarda o filtro, o botão Voltar funciona e a regra continua na API. | Nada. |
| **Período:** "Últimos 30 dias" (padrão), "Últimos 90 dias" e "Últimos 12 meses", contados a partir de hoje. | O seed espalha os dados por cerca de 120 dias, então trocar o período muda os números de forma visível. | Nada. |
| **Espécie e Lote filtram o rebanho, o peso e as atividades. Financeiro e estoque continuam mostrando a fazenda toda**, com o aviso "Fazenda toda — não filtra por espécie/lote" quando houver filtro. | Despesas como combustível e mão de obra não são de uma espécie. Dividir isso (rateio) está fora do MVP (spec 13.6). Mostrar só uma parte daria um resultado enganoso. | Se o cliente quiser o financeiro por lote, isso entra na Parte 7 (custo por lote). |
| **Lote e espécie incompatíveis** (ex.: Espécie = Ovinos e Lote = Confinamento bovino): a tela troca o lote para "Todos" quando a espécie muda. Se mesmo assim chegar pela URL, a API responde com zero e a tela diz "Nenhum animal com esses filtros". | Nunca fica um número sem explicação. | Nada. |
| **API fora do ar:** o dashboard continua abrindo. Os cards ficam com "—" e aparece o aviso "Não foi possível carregar os dados da demo. A API está ligada?". | Spec 29, item 15: toda situação tem um retorno claro. | Nada. |

### O que entra agora × o que fica para depois

**Entra agora** (só o que o dashboard precisa para mostrar números consistentes):
`fazenda`, `locais`, `lotes`, `animais`, `pesagens`, `produtos`, `movimentacoes_estoque`, `lancamentos` e `alertas`.

**Fica para depois.** Cada parte acrescenta suas tabelas e aumenta o seed:

| Assunto | Parte |
|---|---|
| Histórico de mudança de lote/local do animal | 4 |
| Tabelas próprias de compra/venda e de fornecedores/clientes (agora a compra e a venda aparecem como lançamentos com origem marcada) | 7 |
| Eventos sanitários, eventos reprodutivos, funcionários e tarefas | 8 |

Os alertas sobre esses assuntos (vacina, parto) entram agora só como texto do alerta. O bloco "Atividades recentes" mostra entradas, vendas, pesagens, movimentações de estoque e lançamentos. As tarefas da equipe chegam na Parte 8.

**Nenhuma tela nova** nesta parte: só o Dashboard muda. As páginas do menu continuam "Em construção".

### Dados do seed (spec 22)

- **Fazenda Horizonte (fictícia):** município fictício "Campo Verde / MS", 850 ha, marcada como fictícia no banco (spec 29, item 14).
- **Locais:**
  - Pasto 1 (recria)
  - Pasto 2 (equinos)
  - Piquete dos ovinos
  - Confinamento
  - Curral de manejo
  - Galpão/depósito
- **Lotes:**
  - "Recria bovinos", com BOI-001 a BOI-025, no Pasto 1.
  - "Confinamento bovinos", com BOI-026 a BOI-040, no Confinamento.
  - "Ovinos", com OVI-001 a OVI-020, no Piquete dos ovinos.
  - Os equinos EQU-001 a EQU-008 ficam sem lote, no Pasto 2 (spec 22: equinos individuais).
- **Animais:** 40 bovinos, 20 ovinos e 8 equinos (68), com raça, sexo, nascimento e data de entrada.
  - BOI-031 a BOI-040 vieram de **uma compra** (um lançamento de despesa "Compra de 10 garrotes", ligado ao lote de confinamento).
  - **BOI-040 foi vendido** (uma receita ligada ao animal; status "vendido"; a ficha continua no banco).
  - Resultado: **67 animais ativos** (39 bovinos, 20 ovinos, 8 equinos). *(Ver decisão D1 do usuário.)*
- **Pesagens:**
  - Bovinos e ovinos têm pesagem de entrada e mais 2 pesagens.
  - Equinos têm 1 pesagem; EQU-003 tem a última pesagem há mais de 60 dias, e isso alimenta um alerta.
  - Pesos e ganho por dia plausíveis:
    - recria: entrada de 220 a 300 kg, ganho de cerca de 0,6 kg/dia;
    - confinamento: 360 a 420 kg, cerca de 1,3 kg/dia;
    - ovinos: 25 a 40 kg, cerca de 0,15 kg/dia;
    - equinos: 380 a 450 kg.
  - A variação entre animais vem de um sorteio com semente fixa: todo reset gera os mesmos pesos.
- **Estoque (3 produtos):**

  | Produto | Mínimo | Entrada (compra) | Consumo |
  |---|---|---|---|
  | Ração de confinamento | 2.000 kg | 6.000 kg | por semana, ligado ao lote Confinamento |
  | Ração ovinos | 300 kg | 1.000 kg | ligado ao lote Ovinos |
  | Suplemento mineral | 300 kg | — | termina **abaixo do mínimo** |

  Cada entrada tem a **sua** despesa ligada.
- **Financeiro (cerca de 120 dias):**
  - Despesas: compra dos 10 garrotes, as compras de ração e suplemento, combustível, veterinário, mão de obra, manutenção e frete.
  - Receita: a venda do BOI-040.
  - Todo lançamento automático (compra/venda) guarda de onde veio (spec 29, item 11).
  - No período, o resultado pode dar negativo, o que é normal num trimestre com compra de animais. O card mostra o sinal e a cor certos e o rótulo "Resultado simplificado (receitas − despesas)".
- **Alertas (5)** e quando cada um vence:

  | Alerta | Status | Prazo |
  |---|---|---|
  | Suplemento mineral abaixo do mínimo | novo | — |
  | Vacina aftosa do lote Recria | novo | em 5 dias |
  | Vermifugação dos Ovinos | visto | em 10 dias |
  | EQU-003 sem pesagem há mais de 60 dias | novo | — |
  | Previsão de parto da OVI-007 | novo | em 18 dias |

  O teste confere que o alerta de estoque bate com o saldo calculado e que o do EQU-003 bate com a última pesagem dele.

### Como cada card e bloco passa a funcionar

| Card / bloco | De onde vem | Filtros que respeita |
|---|---|---|
| Animais ativos | contagem de animais com status ativo | espécie, lote |
| Bovinos · Ovinos · Equinos | contagem por espécie | lote |
| Em confinamento | ativos em lote ou local do tipo confinamento | espécie, lote |
| Peso médio atual | média da última pesagem de cada ativo | espécie, lote |
| Estoque de ração | saldo em kg (entradas − consumos) e valor estimado (saldo × custo médio das entradas) | — (fazenda toda) |
| Despesas do período / Receitas do período / Resultado simplificado | soma dos lançamentos pela data de competência dentro do período | período |
| Rebanho por espécie (barras) | contagem por espécie | lote |
| Peso e evolução (linha) | peso médio por mês das pesagens | espécie, lote, período |
| Movimentação financeira (barras lado a lado) | receitas × despesas por semana (30 dias) ou por mês (90 dias e 12 meses) | período |
| Estoque crítico (lista) | produtos com saldo abaixo do mínimo | — |
| Agenda e alertas (lista) | alertas novo/visto, por data | — |
| Atividades recentes (lista, 8 itens) | últimas entradas e vendas de animais, pesagens, movimentações de estoque e lançamentos | espécie, lote (só os eventos de animal) |

**Endpoints da API:**
- `GET /api/filtros` responde `{ periodos:[...], especies:[...], lotes:[{id,nome,especie}] }`. A tela monta as opções a partir daqui.
- `GET /api/dashboard?periodo=30|90|365&especie=bovino|ovino|equino&lote=<id>` responde:
  ```
  {
    ficticio: true,
    dataReferencia, periodo: {inicio, fim}, filtros,
    cards: {...},
    blocos: { rebanho, peso, financeiro, estoqueCritico, alertas, atividades }
  }
  ```
  Parâmetro inválido responde 400 `{erro:"..."}` com a mensagem em português.
- `GET /api/health` passa a dizer `parte: 2` e `banco: "ok"`.

O Next (lado servidor) chama a API direto em `http://127.0.0.1:4000`, sem guardar resposta em cache. O navegador continua falando só com a porta 3000.

---

## Decisões que o usuário precisa tomar

- **D1. Venda de animal:** vendemos um dos 40 bovinos (BOI-040), e a tela mostra **39 bovinos ativos e 67 animais**? Ou criamos um 41º bovino só para ser vendido, e a tela mostra **40 / 68**? *Recomendo vender o BOI-040*: os IDs ficam exatamente os da spec, e a demo mostra que a venda tira o animal dos ativos sem apagar a ficha.
- **D2. Nome e local:** "Fazenda Horizonte, Campo Verde / MS, 850 ha" serve para a apresentação ou há um nome/local aprovado pelo cliente (spec 22)?
- **D3. Atalho para abrir a demo (proposta opcional):** criar `iniciar-demo.cmd` e `resetar-demo.cmd` na pasta `fazenda`. Com dois cliques eles rodam `npm.cmd run dev` / `npm.cmd run demo:reset`, sem esbarrar na política do PowerShell. *Recomendo sim*: é útil no dia da apresentação. São ~5 linhas cada e não mudam nada no sistema.
- *(Continuam abertas da Parte 1, e não entram nesta parte sem pedido seu: compactar o menu em 1366×768 e o estado da gaveta ao alargar a janela.)*

---

## Global Constraints

- **Somente local**, commits na branch `feat/parte-2-banco-seed`. Merge na `main` só depois de o usuário testar e aprovar. Sem push.
- **Instruções ao usuário sempre com `npm.cmd`** (a política do PowerShell dele bloqueia `npm.ps1`).
- **Sem dependência nova.** `node:sqlite` vem com o Node. Se o Node mostrar um aviso de "experimental" ao abrir o banco, o backend-dev registra isso. Não esconde o aviso sem me avisar.
- **Testes nunca usam o arquivo da demo.** Usam banco em memória (`:memory:`) e data de referência fixa (`2026-12-02`).
- **Consultas sempre com parâmetros** (`prepare(...).all(params)`), nunca juntando texto do usuário no SQL. Os filtros são conferidos contra uma lista do que é permitido antes de chegar à consulta.
- **Nada de telas das Partes 3 a 9.** Nada de cadastro, edição ou login.
- Front: ler `app/node_modules/next/dist/docs/` sobre `searchParams` (assíncrono no 16), páginas dinâmicas, `useRouter`/`useSearchParams` e `fetch` sem cache, antes de mexer.
- Gráficos seguindo a skill `dataviz` (cores dos tokens, número escrito junto, leitura sem cor).
- **Versão do front:** `0.1.0` → `0.2.0`; o rodapé passa a dizer "v0.2.0 · Parte 2". Na API, `parte: 2`.
- Arquivos em LF.

## Review Focus

1. **Consistência:** os mesmos números aparecem iguais em todo lugar, os totais fecham e o teste cruza o SQL com uma conta independente em JavaScript.
2. **Sem dupla contagem:** compra de ração (1 despesa + 1 entrada), consumo (0 despesa), venda (1 receita).
3. **Filtros:** mudam os números certos, deixam os outros como estão e avisam quando não filtram.
4. **Casos de erro:** API desligada, parâmetro inválido e filtro sem resultado.
5. **Segurança:** SQL só com parâmetros, `.db` fora do git, nada exposto fora de 127.0.0.1.

---

## Estrutura de arquivos

```
app/
  package.json                     + script "demo:reset"
  api/
    package.json                   + script "demo:reset"
    data/.gitkeep                  pasta do banco (o .db é ignorado)
    src/app.mjs                    createApp({ db }) — recebe o banco (os testes passam um em memória)
    src/server.mjs                 abre o banco (semeia se vazio/velho) e sobe
    src/db/schema.sql              tabelas, chaves e restrições (CHECK peso > 0, valor >= 0...)
    src/db/abrir.mjs               abrirBanco(caminho), aplicarEsquema, VERSAO_ESQUEMA
    src/seed/gerar.mjs             gerarDadosDemo(dataReferencia) -> objetos puros (determinístico)
    src/seed/aplicar.mjs           grava os dados numa transação
    src/regras.mjs                 gmd(), validação dos filtros, intervalo do período
    src/dashboard.mjs              consultas do dashboard e de /api/filtros
    scripts/reset-demo.mjs         apaga o .db e recria
    tests/health.test.mjs          (ajustado para a Parte 2)
    tests/seed.test.mjs
    tests/regras.test.mjs
    tests/dashboard.test.mjs
  web/
    package.json                   version 0.2.0
    lib/api.ts                     buscarDashboard(filtros), buscarFiltros() — chamadas do servidor para a API
    lib/filtros.ts                 ler/montar ?periodo&especie&lote (função pura)
    lib/formato.ts                 moeda R$, kg, números pt-BR, sinal (função pura)
    lib/graficos.ts                escalas e pontos dos SVG (função pura)
    lib/dashboard.ts               os títulos continuam; card ganha "chave" para achar o valor
    app/page.tsx                   página de servidor: lê searchParams, busca e desenha
    components/Filtros.tsx         vira client component (muda a URL ao trocar)
    components/CardIndicador.tsx   (já aceita valor; ganha estado "negativo")
    components/BlocoReservado.tsx  -> substituído por components/Bloco.tsx (título + conteúdo)
    components/graficos/Barras.tsx, Linha.tsx, BarrasDuplas.tsx
    components/listas/ListaEstoque.tsx, ListaAlertas.tsx, ListaAtividades.tsx
    tests/filtros.test.ts, formato.test.ts, graficos.test.ts, dashboard.test.ts (ajustado)
iniciar-demo.cmd, resetar-demo.cmd (só se D3 = sim)
```

---

## Tarefa 1 — Banco, esquema e seed (backend-dev)

**Files:** `api/src/db/*`, `api/src/seed/*`, `api/src/regras.mjs`, `api/scripts/reset-demo.mjs`, `api/data/.gitkeep`, `api/tests/seed.test.mjs`, `api/tests/regras.test.mjs`, scripts `demo:reset` nos dois `package.json`.

**Interfaces:**
```js
abrirBanco(caminho /* ou ":memory:" */) -> DatabaseSync   // foreign_keys ON, esquema aplicado, recria se user_version < VERSAO_ESQUEMA
gerarDadosDemo(dataReferencia /* "AAAA-MM-DD" */) -> { fazenda, locais, lotes, animais, pesagens, produtos, movimentacoes, lancamentos, alertas }
aplicarSeed(db, dados)          // uma transação; apaga tudo antes
gmd(pesoAnterior, dataAnterior, pesoAtual, dataAtual) -> number | null   // null se faltar dado ou se o intervalo for <= 0
```

TDD:
- [ ] `regras.test.mjs` (falhando primeiro):
  - `gmd` com casos válidos, intervalo zero, intervalo negativo e peso ausente (devolve null);
  - validação dos filtros (aceita 30/90/365 e bovino/ovino/equino; recusa o resto);
  - intervalo do período a partir de uma data.
- [ ] `seed.test.mjs` (data fixa `2026-12-02`, banco `:memory:`), falhando primeiro:
  - **Rebanho:** 40/20/8 com os códigos BOI-001..040, OVI-001..020 e EQU-001..008; 3 lotes com 25/15/20 animais; equinos sem lote; BOI-040 vendido, com a ficha ainda no banco.
  - **Pesagens:** todos os pesos > 0; datas não futuras; cada bovino e ovino com 3 pesagens.
  - **Estoque:** 3 produtos; só o Suplemento mineral abaixo do mínimo; nenhum saldo negativo em nenhum momento.
  - **Sem dupla contagem:** cada entrada de compra tem exatamente 1 despesa ligada, com valor = quantidade × custo; nenhum consumo tem lançamento; exatamente 1 receita de venda de animal, ligada ao BOI-040; a despesa da compra de garrotes é única e está ligada ao lote.
  - **Origem e alertas:** todo lançamento automático tem origem; 5 alertas; os alertas de estoque e de "sem pesagem" batem com os dados.
  - **Determinismo:** rodar o seed duas vezes com a mesma data dá o mesmo resultado.
- [ ] Implementar `schema.sql`:
  - chaves estrangeiras;
  - restrições `CHECK` (espécie, status, peso > 0, valor ≥ 0, quantidade > 0);
  - `fazenda.ficticio = 1`;
  - `fazenda.data_referencia`.
- [ ] Implementar o gerador com o sorteio de semente fixa, `aplicarSeed` e `reset-demo.mjs`. O reset recusa caminho fora de `app/api/data/` e imprime o resumo ("68 animais, 3 lotes, … dados gerados para 02/12/2026").
- [ ] Rodar: tudo verde. Rodar `npm.cmd run demo:reset` duas vezes: dá o mesmo resumo e o `git status` não mostra o `.db`.
- [ ] Commit: `API: banco SQLite local com dados fictícios da Fazenda Horizonte e comando para resetar a demo`.

## Tarefa 2 — Endpoints do dashboard (backend-dev)

**Files:** `api/src/dashboard.mjs`, `api/src/app.mjs`, `api/src/server.mjs`, `api/tests/dashboard.test.mjs`, `api/tests/health.test.mjs`

- [ ] `dashboard.test.mjs` (falhando primeiro), com banco em memória semeado com a data fixa:
  - **Valores padrão (30 dias, sem filtro):** cada card bate com uma conta feita **em JavaScript direto nos dados do gerador**, sem SQL. São duas contas independentes.
  - **Espécie = ovino:** animais = 20, confinamento = 0, peso médio só de ovinos; financeiro igual ao sem filtro e marcado `fazendaToda: true`.
  - **Lote = Confinamento:** 14 ativos.
  - **Períodos:** 90 dias e 12 meses mudam despesas, receitas e resultado; resultado = receitas − despesas.
  - **Blocos:** estoque crítico = [Suplemento mineral]; 5 alertas; atividades com no máximo 8 itens, do mais novo para o mais antigo.
  - **Erros:** `?periodo=7`, `?especie=gato` e `?lote=abc` dão 400 com mensagem em português; `?especie=ovino&lote=<confinamento>` dá 200 com zero e `semResultado: true`.
  - **Filtros e health:** `/api/filtros` lista os 3 lotes com a espécie; `/api/health` dá `parte: 2, banco: "ok"`.
- [ ] Implementar com consultas parametrizadas. `createApp({ db })` recebe o banco. `server.mjs` abre `DB_PATH` (padrão `app/api/data/fazenda-demo.db`) e semeia se estiver vazio.
- [ ] Tudo verde.
- [ ] Commit: `API: endpoints do dashboard e dos filtros calculados a partir do banco`.

## Tarefa 3 — Dashboard com dados reais e filtros (frontend-dev)

**Files:** os de `web/` listados na estrutura.

- [ ] **Ler os docs do Next 16:**
  - `searchParams` assíncrono;
  - página dinâmica;
  - `fetch` com `cache: "no-store"`;
  - `useRouter`/`useSearchParams` em client component (Suspense, se o doc exigir).
- [ ] **Testes primeiro (falhando):**
  - `filtros.test.ts`: lê e monta a URL; valor inválido volta ao padrão; trocar a espécie limpa o lote.
  - `formato.test.ts`: `R$ 12.345,67`, `−R$ 1.234,00`, `412,5 kg`, `6.000 kg`.
  - `graficos.test.ts`: escala, a maior barra ocupa toda a largura, sem divisão por zero com dados vazios.
- [ ] **`app/page.tsx` vira página de servidor:**
  - lê os filtros, chama `buscarDashboard` e `buscarFiltros`;
  - se a API falhar, mostra o aviso e os cards com "—";
  - o selo DADOS FICTÍCIOS continua;
  - no rodapé do conteúdo: "Dados fictícios gerados em DD/MM/AAAA".
- [ ] **`Filtros.tsx`:**
  - selects habilitados, com as opções vindas de `/api/filtros`;
  - trocar o filtro atualiza a URL;
  - sai o aviso "a partir da Parte 2";
  - quando houver filtro de espécie/lote, os cards de financeiro e de estoque mostram "Fazenda toda".
- [ ] **Gráficos e listas:**
  - gráficos SVG com o número escrito e `role="img"` + `aria-label` com o resumo;
  - as listas: estoque crítico (saldo × mínimo, em âmbar), alertas (com status e prazo), atividades (data, o quê, animal/lote).
- [ ] **Versão:** `web/package.json` em 0.2.0 e as duas linhas da raiz do `app/package-lock.json`, se o workspace aparecer lá.
- [ ] `npm.cmd test`, `typecheck`, `lint`, `build` limpos.
- [ ] Commit: `Front: dashboard com números da demo, gráficos e filtros funcionando`.

## Tarefa 4 (só se D3 = sim) — Atalhos de dois cliques (backend-dev)

- [ ] `iniciar-demo.cmd` (abre `app`, roda `npm.cmd run dev`) e `resetar-demo.cmd` (roda `npm.cmd run demo:reset` e pausa para mostrar o resumo), na raiz `fazenda`. Sem nada além disso.
- [ ] Commit: `Atalhos para iniciar e resetar a demo com dois cliques`.

## Tarefa 5 — Conferência no navegador (qa-teste)

Reaproveitar `scratchpad\qa\script\qa.mjs`, ajustado para a Parte 2.

- [ ] `npm.cmd run demo:reset`, depois `npm.cmd run dev`.
- [ ] **Cards:** os números dos 8 cards na tela são iguais aos do `GET /api/dashboard` (comparação automática).
- [ ] **Filtros, um por vez:**
  - Espécie = Ovinos: Animais 20, Em confinamento 0, financeiro com o aviso "Fazenda toda" e o mesmo valor.
  - Lote = Confinamento: 14.
  - Período = 90 dias: despesas mudam.
  - Trocar a espécie limpa o lote.
  - A URL guarda o filtro; o botão Voltar volta ao filtro anterior.
- [ ] **Gráficos e listas:** gráficos aparecem com números; Estoque crítico mostra o Suplemento mineral; 5 alertas; 8 atividades.
- [ ] **Erros:**
  - API desligada: aviso + "—", sem tela quebrada;
  - `/?periodo=7`: volta ao padrão sem erro;
  - `/?especie=ovino&lote=<confinamento>`: "Nenhum animal com esses filtros".
- [ ] **Reset:** apagar o `.db` com o servidor desligado e subir de novo: a API recria e semeia sozinha.
- [ ] Prints 1366 e 390 (dashboard padrão, com filtro de ovinos, API desligada). Console sem erros. Parar tudo no fim.

## Tarefa 6 — Parecer de segurança (seguranca)

- [ ] Diff inteiro da branch.
- [ ] SQL só com parâmetros; filtros validados contra lista permitida; erro sem pilha para o cliente.
- [ ] `.db` ignorado pelo git (`git check-ignore`); o reset não apaga nada fora de `app/api/data/`.
- [ ] API e web continuam em 127.0.0.1; o `fetch` do servidor só vai a `127.0.0.1:4000`.
- [ ] Os `.cmd` (se houver) não executam nada além do esperado.
- [ ] `npm audit`.

## Tarefa 7 — Portão do Antonio

- [ ] Rodar tudo nesta sessão: `npm.cmd test` (anotar N/N da api e do web), typecheck, lint, build e `demo:reset`.
- [ ] Repetir o roteiro de filtros e de erro no navegador. Ler o diff inteiro. Conferir a versão 0.2.0.
- [ ] Entregar ao usuário: arquivos, o que mudou, prints, os números da demo (para ele saber o que vai mostrar) e os comandos.
- [ ] **Só depois que o usuário aprovar:** merge local na `main`. Sem push.

---

## Como o usuário vai usar

```
cd C:\Users\guilh\OneDrive\Documentos\fazenda\app
npm.cmd run demo:reset     (recria os dados fictícios — rodar na manhã da apresentação)
npm.cmd run dev
```
Abrir `http://localhost:3000`. Para parar: Ctrl+C. (Com D3 = sim: dois cliques em `resetar-demo.cmd` e `iniciar-demo.cmd`.)
