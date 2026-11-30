# Fazenda Horizonte — descrição completa do sistema

Documento para análise externa: o que o sistema faz, como funciona, a stack, o modelo de dados, a API, as regras de negócio, a segurança, os testes e o que falta. Reflete o código na branch `fix/pesagens-paginacao` (versão web 0.9.2, 30/11/2026).

---

## 1. O que é

- **O produto:** um **MVP navegável** de gestão de fazenda de pecuária mista (bovinos, ovinos e equinos).
- **Para que serve:** demonstração a um cliente em 02/12/2026.
- **Dados:** todos fictícios, da "Fazenda Horizonte" (MS). O selo "DADOS FICTÍCIOS" aparece nas telas.
- **Objetivo da demo:** mostrar que entrada de animal, pesagem, ração, estoque, manejo, equipe e financeiro **estão ligados entre si**. Um lançamento num lugar reflete nos outros, sem contar o mesmo dinheiro duas vezes.
- **Princípio de honestidade:** tudo o que aparece funciona. O que não existe aparece rotulado como *Simulação*, *Futuro* ou *Descoberta técnica pendente*, nunca como botão sem ação.

**Fora do escopo desta fase:**
- multi-fazenda;
- app mobile nativo;
- uso offline real;
- integração real com balança, RFID, WhatsApp ou e-mail;
- PDF;
- dietas/formulação;
- inventário/ajuste de estoque;
- fiscal/NF-e;
- contas bancárias.

## 2. Stack

| Camada | Tecnologia | Observações |
|---|---|---|
| Telas | **Next.js 16.4.6 + React 19.3.1**, TypeScript 6 (strict), ESLint 9 | App Router; páginas são Server Components (buscam na API no servidor); formulários são Client Components. Roda em `127.0.0.1:3000` e repassa `/api/*` para a API (o navegador nunca fala com a API direto). |
| API / regras | **Node 24 + Express 5.3.0** (ESM `.mjs`, JavaScript puro) | `127.0.0.1:4000`. Única dependência de runtime: `express`. |
| Banco | **SQLite via `node:sqlite`** (embutido no Node 24, sem dependência) | Arquivo `app/api/data/fazenda-demo.db` (fora do git). Versão do esquema em `PRAGMA user_version` (hoje **9**): se o código tem versão nova, a API recria o banco e a demo. Pensado para migrar para Postgres depois. |
| Testes | `node --test` (API: `.test.mjs`; web: `.test.ts` rodando as libs puras direto no Node) | ~223 testes na API e ~201 na web. |
| Monorepo | npm workspaces em `app/` (`api`, `web`) | Scripts: `dev`, `test`, `check` (testes + typecheck + lint + build), `demo:reset`. |

**Visual:**
- cores claras e verdes (fundo `#f4f8f2`, destaque `#2f7a3d`, alerta `#b7791f`);
- fontes Bricolage Grotesque, Figtree e JetBrains Mono;
- gráficos **só de linha**, em SVG próprio, sem biblioteca de gráficos;
- layout responsivo por *container queries*, conferido em 375, 768 e 1280 px.

## 3. Arquitetura e fluxo

```
Navegador ──► Next.js (3000)
               ├─ Server Components: fetch no servidor para http://127.0.0.1:4000/api/... (sem cache)
               ├─ Client Components (formulários): fetch("/api/...") ──► repasse do Next ──► API
               └─ Filtros e páginas na URL (?periodo=90&especie=ovino&pagina=2)
API Express (4000)
  ├─ Proteções: Host/Origin locais (contra DNS rebinding), JSON obrigatório em escrita (contra CSRF), limite de corpo
  ├─ Sessão (cookie HttpOnly) + permissão por perfil
  ├─ Rotas → módulos de domínio (animais, lotes, pesagens, estoque, financeiro, vendas, manejo, equipe, alertas, relatórios...)
  ├─ Validação em regras*.mjs (funções puras, sem banco)
  └─ SQLite: SQL sempre parametrizado; operações compostas numa transação (BEGIN IMMEDIATE)
```

**Organização do código:**
- `app/api/src/`:
  - `app.mjs`: rotas e middlewares;
  - `server.mjs`: sobe o servidor;
  - `db/schema.sql` e `db/abrir.mjs`: esquema e versão;
  - `seed/gerar.mjs` e `seed/aplicar.mjs`: demo determinística;
  - um módulo por domínio;
  - `regras.mjs`, `regras-financeiro.mjs` e `regras-manejo.mjs`: validações e constantes;
  - `auditoria.mjs`;
  - `auth.mjs`.
- `app/web/`:
  - `app/`: páginas;
  - `components/`: componentes de tela;
  - `lib/`: lógica pura testável. Formatação, filtros, gráficos, tipos (`tipos.ts`) e chamadas à API (`api.ts`).

**Dados da demo:**
- O seed é **determinístico** e gera datas relativas ao dia do reset.
- `npm run demo:reset` recria tudo: 1 fazenda, locais, lotes, ~68 animais, ~6 meses de pesagens mensais, compras e consumos de ração, lançamentos, manejos, equipe e alertas.
- Um teste (`parte2-igual.test.mjs`) **congela os números do Dashboard**, para nenhuma mudança alterá-los sem querer.

## 4. Perfis e login

- **2 perfis:**
  - **Administrador:** vê e faz tudo.
  - **Campo/Operador:** opera o rebanho (pesagem, manejo, consumo, ponto). Não vê Financeiro, Compras, Vendas e Equipe, e não grava cadastros (animais, entradas, lotes, locais, produtos e categorias).
- **Contas fictícias**, mostradas na própria tela de login: `admin / fazenda-admin` e `campo / fazenda-campo`.
- **Senha:** scrypt com sal.
- **Sessão:** guardada em tabela, com cookie `HttpOnly`.
- **Freio de tentativas:** contado por login, e o login certo zera a contagem.
- **Permissão:** checada na API, com o caminho normalizado (maiúsculas, barra final e `%XX` não furam a checagem). O menu esconde o que o perfil não acessa. Endereço proibido leva a "Sem acesso".
- **Usuário nos registros:** quem está logado aparece na auditoria e nos registros ("demo" quando a API roda sem login nos testes).

## 5. O que cada tela faz (menu)

### Dashboard (Visão geral)
- **Filtros** de período (30, 90 ou 365 dias), espécie e lote.
- **Semáforo do dia:** Rebanho, Estoque e Caixa (verde ou atenção, com frase) e "o que fazer hoje" a partir dos alertas.
- **Manchete:** uma frase-resumo.
- **4 números à vista:** Animais ativos, Peso médio atual, Estoque de ração e Resultado. Os outros 4 ficam em "Ver mais números": Bovinos·Ovinos·Equinos, Em confinamento, Despesas e Receitas.
- **6 painéis que abrem ao tocar**, cada um com "Ver mais →" para a página do assunto:

  | Painel | O que mostra |
  |---|---|
  | Rebanho por espécie | números e percentual |
  | Peso e evolução | uma linha por lote, 6 meses, só meses com pelo menos 3 pesagens |
  | Movimentação financeira | receitas × despesas por semana ou mês, em linhas, com tabela de valores |
  | Estoque crítico | produtos abaixo do mínimo |
  | Agenda e alertas | pendências abertas |
  | Atividades recentes | últimas movimentações e registros |

- Financeiro e estoque são da fazenda toda: não filtram por espécie ou lote, e a tela avisa.

### Animais
- **Lista:** busca, filtros (espécie, sexo, categoria, lote ou "sem lote", local, status) e ordenação; 20 por página. No celular vira cartões; no PC, tabela.
- **Novo animal:** cadastro simples, sem compra e sem gerar dinheiro. Inclui genealogia (pai e mãe) e categoria por espécie e sexo.
- **Entrada de animal:** compra, nascimento ou transferência de outra fazenda, de 1 a 200 animais de uma vez, tudo ou nada.
  - A compra aceita valor total ou por cabeça.
  - Gera **1 despesa**, com rateio exato em centavos entre os animais.
  - Nascimento e transferência não geram lançamento.
  - Cada entrada tem página de resumo.
- **Ficha do animal**, em abas:
  - Resumo, com linha do tempo e histórico de alterações;
  - Pesagens, com gráfico e GMD;
  - Movimentações;
  - Genealogia;
  - Manejo;
  - Custos;
  - Documentos (fora do MVP).
- **Editar:** alterações com auditoria. Animal nunca é apagado: muda de status (ativo, vendido, morto, baixado).
- **Transferir de lote ou local:** individual ou em grupo, tudo ou nada, com motivo e histórico de origem → destino.
- **"+ Nova categoria":** cria uma categoria que não existe, válida para aquela espécie e para os dois sexos.

### Lotes e Locais
- **Lotes:** cadastro, edição e detalhe.
  - O detalhe mostra animais, peso médio, GMD médio, última pesagem, consumo e custo de ração, e lançamentos do lote.
  - Lote nunca é apagado (é encerrado). Ao mudar o local do lote, os animais vão junto.
  - Tem a tela "Pesar lote".
- **Locais** (pasto, confinamento, baia, depósito...): cadastro e edição.
  - A capacidade **só avisa** quando passa do limite (ex.: "32/30"), sem bloquear.
  - Local nunca é apagado (é desativado).

### Pesagens
- **Lista do período:** filtros, resumo (pesagens, animais pesados, peso médio, anuladas) e **paginação no banco**: 20 por página, resumo por agregação SQL, com índices.
- **Registrar pesagem:** individual ou do lote inteiro.
- **Validações:**
  - Recusa data futura, data anterior à entrada, duas pesagens no mesmo dia, animal inativo e peso acima do limite da espécie (bovino 1.500 kg, ovino 200 kg, equino 1.200 kg).
  - Ganho por dia fora da faixa normal da espécie pede **"Confirmar mesmo assim"**.
- **GMD** = (peso − peso anterior válido) ÷ dias, só com intervalo positivo.
- **Pesagem errada:** é **anulada com motivo**. Continua visível como anulada e sai do GMD, dos gráficos e do Dashboard.

### Estoque e Alimentação
- **Produtos:**
  - categorias fixas (ração, suplemento, sal mineral, milho, silagem, ingrediente, medicamento/vacina, outro) mais as criadas pelo usuário;
  - unidade kg, litro ou unidade, sem conversão;
  - estoque mínimo.
- **Entrada por compra:** gera **1 despesa + 1 entrada no estoque**.
- **Consumo:** sempre **por lote**. Baixa o estoque e atribui o custo ao lote, **sem criar despesa nova**. É recusado se o saldo ficar negativo em qualquer dia, mesmo com data no passado.
- **Saldo** sempre derivado das movimentações. **Valor por custo médio móvel**, que fecha centavo por centavo: comprado = em estoque + consumido.
- **Alerta de estoque mínimo:** abre sozinho quando o saldo cai abaixo do mínimo e fica "resolvido" após uma compra.
- **Alimentação:** consumo e custo por lote e por fornecimento, com custo por cabeça.
- **Na ficha do animal:** custo de alimentação **estimado**, rateado entre os animais presentes no lote em cada dia, considerando as transferências.

### Manejo
- **Sanidade:**
  - vacina, vermifugação, tratamento e exame, para um animal ou um lote;
  - agenda o próximo manejo, que gera alerta;
  - registro errado é anulado com motivo.
- **Reprodução:** cobertura, inseminação, diagnóstico e parto, com previsão de parto que gera alerta.
- **Atividades:** tarefas da equipe, com status e prazo. Atividade atrasada vira alerta.

### Financeiro, Compras e Vendas (só Administrador)
- **Financeiro:**
  - lançamentos de receita e despesa com categoria (fixas + criadas), status (pago, a pagar, cancelado), forma de pagamento e ligação opcional a lote ou animal;
  - filtros e totais por categoria;
  - custo acumulado por lote.
  - Compra e venda de animais **não** podem ser lançadas à mão: entram pelas telas próprias, para não contar duas vezes.
  - Lançamento automático (vindo de compra ou venda) só muda status, pagamento e observação.
  - Nada é apagado: lançamento errado é cancelado e fica fora das somas.
- **Compras:** histórico de compras, mais o cadastro de fornecedores, com detalhe das compras de cada um.
- **Vendas:** venda de 1 ou mais animais (por cabeça, por kg ou total), tudo numa transação:
  - os animais passam a "vendido" e a ficha continua;
  - pesagem de saída opcional;
  - **1 receita**;
  - se houver frete, comissão ou taxas, **1 despesa**.

  Índices únicos impedem receita duplicada.
- **Custo consolidado estimado** por animal e por lote: aquisição + alimentação + sanidade + outros. É só leitura, então não cria lançamento.

### Equipe e Ponto
- **Funcionários:** cadastro com perfil. Funcionário nunca é apagado.
- **Ponto simplificado:** "Meu ponto" (entrada e saída do dia) e histórico com horas.

### Alertas
- **Tipos:** estoque mínimo, vacina, vermifugação, próximo manejo, sem pesagem, previsão de parto, atividade atrasada e despesa acima do limite.
- **Status:** novo, visto, resolvido ou ignorado. A tela tem filtros e contagens.
- **Diferença conhecida:** alguns alertas (atividade atrasada, sem pesagem, despesa acima do limite) só são criados quando alguém abre a tela de Alertas. Por isso o Dashboard pode mostrar menos.

### Relatórios
Oito relatórios, cada um com visualização na tela e download em **CSV**:
- inventário de animais;
- pesagens;
- movimentações;
- entradas e saídas de estoque;
- consumo por lote;
- manejos sanitários;
- receitas e despesas (só Administrador);
- custo por animal e lote (só Administrador).

PDF está marcado como "Futuro".

### Configurações e Integrações (só leitura)
- Dados da fazenda, perfis e permissões, regras dos alertas e últimas alterações da auditoria (só para o Administrador).
- **Integrações com situação honesta:**

  | Integração | Situação |
  |---|---|
  | Balança | descoberta técnica pendente; hoje a pesagem é manual |
  | RFID | descoberta técnica pendente |
  | WhatsApp/e-mail | futuro |
  | Offline | futuro |
  | PDF | futuro |

### Comuns a todas as telas
- Botão **"← Voltar"**: volta para a tela anterior; sem histórico, vai ao Dashboard.
- Tabelas com títulos e valores centralizados (a primeira coluna fica à esquerda); tabelas largas rolam dentro do quadro.
- Formulários com resumo de erros, foco no erro e mensagens em português.

## 6. Regras de negócio centrais (invariantes)

1. **Sem dupla contagem.** Cada operação gera exatamente:

   | Operação | O que gera |
   |---|---|
   | Compra de animal | 1 despesa |
   | Compra de insumo | 1 despesa + 1 entrada de estoque |
   | Consumo | baixa de estoque + custo atribuído ao lote, sem despesa |
   | Venda | 1 receita (+ 1 despesa de venda, se houver) + mudança de status |
   | Custo consolidado | só leitura |

2. **Nada é apagado.** Animal muda de status; lote é encerrado; local é desativado; pesagem e manejo são anulados com motivo; lançamento é cancelado; funcionário é desativado. As rotas DELETE respondem **405** com a explicação.
3. **Estoque derivado** das movimentações, com custo médio móvel e saldo nunca negativo em nenhum dia.
4. **GMD** só com duas pesagens válidas e intervalo positivo.
5. **Auditoria:** toda criação, edição e anulação grava quem, quando e o quê (campo antes → depois). Aparece no "Histórico de alterações" das fichas.
6. **Transações:** operações com várias gravações (entrada, venda, transferência em grupo, pesagem do lote) são tudo ou nada.
7. **Valores em centavos (inteiros)**; rateios distribuem o resto em centavos para a soma bater exata.

## 7. Modelo de dados (SQLite, esquema v9)

| Tabela | O que guarda |
|---|---|
| `fazenda` | nome, município/UF, área |
| `locais` | pastos, confinamento, baias, depósito; capacidade; status |
| `lotes` | espécie, objetivo, local, datas, status (ativo/encerrado) |
| `animais` | código, brinco (único), nome, espécie, raça, sexo, categoria, nascimento, entrada (origem), lote, local, pai/mãe, status, saída, custo de aquisição |
| `movimentacoes_animal` | transferências: origem → destino (lote/local), motivo, usuário |
| `entradas` | entrada de animais (compra/nascimento/transferência) e dados comuns |
| `pesagens` | animal, data, peso, tipo, discrepância confirmada, anulação (quem, quando, motivo); índices `(animal_id, data)` e `(data, id)`; uma válida por animal por dia |
| `produtos` | nome, categoria, unidade, mínimo, status |
| `movimentacoes_estoque` | entrada/consumo, quantidade, custo unitário e total, lote e animais no lote no dia |
| `lancamentos` | receita/despesa, categoria, valor, competência, status, pagamento, origem (manual/compra/venda/estoque), ligações (animal, lote, entrada, venda, movimentação) |
| `vendas`, `venda_animais` | venda e animais vendidos (preço, peso) |
| `fornecedores` | cadastro e categoria |
| `eventos_sanitarios`, `eventos_reprodutivos` | manejos e reprodução, com anulação |
| `funcionarios`, `tarefas`, `ponto` | equipe, atividades, ponto |
| `usuarios`, `sessoes` | login (hash scrypt) e sessões |
| `alertas` | tipo, origem, prazo, status |
| `auditoria` | entidade, registro, ação, usuário, data/hora, mudanças (JSON) |
| `categorias_extras` | categorias criadas pelo usuário por contexto (animal+espécie, produto, fornecedor, receita, despesa); únicas sem diferenciar maiúscula |

`CHECK` constraints no banco reforçam formatos (datas ISO, enums, tamanhos), e a API valida antes.

## 8. API (resumo)

Todas em `/api`; respostas JSON; erros `{ erro, campos? }` com status 400/401/403/404/405/409/413/415.

| Área | Rotas |
|---|---|
| Sessão | `POST /login`, `POST /logout`, `GET /sessao`, `GET /health` |
| Dashboard | `GET /dashboard?periodo&especie&lote`, `GET /filtros` |
| Animais | `GET/POST /animais`, `GET/PUT /animais/:codigo`, `GET /animais/opcoes`, `POST /movimentacoes` (transferência) |
| Entradas | `POST /entradas`, `GET /entradas/:id`, `GET /entradas/opcoes` |
| Lotes/Locais | `GET/POST /lotes`, `GET/PUT /lotes/:id`, `GET /lotes/opcoes`, `GET/POST /locais`, `GET/PUT /locais/:id` |
| Pesagens | `GET /pesagens?…&pagina&porPagina` (paginada), `POST /pesagens` (1 ou lote; 409 pede confirmação), `POST /pesagens/:id/anular`, `GET /pesagens/opcoes` |
| Estoque | `GET /estoque`, `GET /estoque/opcoes`, `POST/GET/PUT /estoque/produtos[/:id]`, `POST /estoque/entradas`, `POST /estoque/consumos`, `GET /alimentacao` |
| Categorias | `POST /categorias` (cria; 409 devolve a existente) |
| Financeiro | `GET /financeiro`, `GET /financeiro/opcoes`, `POST/GET/PUT /financeiro/lancamentos[/:id]`, `GET /compras`, `GET/POST/PUT /fornecedores[/:id]`, `GET/POST /vendas`, `GET /vendas/:id`, `GET /vendas/opcoes` |
| Manejo | `GET/POST /manejo/sanidade`, `GET /manejo/sanidade/:id`, `POST /manejo/sanidade/:id/anular`, `GET/POST /manejo/reproducao`, `…/opcoes` |
| Equipe | `GET/POST /equipe`, `GET/PUT /equipe/:id`, `POST /equipe/ponto`, `POST /ponto/meu`, `GET/POST /atividades`, `GET/PATCH /atividades/:id` |
| Alertas | `GET /alertas`, `PATCH /alertas/:id` (status) |
| Relatórios | `GET /relatorios`, `GET /relatorios/:chave[.csv]` |
| Configurações | `GET /configuracoes` |

## 9. Segurança (estado atual)

- **Rede:** a API e o Next escutam só em `127.0.0.1`. **Host/Origin** precisam ser locais (proteção contra DNS rebinding).
- **Escrita:** só com `Content-Type: application/json`, o que barra `<form>` de outro site (CSRF simples). Há limite de tamanho do corpo.
- **Entradas:**
  - SQL **sempre parametrizado**;
  - validação de tipo, tamanho e formato em todas as entradas;
  - textos de uma linha recusam quebra de linha;
  - campos desconhecidos são recusados;
  - chaves `__proto__` não poluem objetos.
- **Senhas e sessão:** senhas com scrypt; sessão com cookie `HttpOnly`; freio de tentativas por login.
- **Permissão por perfil** na API, com caminho normalizado.
- **Front:** sem `dangerouslySetInnerHTML` com dado do usuário; redirecionamentos só para caminhos internos.
- **Perfil Campo sem dinheiro:** nenhuma resposta da API traz valores em R$ para quem não é administrador. Os campos `...Centavos` vêm `null`, os relatórios perdem as colunas em R$, e o Dashboard esconde os cards de dinheiro, o "Caixa" do semáforo e o painel financeiro. As telas de cadastro mandam o Campo para "Sem acesso".
- **Pendência conhecida:** (B5) `createApp` sobe sem login se alguém esquecer `auth: true`. O servidor real passa `true`.

## 10. Qualidade e testes

- **API (~223 testes):** cobrem regras e validações, invariantes de dinheiro e estoque (sem dupla contagem, conta do custo médio fechando, saldo nunca negativo), transações tudo ou nada, permissões por perfil (inclusive tentativas de furar por caminho), login e freio, paginação (a soma das páginas é igual ao todo; o GMD é igual ao da ficha), categorias novas e o **congelamento dos números do Dashboard**.
- **Web (~201 testes):** libs puras (formatação, filtros na URL, paginação, gráficos, regras de formulário, tipos de resposta da API).
- **Portão de cada entrega:** `npm run check` (testes + `tsc --noEmit` + ESLint + `next build`) mais leitura do diff.
- **QA visual:** feito na fase final, com Edge/Chromium headless em 375, 768 e 1280 px. Lista em `docs/revisao-final.md`.

## 11. Desempenho e escala (honesto)

- **Pensado para a demo:** ~68 animais e alguns milhares de linhas. SQLite local e síncrono (`node:sqlite`).
- **Já otimizado:**
  - lista de pesagens paginada no banco: resumo por agregação, página por `LIMIT/OFFSET` com índice, GMD por busca indexada;
  - lista de animais paginada;
  - relatório de custos lê o banco uma vez só.
- **Pontos que pesariam com milhares de animais:**
  - custo por lote faz várias consultas;
  - ficha do animal calcula o custo de alimentação percorrendo todos os consumos;
  - Dashboard recalcula tudo a cada visita, sem cache;
  - `OFFSET` fica caro em páginas muito fundas.
- **Concorrência:** um processo, um arquivo SQLite, transações `BEGIN IMMEDIATE`. Serve para um usuário ou poucos, não para muitos simultâneos.

## 12. Como rodar

```
cd app
npm install
npm run demo:reset      # recria o banco e os dados fictícios (datas relativas a hoje)
npm run dev             # API :4000 + web :3000 → http://127.0.0.1:3000
npm test                # testes
npm run check           # testes + typecheck + lint + build
```

No Windows com PowerShell restrito, use `npm.cmd`. Requer **Node 24+** (por causa do `node:sqlite`).

## 13. Limitações e próximos passos possíveis

- **Para virar produto (além da demo):**
  - Postgres e migrações de verdade (hoje o banco é recriado ao mudar o esquema);
  - deploy e HTTPS;
  - multiusuário real e gestão de usuários e senhas;
  - backup.
- **Integrações reais:** balança (protocolo/serial), leitor RFID, notificações WhatsApp/e-mail, modo offline para o campo (PWA + sincronização).
- **Regras a decidir:** visibilidade de dinheiro para o perfil Campo (B1–B3); alertas calculados também pelo Dashboard (B7); custos indiretos (salários, energia) no custo por animal.
- **Funcionalidades:**
  - dietas e formulação;
  - inventário e ajuste de estoque;
  - contas bancárias e conciliação;
  - fiscal;
  - PDF;
  - indicadores zootécnicos mais ricos (taxa de prenhez, natalidade, mortalidade, custo da arroba produzida);
  - comparação entre lotes;
  - metas.

## 14. Perguntas para quem for analisar

1. As invariantes da seção 6 cobrem os casos de dupla contagem de uma fazenda real? Falta algum fluxo, como devolução, troca de animal, perda de ração ou nascimento com custo?
2. O modelo de dados da seção 7 aguenta a migração para Postgres e multi-fazenda sem reescrever? O que mudaria primeiro?
3. A divisão de perfis (Administrador × Campo) faz sentido para uma fazenda? Que perfis faltam (veterinário, contador, gerente)?
4. O Dashboard está simples o bastante para quem não costuma olhar painéis? Que 4 números um pecuarista quer ver primeiro?
5. Quais pontos da seção 11 atacar primeiro se o cliente tiver de 1.000 a 5.000 animais?
6. Riscos de segurança além dos listados na seção 9, para quando sair do `127.0.0.1` para a internet?
