# Parte 3 — Animais: lista, cadastro/edição e ficha com linha do tempo — Plano de implementação

> **Para quem executa:** use superpowers:subagent-driven-development (ou superpowers:executing-plans), tarefa por tarefa. Os passos estão em checkbox (`- [ ]`).
> **Status:** aguardando autorização do usuário. Nada é executado antes disso.

**Goal:** a página **Animais** deixa de ser "Em construção". Ela passa a ter:
- uma **lista** dos 68 animais, com busca, filtros e ordenação;
- **cadastro** de animal novo e **edição** dos dados;
- uma **ficha** por animal, com resumo, pesagens (gráfico de linha e GMD), genealogia, movimentações e linha do tempo.

Todo animal criado ou editado aparece no Dashboard na hora.

**Architecture:** segue o mesmo desenho da Parte 2.
- A API (Express + `node:sqlite`) ganha as rotas `/api/animais`, que fazem toda a validação (spec 29).
- As páginas do Next são de servidor: a lista e a ficha leem os filtros e a aba pela URL e buscam os dados na API.
- O formulário de cadastro e edição roda no navegador. Ele envia JSON para `/api/animais` pelo próprio :3000 (o Next repassa para a API) e mostra os erros que a API devolve, campo a campo.
- O esquema do banco sobe para a **versão 2**. A API recria a demo sozinha ao subir; o comando `npm.cmd run demo:reset` faz o mesmo na hora.

**Tech Stack:** o mesmo da Parte 2. **Nenhuma dependência nova.** Os gráficos de linha reaproveitam o componente da Parte 2.

**Spec:** `Especificacao_MVP_Gestao_Fazenda_Demo.md` seções 5 (cadastro, lista, ficha, linha do tempo), 7.2 (GMD), 17 (fotos), 21 (auditoria), 22 (dados fictícios) e 29 (consistência); `docs/superpowers/specs/2026-11-28-mvp-fazenda-design.md` (visual e partes).

**Prazo:** a apresentação é quarta, 02/12. Esta parte tem **cerca de 1 dia de trabalho**. Ficou de fora tudo que pertence às Partes 4 a 8.

---

## Decisões (em português simples)

| Decisão | Por quê | Se estiver errada, custa |
|---|---|---|
| **Lista sem paginação.** São 68 animais e mostramos todos de uma vez, com a contagem "N animais". Por padrão aparecem só os **ativos**; o filtro Status mostra também vendidos e baixados. | 68 linhas carregam rápido, e paginar só atrapalharia a busca na demo. | Se a fazenda real tiver milhares de animais, entra paginação na API (o parâmetro já é previsto). |
| **Busca** por código, brinco ou nome, num campo só. **Filtros:** espécie, sexo, lote, categoria, status e local. **Ordenação:** código, data de entrada ou peso atual, crescente ou decrescente. Tudo fica guardado na URL, como no Dashboard. | É o que a spec 5.2 pede, com o mesmo padrão já usado no Dashboard. | Nada. |
| **Ações por linha: só "Ver ficha" e "Editar".** Registrar pesagem, movimentar e registrar manejo **não aparecem como botão.** Na ficha, as abas dessas funções dizem "Chega na Parte N", como texto e não como botão. | Regra do projeto: nenhum botão sem ação. | Nada. Cada parte acrescenta o seu botão quando a função existir. |
| **No celular, a lista vira cartões** (um por animal, com código, nome, espécie, lote e peso). No notebook e no desktop é uma tabela. Não há rolagem para os lados em nenhuma largura. | Uma tabela com 8 colunas não cabe em 390 px. | Nada. |
| **O código é gerado automaticamente** a partir da espécie (o próximo de BOI-…, OVI-… ou EQU-…). Ele aparece no formulário, mas não pode ser digitado nem mudado. | Evita código repetido e mantém o padrão da spec 22. | Se o cliente quiser digitar o código, basta liberar o campo; a validação de código único já existe. |
| **Campos do cadastro (spec 5.1):** brinco/RFID, nome, espécie, raça, sexo, categoria, nascimento (com a marca "data estimada"), origem, data de entrada, peso de entrada, lote, local, pai, mãe e observações. A **categoria depende da espécie**:<br>• bovino: bezerro(a), garrote, novilha, boi, vaca, touro<br>• ovino: cordeiro(a), borrego(a), ovelha, carneiro<br>• equino: potro(a), égua, cavalo, garanhão | É a spec 5.1. A lista fixa de categorias por espécie evita combinação absurda. | Trocar a lista de categorias é editar uma constante. |
| **Peso de entrada:** quando é informado, o cadastro cria uma **pesagem do tipo "entrada"**, e não um campo solto. | Peso só existe em pesagem (spec 7 e 29). Assim a ficha, o gráfico e o Dashboard o usam sem regra especial. | Nada. |
| **Fronteira com a Parte 5 ("Entrada de animal").** Este cadastro é o **cadastro direto**, para registrar um animal que já está na fazenda: nascimento, transferência ou outro. **Compra não é uma opção aqui** (ver D1). A compra, com valor, fornecedor e despesa no financeiro, é a Entrada de animal da Parte 5. | Se o cadastro direto aceitasse "compra com valor" sem criar a despesa, o financeiro não fecharia (spec 29, itens 9 a 11). Se criasse a despesa, duplicaria a Parte 5. | Se o usuário preferir, o cadastro direto pode aceitar compra e já lançar a despesa. Isso adianta parte da Parte 5. |
| **Pai e mãe:** escolhidos numa lista de animais existentes. A API confere: mesma espécie; pai macho e mãe fêmea; não pode ser o próprio animal; o pai ou a mãe precisa ter nascido antes do filho. Animais vendidos ou mortos podem ser pai ou mãe. | É a spec 5.1 e a regra 29. A genealogia fica sempre coerente. | Nada. |
| **Status na edição: ativo, morto ou baixado (perdido/inativo).** Mudar para morto ou baixado pede data e motivo, e o animal **nunca é apagado** (spec 29, item 3). "Vendido" só acontece pela Venda (Parte 7), porque gera receita. | Evita receita sem lançamento e animal "vendido" sem venda. | Nada. |
| **Lote e local: escolhidos no cadastro. Na edição aparecem só para leitura**, com o aviso "Mudança de lote/local: Parte 4". | Mudar de lote exige histórico de movimentação (spec 6, aceite), e isso é a Parte 4. Editar o lote sem histórico quebraria a regra. | Se o usuário quiser mudar o lote já nesta parte, adiantamos a tabela de movimentações da Parte 4 (cerca de meio dia a mais). |
| **Foto: não há upload nesta parte** (ver D2). A ficha mostra um selo com a espécie e o código, sem fingir foto. A aba "Documentos e fotos" diz "Fora do MVP desta demo". | Spec 17: não simular upload sem armazenamento real. | Se o usuário quiser foto real, gravamos o arquivo em `app/api/data/fotos/` (cerca de meio dia, com cuidados de segurança no upload). |
| **Auditoria mínima agora** (ver D3). Uma tabela `auditoria` guarda, para cada criação ou edição de animal: ação, data e hora, animal, valores antes e depois, e usuário. Até existir login (Parte 8), o usuário fica como "demo". A ficha mostra "Histórico de alterações". | É a spec 21. O cliente vai perguntar "e se alguém mudar o dado?". Custa pouco agora e evita refazer depois. | Se não quiser, basta não mostrar o histórico; a gravação não atrapalha. |
| **Ficha com abas na URL** (`/animais/BOI-012?aba=pesagens`). Cada aba é um link de verdade, e no celular a barra de abas rola por dentro, sem empurrar a página. | O link guarda a aba e o botão Voltar funciona. | Nada. |
| **Dashboard atualizado sem código novo.** Os números do Dashboard já são calculados na hora. Um teste confere que, depois de criar um animal, os ativos passam de 67 para 68 e a espécie e o lote dele sobem 1. | Regra 29.13: os números batem entre as telas. | Nada. |
| **Proteção do formulário:** a API só aceita criar ou editar com `Content-Type: application/json`; qualquer outro tipo recebe 415. | Impede que outra página aberta no navegador envie um formulário escondido para `localhost:3000` (CSRF simples). Não há login ainda. | Nada. |
| **Versão do front 0.2.0 → 0.3.0** (o rodapé mostra "v0.3.0 · Parte 3"). **Esquema do banco 1 → 2.** | Prática da equipe. | Nada. |

### Abas da ficha (spec 5.3): o que tem conteúdo agora

| Aba | Agora | Depois |
|---|---|---|
| **Resumo** | Dados do animal, idade, lote/local, peso atual, último GMD, custo de aquisição (se veio de compra), linha do tempo e histórico de alterações | — |
| **Pesagens** | Gráfico de linha do peso (último ponto destacado), tabela com GMD entre pesagens (só quando o intervalo e os pesos são válidos, spec 7.2) | Registrar pesagem: Parte 5 |
| **Movimentações** | Entrada (data, origem, lote inicial) e saída (venda/morte/baixa), vindas do próprio cadastro | Mudança de lote/local com histórico: Parte 4 |
| **Reprodução/genealogia** | Pai, mãe e filhos cadastrados, cada um com link para a ficha | Coberturas, prenhez e parto: Parte 8 |
| **Manejo e sanidade** | "Chega na Parte 8" | Parte 8 |
| **Alimentação/custos** | Custo de aquisição, quando existe. Texto: "Custo de alimentação por lote: Parte 6" | Partes 6 e 7 |
| **Documentos e fotos** | "Fora do MVP desta demo" | — |

**Linha do tempo (spec 5.4)** com os eventos que já existem no banco, do mais novo para o mais antigo:
- entrada;
- cada pesagem (com o GMD desde a anterior);
- venda, morte ou baixa;
- alterações de cadastro (da auditoria).

Os outros tipos de evento entram nas partes que os criam.

### Dados do seed

Os números da Parte 2 **não mudam**: 67 ativos, pesos, financeiro e alertas continuam iguais. Um teste prova isso. Os campos novos são preenchidos sem mexer no sorteio que gera pesos e valores:
- **Brinco:** "BR-0001" e seguintes.
- **Nome:** só os equinos têm nome (Trovão, Estrela, …).
- **Categoria**, coerente com idade e sexo.
- **Observações** curtas em alguns animais.
- **Genealogia:** uns 6 ovinos jovens com mãe e pai entre os adultos do rebanho, e EQU-008 filho de EQU-001 e EQU-002, respeitando as datas de nascimento.

---

## Decisões que o usuário precisa tomar

- **D1. Origem "compra" no cadastro direto:** *recomendo não oferecer.* A compra fica para a Entrada de animal da Parte 5, que lança a despesa uma vez só. O cadastro direto serve para nascimento, transferência ou outro.
- **D2. Foto do animal:** *recomendo não ter upload nesta parte.* A ficha mostra um selo com a espécie e o código. Upload real fica fora do MVP, a menos que você peça (custa cerca de meio dia).
- **D3. Auditoria (histórico de alterações) já nesta parte:** *recomendo sim.* É pouco trabalho e responde à pergunta "quem mudou o quê" na apresentação.

*Continua fora, como decidido antes: mudança de lote/local (Parte 4), pesagem nova (Parte 5) e manejo (Parte 8).*

---

## Global Constraints

- Branch `feat/parte-3-animais`, só commits locais. Merge e push só se o usuário pedir.
- **Instruções ao usuário sempre com `npm.cmd`.**
- **Validação sempre na API.** O formulário só mostra o erro devolvido; ele não é a regra. Todas as consultas usam parâmetros, e a busca escapa `%` e `_`.
- **Testes** só com banco em memória (`:memory:`) e data fixa. Testes de navegador usam as portas **3200/4200** e um banco de teste próprio. **Nunca mexer nas portas 3000/3100/4000** (processos do usuário).
- **Responsivo** em 360, 390, 430, 768, 820, 1024×768, 1280×720, 1366×768, 1440×900 e 1920×1080: sem rolagem lateral, menu como na Parte 2, formulário em 1 coluna no celular e 2 no notebook, gráficos legíveis (texto com pelo menos 11 px).
- **Visual:** verdes claros (tokens da Parte 1), gráficos seguindo a skill `dataviz`.
- Antes de mexer no Next, ler `app/node_modules/next/dist/docs/` sobre rotas dinâmicas (`[codigo]`), `params`/`searchParams` assíncronos e `notFound`.
- Nada das Partes 4 a 9. Arquivos em LF.

## Review Focus

1. A API recusa todo dado inválido, com mensagem por campo em português.
2. Nenhum botão sem ação; as abas futuras são texto, não botões.
3. O Dashboard reflete o animal criado; os números da Parte 2 continuam iguais depois do seed novo.
4. A auditoria guarda o antes e o depois de verdade.
5. Lista, formulário e ficha funcionam em todas as larguras.

---

## Estrutura de arquivos

```
app/api/
  src/db/schema.sql          animais + brinco, nome, categoria, nascimento_estimado, pai_id, mae_id, observacoes,
                             motivo_saida; status aceita 'morto'/'baixado'; origem aceita 'transferencia'/'outro';
                             tabela auditoria; índice único em brinco (quando preenchido)
  src/db/abrir.mjs           VERSAO_ESQUEMA = 2
  src/regras.mjs             CATEGORIAS por espécie, validarAnimal(dados, contexto) -> { ok, erros:{campo:msg} }
  src/animais.mjs            listar(filtros), ficha(codigo), criar(dados), editar(codigo, dados), opcoes(); grava a auditoria
  src/app.mjs                rotas GET/POST /api/animais, GET /api/animais/opcoes, GET/PUT /api/animais/:codigo
  src/seed/gerar.mjs         campos novos e genealogia, sem mudar os números da Parte 2
  tests/animais.test.mjs, tests/validacao-animal.test.mjs, tests/seed.test.mjs (ajustado), tests/dashboard.test.mjs (+ dashboard reflete)
app/web/
  package.json               0.3.0 (e as linhas do workspace no app/package-lock.json)
  lib/menu.ts                Animais sai da lista "Em construção" (parte 3 entregue)
  lib/animais.ts             filtros da lista <-> URL, montar o JSON do formulário, abas, idade, rótulos
  lib/tipos.ts               tipos de animal, ficha e opções
  app/animais/page.tsx                 lista (servidor)
  app/animais/novo/page.tsx            cadastro
  app/animais/[codigo]/page.tsx        ficha com abas (?aba=)
  app/animais/[codigo]/editar/page.tsx edição
  components/animais/FiltrosAnimais.tsx, TabelaAnimais.tsx (tabela no notebook, cartões no celular),
                     FormAnimal.tsx (cliente), AbasFicha.tsx, LinhaDoTempo.tsx, GraficoPesoAnimal.tsx (reaproveita Linha)
  app/globals.css            estilos da lista, do formulário e da ficha
  tests/animais.test.ts, tests/menu.test.ts (ajustado)
```

---

## Tarefa 1 — Banco, validação e API de animais (backend-dev)

**Interfaces:**
```
GET  /api/animais?q=&especie=&sexo=&lote=&categoria=&status=ativo|vendido|morto|baixado|todos&local=&ordem=codigo|entrada|peso&dir=asc|desc
     -> { total, itens:[{codigo, brinco, nome, especie, raca, sexo, categoria, loteId, loteNome, localNome, status,
                         dataEntrada, pesoAtualKg|null, dataUltimaPesagem|null}] }
GET  /api/animais/opcoes -> { especies, sexos, categoriasPorEspecie, origens, status, lotes:[{id,nome,especie}],
                              locais:[{id,nome,tipo}], proximoCodigo:{bovino,ovino,equino} }
GET  /api/animais/:codigo -> { animal:{...todos os campos, idadeMeses, pai:{codigo,nome}|null, mae:..., filhos:[...]},
                               pesagens:[{data, pesoKg, tipo, gmdDesdeAnterior|null}], pesoAtualKg, gmdUltimo|null,
                               custoAquisicaoCentavos|null, movimentacoes:[...], linhaDoTempo:[{data, tipo, texto}],
                               auditoria:[{dataHora, acao, usuario, mudancas:[{campo, antes, depois}]}] }  | 404 {erro}
POST /api/animais        (JSON) -> 201 {codigo} | 400 {erro, campos:{...}} | 415
PUT  /api/animais/:codigo (JSON) -> 200 {codigo} | 400 | 404 | 415
```
Campos imutáveis na edição: código, espécie, origem, data de entrada, lote e local. Se vierem diferentes, a API responde 400 com mensagem clara.

TDD (testes falhando primeiro):
- [ ] `validacao-animal.test.mjs`:
  - **Obrigatórios:** espécie, sexo, categoria compatível com espécie e sexo, data de entrada.
  - **Datas:** nascimento ≤ entrada ≤ hoje.
  - **Origem:** aceita nascimento, transferência ou outro; "compra" é recusada com a mensagem "use a Entrada de animal (Parte 5)".
  - **Peso de entrada:** maior que 0 e até 1.500 kg.
  - **Lote e local:** o lote precisa ser da mesma espécie; o local precisa existir.
  - **Brinco e textos:** brinco único (quando preenchido); nome e observações com tamanho máximo.
  - **Pai e mãe:** mesma espécie, pai macho e mãe fêmea, não é o próprio animal, nasceu antes.
  - **Status:** morto ou baixado exigem data e motivo; "vendido" é recusado na edição; voltar de morto para ativo é recusado.
  - **Campos imutáveis:** espécie, lote etc. recusados na edição.
- [ ] `animais.test.mjs`:
  - **Lista:** cada filtro; busca por código, brinco e nome (sem diferenciar maiúsculas e acentos simples); `%` na busca é tratado como texto; as 3 ordenações; padrão = só ativos (67).
  - **Ficha:** o BOI-012 tem as pesagens e GMDs certos (conferidos com uma conta independente); genealogia de ida e volta (pai → filhos); 404 para código inexistente.
  - **Criar:** gera o próximo código; com peso, cria a pesagem de entrada; grava a auditoria "criado".
  - **Editar:** grava a auditoria com antes e depois só dos campos que mudaram.
  - **Segurança:** 415 sem JSON.
  - **Dashboard reflete:** depois de criar, ativos = 68 e a contagem da espécie e do lote sobe 1. Depois de marcar morto, volta a 67 e a ficha continua existindo.
- [ ] `seed.test.mjs`: campos novos preenchidos; genealogia válida pelas mesmas regras; **números da Parte 2 iguais** (67, 39/20/8, 14, peso médio, despesas, receitas, alertas).
- [ ] Implementar o esquema v2, `regras.mjs`, `animais.mjs`, as rotas e o seed.
- [ ] `npm.cmd test` em app: tudo verde.
- [ ] Commit: `API: cadastro, edição, lista e ficha de animais com validação e auditoria`.

## Tarefa 2 — Telas de animais (frontend-dev)

- [ ] Ler os docs do Next 16 (rota dinâmica `[codigo]`, `params` e `searchParams` assíncronos, `notFound`).
- [ ] TDD em `lib/animais.ts` (testes falhando primeiro): filtros ↔ URL (valor inválido volta ao padrão); formulário → JSON (vazio vira `null`, números pt-BR "412,5" → 412.5); idade em meses e anos; abas válidas.
- [ ] **Lista `/animais`:**
  - título "Animais", botão "Novo animal", busca e filtros (mudar um filtro atualiza a URL na hora), contagem "N animais", ordenação;
  - tabela no notebook e cartões no celular;
  - em cada linha, "Ver ficha" e "Editar";
  - lista vazia mostra "Nenhum animal com esses filtros"; API fora do ar mostra o aviso da Parte 2.
- [ ] **Cadastro `/animais/novo` e edição `/animais/[codigo]/editar`:**
  - o formulário usa as opções de `/api/animais/opcoes`;
  - a categoria muda conforme a espécie; pai e mãe mostram só animais da mesma espécie;
  - mostra o código que será gerado; na edição, os campos imutáveis aparecem só para leitura, com o motivo;
  - erros da API aparecem ao lado de cada campo e num resumo no topo, e o foco vai para o primeiro erro;
  - ao salvar, vai para a ficha com a mensagem "Animal cadastrado" ou "Alterações salvas";
  - o botão Salvar fica desligado enquanto envia; Cancelar volta.
- [ ] **Ficha `/animais/[codigo]`:**
  - cabeçalho com código, nome, selo da espécie, status e botão "Editar";
  - abas conforme a tabela acima, com a linha do tempo e o histórico de alterações no Resumo;
  - gráfico de linha do peso: reaproveita o componente da Parte 2, último ponto destacado, eixo pelo padrão da Parte 2;
  - animal com 1 pesagem mostra só o ponto e o texto "GMD precisa de duas pesagens";
  - código inexistente leva à página 404.
- [ ] `lib/menu.ts`: Animais sai de "Em construção"; o teste do menu é ajustado (15 páginas em construção).
- [ ] Versão 0.3.0 no `web/package.json` e no `app/package-lock.json`.
- [ ] Conferir no navegador (portas 3200/4200) em todas as larguras das Global Constraints.
- [ ] `npm.cmd test`, typecheck, lint e build sem erros.
- [ ] Commit: `Front: lista, cadastro, edição e ficha de animais`.

## Tarefa 3 — QA no navegador (qa-teste)

- [ ] Banco de teste próprio com reset; API na 4200; web com `API_URL` no build **e** no start, na porta 3200.
- [ ] **Lista:**
  - 67 ativos;
  - busca "BOI-01", busca por brinco e por nome ("Trovão");
  - cada filtro e as combinações;
  - as ordenações (peso decrescente mostra o mais pesado primeiro);
  - filtro na URL e o botão Voltar;
  - status "todos" mostra o BOI-040 vendido.
- [ ] **Cadastro:**
  - cadastrar um ovino com mãe e pai: aparece na lista, abre a ficha certa, mostra a pesagem de entrada;
  - **o Dashboard mostra 68 animais e 21 ovinos**;
  - casos de erro: campos vazios, entrada no futuro, pai fêmea, lote de outra espécie, peso 0, brinco repetido. Cada erro aparece ao lado do campo certo.
- [ ] **Edição:**
  - mudar o nome: o histórico mostra antes e depois;
  - marcar morto com data e motivo: some dos ativos, a ficha continua e o Dashboard volta à contagem anterior.
- [ ] **Ficha:**
  - as abas e o link de cada aba;
  - gráfico e GMD do BOI-012 conferidos com a API;
  - genealogia com links de ida e volta;
  - código inexistente dá 404.
- [ ] **Regressão:**
  - Dashboard da Parte 2 com os mesmos números depois do reset;
  - menu com o link Animais funcionando e os outros "Em construção";
  - API desligada mostra o aviso;
  - console sem erros.
- [ ] **Larguras:** todas da lista, sem rolagem lateral. Prints: lista em 390, 768 e 1366×768; ficha em 390 e 1366; formulário com erros em 390 e 1366.
- [ ] Parar só os próprios processos, apagar o banco de teste e refazer o build sem `API_URL`.

## Tarefa 4 — Segurança (seguranca)

- [ ] Ler o diff inteiro.
- [ ] Conferir:
  - todo SQL com parâmetros (inclusive busca e ordenação: a coluna vem de uma lista permitida);
  - validação completa no servidor, inclusive tamanho máximo dos textos;
  - 415 sem JSON;
  - textos do usuário (nome, observações) sempre escapados no front;
  - auditoria sem dado sensível;
  - nenhuma chamada externa.
- [ ] `npm audit`.

## Tarefa 5 — Portão do Antonio

- [ ] Rodar nesta sessão: testes (anotar N/N), typecheck, lint, build, `demo:reset` num banco de teste, `curl` das rotas e casos de erro.
- [ ] No navegador: cadastro, edição, ficha e o Dashboard refletindo o cadastro. Conferir em 390, 768 e 1366.
- [ ] Ler o diff inteiro. Conferir a versão 0.3.0. Conferir as portas livres no fim.
- [ ] Entregar ao usuário: o que mudou, prints, números e comandos.
- [ ] Merge local na `main` só se o usuário aprovar e pedir. Push só se ele pedir.

---

## Como o usuário vai usar

```
cd C:\Users\guilh\OneDrive\Documentos\fazenda\app
npm.cmd run demo:reset
npm.cmd run dev
```
Abrir `http://localhost:3000/animais`. O reset é necessário porque o banco muda para a versão 2. Se ele for esquecido, a API recria a demo sozinha ao subir.
