# Plano: visual novo do Dashboard e da lista de Animais

- **Data:** 30/11/2026 (demo em 02/12/2026)
- **Branch:** `feat/visual-dashboard-animais`, criada a partir de `fix/pendencias-auditoria` (ela ainda não está na `main`)
- **Autor:** Antonio (tech lead)
- **Situação:** aguardando a autorização do usuário e as respostas de D1 a D9

## Objetivo

Usar as duas imagens de referência como direção visual para a **Visão geral** (`app/web/app/page.tsx`) e para a **lista de Animais** (`app/web/app/animais/page.tsx`). Tudo é feito com os dados e as telas que já existem.

O que fica igual: a identidade (paleta verde clara, fontes, menu lateral e cabeçalho), as regras de negócio, o banco e os números do Dashboard. O que já funciona continua funcionando.

O que entra: hierarquia mais clara, ícones, indicadores com estado, painéis lado a lado, ações rápidas, tabela mais profissional, abas por espécie e paginação numerada.

## Limites (o que este plano NÃO faz)

- **Banco:** sem esquema novo, sem `demo:reset` obrigatório e sem mudança no seed.
- **Dashboard:** `GET /api/dashboard` não muda, e por isso `app/api/tests/parte2-igual.test.mjs` não muda. Nenhum número do Dashboard muda, só a forma de mostrar.
- **API:** a única mudança possível é a **T1** (GMD na lista de animais), e só se D6 for "sim". Ela acrescenta um campo de leitura em `GET /api/animais`.
- **Gráficos:** só de linha (regra do projeto). Nada de rosca, pizza ou barras.
- **Botões sem ação:** nenhum. Importar, a seleção em massa e o "vs. período anterior" ficam de fora ou entram com ação real (ver as decisões).
- **Biblioteca nova:** nenhuma. Os ícones são SVG inline num componente nosso.
- **Perfil Campo:** continua sem nenhum R$. Os cards e o gráfico de dinheiro somem, e os botões de cadastro usam `.so-admin`.

## O que já existe e é reaproveitado

| Peça | Arquivo | Uso no visual novo |
|---|---|---|
| Valores dos cards (texto pronto) | `app/web/lib/dashboard.ts` (`valoresDosCards`, `CARDS`, `cardsPrincipais`, `CARDS_DE_DINHEIRO`) | Os mesmos valores nos cards novos |
| Semáforo e manchete | `app/web/lib/painel.ts` (`semaforo`, `manchete`, `oQueFazer`, `rebanhoVisivel`) | O estado (ok/atenção) e a frase de cada luz vão para o card. A manchete continua. `oQueFazer` alimenta "Alertas e tarefas" |
| Filtro de período, espécie e lote | `app/web/components/Filtros.tsx` | É o seletor "Últimos 30 dias" (já funciona de verdade) |
| Gráfico de peso (linhas por lote) | `app/web/components/graficos/Linha.tsx` + `PainelLinha.tsx` | "Evolução do peso médio", sem mudar o gráfico |
| Receitas x despesas em linha | `app/web/components/graficos/LinhasFinanceiras.tsx` | "Receitas x Despesas" (só administrador) |
| Listas | `components/listas/ListaRebanho.tsx`, `ListaEstoque.tsx`, `ListaAtividades.tsx` | Composição do rebanho, estoque crítico e atividades |
| Painel recolhível que não pula | `components/Recolhivel.tsx`, `components/Bloco.tsx` | "Ver mais números" e os painéis secundários |
| Links "Ver mais" | `VER_MAIS_DOS_BLOCOS` em `lib/dashboard.ts` | O "Ver detalhes" / "Ver todas" de cada painel |
| Filtros da lista (busca com espera, URL, otimista) | `components/animais/FiltrosAnimais.tsx`, `lib/animais.ts` (`trocarFiltroAnimais`, `queryDosFiltros`) | Ganha as abas por espécie e o layout em linha |
| Tabela + cartões (CSS por container) | `components/animais/TabelaAnimais.tsx`, `globals.css` (`.tabela-animais`, `.cartoes-animais`, `@container conteudo`) | A tabela é refeita em cima disso. O celular continua em cartões |
| Paginação 20 por página | `lib/paginacao.ts`, `components/Paginacao.tsx` | Ganha números de página |
| CSV do inventário | `GET /api/relatorios/inventario.csv` + `hrefCsv` em `lib/manejo.ts` | Botão "Exportar" (real, e o Campo também pode) |
| Rotas das ações rápidas | `/pesagens/registrar`, `/manejo/sanidade/novo`, `/estoque/consumo`, `/animais/novo`, `/lotes/novo`, `/financeiro/novo` | Ações rápidas do Dashboard |
| Sessão (nome do usuário) | `buscarSessao()` em `lib/api.ts` | A saudação "Boa noite, Marina!" |
| GMD | `gmd()` em `api/src/regras.mjs`, `ultimoGmdPorAnimal()` em `api/src/pesagens.mjs` | A coluna GMD da lista (T1, se D6 = sim) |

## Desenho proposto

### Visão geral (de cima para baixo)

1. **Cabeçalho.** Saudação pela hora de Brasília com o primeiro nome do usuário ("Boa noite, Marina!", sem o "(fictícia)"), o selo DADOS FICTÍCIOS e a linha da fazenda. Os filtros atuais (Período, Espécie, Lote) ficam à direita no desktop e embaixo no celular.
2. **Manchete:** uma frase, igual a hoje.
3. **4 cards de KPI** com ícone num quadrado verde claro, o valor grande e, no lugar do "vs. período anterior", uma **etiqueta de estado** ("Em dia" ou "Atenção", com ícone e texto, nunca só a cor) e a frase curta do semáforo. É aqui que o semáforo entra, sem bloco próprio (D1). Os cards estão em D2. O card inteiro leva à tela do assunto.
4. **"Ver mais números (N)"**, recolhível e igual a hoje (os outros cards).
5. **Linha 2**, com 2 painéis abertos e lado a lado no desktop:
   - **Composição do rebanho** (D4): espécie, número e %, com a marca de cor, e o link "Ver detalhes" para `/animais`;
   - **Evolução do peso médio**: o gráfico atual de linhas por lote e o link "Ver mais em Pesagens".
6. **Linha 3:**
   - **Administrador:** "Receitas x Despesas" (as linhas atuais, com os totais do período em cima: receitas em verde e despesas em âmbar) e "Alertas e tarefas do dia";
   - **Campo:** "Estoque crítico" no lugar do painel de dinheiro, mais "Alertas e tarefas do dia".
   - **"Alertas e tarefas do dia":** até 5 itens com ícone, título, prazo e **etiqueta do assunto** (Estoque, Manejo, Pesagem, Reprodução, Tarefa, Financeiro), tirada do `tipo` do alerta, que a API já devolve. Embaixo, o link "Ver todas" para `/alertas`.
7. **Ações rápidas** (D5): botões com ícone, todos com destino real e por perfil.
8. **"Mais detalhes"**, recolhível: Estoque crítico (para o administrador) e Atividades recentes, iguais a hoje.
9. Rodapé com as datas dos dados, igual a hoje.

**Responsivo:**

| Largura | Cards | Painéis | Ações rápidas |
|---|---|---|---|
| Celular | 2 por linha (1 por linha abaixo de 360 px) | Um embaixo do outro | 2 por linha |
| Tablet | 2 por linha | 1 por linha até 1023 px | 3 por linha |
| Notebook e desktop | 4 por linha | 2 por linha | 6 em linha (3 para o Campo) |

### Animais

1. **Cabeçalho:** ícone, "Animais", o selo e o subtítulo "Gerencie o rebanho da fazenda". Os botões ficam à direita:
   - "Exportar CSV": link real para o inventário, visível também para o Campo;
   - "Nova entrada" (`.so-admin`);
   - "+ Cadastrar animal" (botão principal, `.so-admin`).

   Importar fica de fora (D3).
2. **Abas-pílula por espécie com contagem:** "Todos 67 · Bovinos 39 · Ovinos 20 · Equinos 8" (status Ativos, o padrão). Elas trocam o filtro `especie` na URL pelo mesmo caminho dos selects (`trocar("especie", …)`, com "Atualizando…"). A contagem respeita os outros filtros (status, busca, lote...). O select "Espécie" sai, porque a aba faz o papel dele (D7).
3. **Linha de filtros:**
   - **Desktop:** a busca larga ("Buscar por brinco, código ou nome") e, na mesma linha, Lote, Categoria, Status e "Limpar filtros". Sexo, Local e Ordenar por ficam numa segunda linha compacta. Nenhum filtro é removido.
   - **Celular:** a busca em cima e os selects em 2 colunas.
4. **Tabela (notebook e desktop):**

   | Coluna | O que mostra |
   |---|---|
   | Animal | Ícone da espécie num quadrado verde claro (D3), o código como link para a ficha e, embaixo, brinco e nome |
   | Espécie · raça | Espécie e raça |
   | Categoria | Etiqueta suave e, embaixo, o sexo |
   | Lote | Lote e, embaixo, o local |
   | Peso atual | Em JetBrains Mono |
   | GMD | Verde com "+" quando positivo, âmbar com "−" quando negativo, "—" sem dado (D6) |
   | Status | Etiqueta, como hoje |
   | Última pesagem | Ícone de calendário e a data |
   | Ações | Botões-ícone "Ver ficha" e "Editar" (`.so-admin`), com `aria-label` e `title` |

   A coluna "Entrada" sai da tabela. A data continua na ficha e na ordenação "Mais recentes/antigos".
5. **Celular e tablet:** os cartões atuais, refeitos com o mesmo conteúdo da linha da tabela: o ícone e o código em cima, a etiqueta de status, uma linha de meta (espécie, categoria, lote), peso + GMD + última pesagem em destaque e os botões Ver/Editar embaixo, com área de toque de 44 px ou mais.
6. **Rodapé:** "Mostrando 1 a 20 de 67" à esquerda. À direita, a paginação numerada (← 1 2 3 … →), com a página atual marcada (`aria-current="page"`). Com uma página só, o rodapé mostra só o "Mostrando".

## Tarefas (na ordem)

Cada tarefa termina com `npm test` e `npm run check` verdes em `app/` e com um commit pequeno.

### T1 — API: GMD na lista de animais (backend-dev, só se D6 = sim)

- **Arquivos:**
  - `app/api/src/animais.mjs`: `listarAnimais` passa a selecionar `a.id` e acrescenta `gmdKgDia` a cada item, reaproveitando `ultimoGmdPorAnimal(db, ids)` de `pesagens.mjs` (68 animais, consultas pelo índice, rápido);
  - `app/web/lib/tipos.ts`: `AnimalDaLista.gmdKgDia: number | null`.
- **Regra:** o GMD da última pesagem válida contra a válida anterior. Pesagem anulada não conta, intervalo zero ou negativo dá `null` (a regra que já está em `gmd()`). Nada muda em status, filtro ou ordenação.
- **Teste** (`app/api/tests/animais.test.mjs`):
  - um animal com 2 pesagens válidas tem o GMD certo;
  - com a 2ª pesagem anulada, o GMD vira `null` ou usa a anterior válida;
  - um animal com 1 pesagem tem `null`;
  - o perfil Campo recebe o campo igual (não é dinheiro).
- **Pronto:** testes da API verdes, `parte2-igual` intocado, commit "API: GMD na lista de animais".

### T2 — Libs puras do visual (frontend-dev)

- **Arquivos:**
  - `app/web/lib/painel.ts`:
    - `saudacao(agora: Date, nome: string | null)`: "Bom dia" (5h a 11h59), "Boa tarde" (12h a 17h59), "Boa noite" (o resto), pelo fuso `America/Sao_Paulo`, com o primeiro nome sem parênteses. Sem nome, só "Boa noite!";
    - `cardsDoTopo(d)`: os 4 cards (D2) com chave, ícone, valor (de `valoresDosCards`), estado e frase (de `semaforo`) e href;
    - `etiquetaDoAlerta(tipo)`: o rótulo do assunto e o ícone, com "Outro" para tipo desconhecido;
    - `acoesRapidas(semDinheiro)`: a lista de ações com rótulo, href, ícone e `soAdmin`.
  - `app/web/lib/animais.ts`:
    - `contagemPorEspecie(itens)`: `{ todos, bovino, ovino, equino }`;
    - `textoGmd(g)`: `{ texto: "+0,850 kg/dia" | "−0,120 kg/dia" | "—", sinal: "positivo" | "negativo" | null }`.
  - `app/web/lib/paginacao.ts`: `paginasVisiveis(atual, total)`, com 1, a atual ±1 e a última, mais "…" nos buracos.
- **Testes:**
  - `app/web/tests/painel.test.ts`:
    - a saudação nas 3 faixas e na virada 11h59/12h00, com o nome "Marina Alves (fictícia)" virando "Marina";
    - `cardsDoTopo` sem R$ quando `semDinheiro`, e com o estado vindo do semáforo;
    - as ações do Campo só com pesagem, manejo e consumo;
    - `etiquetaDoAlerta` para todos os tipos de `TIPOS_ALERTA` e para um desconhecido.
  - `app/web/tests/animais.test.ts`: a contagem por espécie e `textoGmd` (positivo, negativo, zero e null).
  - `app/web/tests/painel.test.ts`: `paginasVisiveis` para 1, 2, 4 e 10 páginas, no início, no meio e no fim. Os testes de paginação já moram nesse arquivo.
  - Se D2 trocar os cards principais, ajustar `tests/dashboard.test.ts` (linha 136) e `tests/painel.test.ts` (linhas 119 a 125) explicando o motivo.
- **Pronto:** testes da web verdes. Ainda nenhuma tela mudou. Commit "Front: libs do visual novo".

### T3 — Ícones (frontend-dev)

- **Arquivo novo:** `app/web/components/Icone.tsx`, com SVG inline de traço (`stroke="currentColor"`), `aria-hidden`, tamanho por prop e cerca de 18 nomes: rebanho, bovino, ovino, equino, peso, estoque, dinheiro, alerta, calendário, olho, lápis, mais, download, pesagem, manejo, lote, consumo e tarefa.
- **Pronto:** typecheck e lint verdes.

### T4 — Visão geral (frontend-dev)

- **Arquivos:**
  - `app/web/app/page.tsx`: a nova ordem das seções. Usa `buscarSessao()` para o nome (é a mesma chamada do layout, sem cache, e é rápida);
  - novos `app/web/components/painel/CardKpi.tsx`, `PainelAlertasDoDia.tsx` e `AcoesRapidas.tsx`;
  - `app/web/components/listas/ListaRebanho.tsx`: o visual de D4;
  - `app/web/app/globals.css`: uma seção nova `/* Visão geral v2 */` com `.kpi`, `.kpi-icone`, `.painel`, `.grade-painel-2`, `.acoes-rapidas`, `.etiqueta-assunto-*` e as faixas de largura acima. Só usa as variáveis de cor que já existem (`--borda`, `--superficie`, destaque, folha, alerta).
- **Fica como está:** `CardIndicador` (em "Ver mais números"), `Bloco` e `Recolhivel` ("Mais detalhes"), `Linha`, `LinhasFinanceiras`, `Filtros`, `VER_MAIS_DOS_BLOCOS`.
- **Sai do Dashboard:** o bloco `SemaforoDoDia`, porque o conteúdo dele passa para os cards e para "Alertas e tarefas" (D1). O arquivo fica no repositório até o usuário aprovar.
- **Campo:**
  - sem o card de Resultado (vira Confinamento, como hoje);
  - sem "Receitas x Despesas" (fica Estoque crítico no lugar);
  - sem o "Caixa" na frase;
  - sem as ações de Novo animal, Criar lote e Lançar financeiro (filtradas por `acoesRapidas(true)` e também com `.so-admin`).
- **Pronto:** testes, typecheck, lint e build verdes. Ao ler o `page.tsx`, nenhum valor `...Centavos` aparece quando `semDinheiro` é verdadeiro. Commit "Front: Visão geral com o visual novo".

### T5 — Animais (frontend-dev)

- **Arquivos:**
  - `app/web/app/animais/page.tsx`: o cabeçalho novo e o botão Exportar (`hrefCsv("inventario")`, um `<a download>`). Busca a contagem por espécie: com espécie escolhida, uma 2ª chamada `buscarAnimais({ ...filtros, especie: null })`; sem espécie, conta a própria lista;
  - `app/web/components/animais/FiltrosAnimais.tsx`: as abas-pílula (prop `contagem`), sem o select Espécie (D7) e com o layout em linha;
  - `app/web/components/animais/TabelaAnimais.tsx`: as colunas e os cartões novos. `EtiquetaStatus` continua exportada, porque outras telas a usam;
  - `app/web/components/Paginacao.tsx`: os números com `paginasVisiveis`. A tela de Pesagens também ganha os números, sem perda;
  - `app/web/app/globals.css`: uma seção nova `/* Animais v2 */`.
- **Fica como está:** a busca com espera, `useOptimistic`, `lerFiltrosAnimais`, as rotas de ficha e edição, `BotaoVoltar`, `.so-admin` e a centralização das tabelas pedida antes.
- **Pronto:**
  - testes, typecheck, lint e build verdes;
  - nome, brinco e raça continuam como texto, sem `dangerouslySetInnerHTML`;
  - commit "Front: lista de Animais com o visual novo".

### T6 — Versão (frontend-dev)

- **O que muda:** `app/web/package.json` e a entrada `web` do `app/package-lock.json` passam de 0.9.3 para **0.10.0**. Se T1 entrar, `app/api/package.json` e a entrada `api` do lock passam de 0.1.0 para 0.2.0.
- **Commit:** junto com T5, ou um commit só da versão.

### T7 — Revisão de segurança (seguranca)

- **Arquivos:** o diff `fix/pendencias-auditoria...HEAD`.
- **O que confere:**
  - nenhum R$ para o Campo (cards, painéis e ações);
  - o href do CSV é fixo (sem dado do usuário na URL);
  - nada de HTML cru;
  - a saudação usa só `usuario.nome`, como texto;
  - T1 continua com SQL parametrizado.
- **Pronto:** nenhuma pendência grave. As correções, se houver, num commit "Segurança: …".

### T8 — Portão e conferência visual rápida (Antonio)

1. Portão normal: `npm test` (anotar a contagem da API e da web), `npm run check`, a leitura do diff inteiro e o `parte2-igual` intocado.
2. Conferência visual em 3 larguras: **390 px** (celular), **820 px** (tablet) e **1440 px** (desktop), com os perfis admin e campo, nas telas `/` e `/animais`. Na lista de animais: página 2, aba Ovinos, a busca "BOI" e "Limpar filtros".
   - Nunca usar as portas 3000 ou 4000 (são do usuário).
   - O banco da conferência é separado, para não mexer no da demo.
   - Os rewrites de `/api` ficam gravados no **build**, por isso builda com `API_URL` apontando para 4200 e rebuilda normal no fim.

   ```powershell
   cd app
   # API de teste na 4200, com banco próprio (arquivo .db dentro de api/data, fora do git)
   $env:PORT_API = "4200"; $env:DB_PATH = "api/data/qa-visual.db"; node api/src/server.mjs   # em segundo plano
   # Build da web apontando para a API de teste e start na 3200
   $env:API_URL = "http://127.0.0.1:4200"; npm.cmd run build -w web
   cd web; npx next start -H 127.0.0.1 -p 3200                                               # em segundo plano
   # ... conferência em http://127.0.0.1:3200 (login admin e campo) ...
   # Depois: parar SÓ os processos das portas 3200 e 4200 e rebuildar normal
   Remove-Item Env:API_URL, Env:PORT_API, Env:DB_PATH
   cd ..; npm.cmd run build -w web
   ```

   Apagar `api/data/qa-visual.db` no fim (ele nunca entra no git).
3. Os acertos visuais encontrados vão para um commit "Front: acertos da conferência visual", e o portão é rodado de novo.

## Mudanças de dados e de números

- **`demo:reset`:** não é necessário (sem esquema novo).
- **Números do Dashboard:** não mudam. A API do Dashboard não é tocada e `parte2-igual.test.mjs` não muda. Se D2 for aceita, muda só **quais** 4 cards aparecem de cara. Todos continuam disponíveis em "Ver mais números".

## Riscos e como evitar

| Risco | Como evitar |
|---|---|
| Voltar a poluir o Dashboard | Só 4 cards, 2 linhas de 2 painéis e as ações. O resto continua recolhido. O semáforo funde-se nos cards, sem bloco extra |
| CSS novo quebrar outras telas | As classes novas ficam em seções próprias, com prefixos novos (`.kpi`, `.painel-v2`, `.animais-v2`). Não mexer em `.card`, `.tabela-animais th/td` usados por outras telas sem conferir com grep |
| Pouco tempo até 02/12 | A ordem T2 → T4 → T5 permite entregar o Dashboard sozinho se o tempo apertar. T1 é opcional (D6) |
| Hora da saudação errada | Fuso fixo `America/Sao_Paulo` com teste |
| Abas por espécie com a contagem errada sob outros filtros | Contar sempre com os mesmos filtros, menos a espécie, com teste da lib |

## Decisões em aberto (vão ao usuário)

| # | Pergunta | Opções | Recomendação |
|---|---|---|---|
| **D1** | O que fazer com o semáforo do topo | (a) fundir nos 4 cards: o estado "Em dia/Atenção" e a frase de cada luz viram a linha de baixo do card, e "O que fazer agora" vira "Alertas e tarefas do dia"; (b) manter o semáforo como está, acima dos cards novos | **(a)**: mesma informação, menos blocos, e fica no lugar do "vs. período anterior" da referência |
| **D2** | Quais 4 cards aparecem de cara | (a) os de hoje: Animais ativos, Peso médio, Estoque, Resultado (o Campo vê Confinamento no lugar do Resultado); (b) como a referência: Rebanho, Estoque, Resultado e **Pendências** (alertas em aberto, já vindos da API, com quantos são urgentes). O Peso médio vai para "Ver mais números", e o gráfico de peso já fica logo abaixo | **(b)**: responde "o que exige atenção" de cara. O Campo vê Rebanho, Estoque, Confinamento e Pendências. Os números não mudam, só a escolha dos cards, e 2 testes de lista são ajustados |
| **D3** | Importar, seleção em massa, miniatura e "⋯" | **Importar:** não existe, (a) fora ou (b) etiqueta "Futuro". **Checkbox:** (a) fora ou (b) seleção na página com "Transferir/Vender selecionados" (as telas já aceitam `?animais=A,B`). **Miniatura:** não há foto, (a) ícone da espécie num quadrado verde claro ou (b) nada. **"⋯":** (a) fora, ficando os ícones Ver e Editar, ou (b) menu com Pesar, Manejo, Transferir e Vender (este só admin), tudo com destino real | **Importar fora, checkbox fora, miniatura = ícone da espécie, "⋯" fora.** A ficha já tem pesar, manejo, transferir e vender. Menos risco a 2 dias da demo e nenhum botão de enfeite |
| **D4** | No lugar da rosca da "Composição do rebanho" | (a) lista grande: espécie, número e % com a marca de cor, sem barra (como a `ListaRebanho` de hoje, mais bonita); (b) a mesma lista com uma régua fina de proporção embaixo de cada espécie | **(a)**: segue à risca "gráfico só de linha" (o comentário da `ListaRebanho` já registra que barras foram evitadas). (b) é mais visual, mas é uma barra |
| **D5** | Ações rápidas no Dashboard | (a) sim, no fim da página: Registrar pesagem, Registrar manejo e Lançar consumo para os dois perfis, mais Novo animal, Criar lote e Lançar financeiro só para o administrador; (b) sim, logo abaixo dos cards; (c) não | **(a)**: tudo tem tela real e o Campo vê só o que pode gravar. "Movimentar estoque" da referência vira "Lançar consumo", que o Campo pode fazer. A entrada de estoque é só do administrador e já está no Estoque |
| **D6** | Coluna GMD na lista de animais | (a) sim, com a T1 (um campo novo de leitura na API e o teste); (b) não, sem a coluna | **(a)**: é o número que o pecuarista mais olha, a regra já existe (`gmd()`) e o risco é baixo |
| **D7** | Abas por espécie e o select Espécie | (a) as abas substituem o select; (b) os dois | **(a)**: um controle só para a mesma coisa |
| **D8** | Seletor "Últimos 30 dias" e "vs. período anterior" | O seletor **já existe e funciona** (o filtro Período). Ele só muda de lugar e de cara. Para a comparação: (a) não mostrar, porque a API não tem o período anterior, e calcular agora mexeria na API do Dashboard e no teste congelado; (b) calcular | **(a)**: no lugar dela entra a etiqueta de estado (D1) |
| **D9** | Saudação "Boa noite, Marina!" | (a) sim, pela hora de Brasília e pelo primeiro nome de quem está logado; (b) não, título "Visão geral" | **(a)**, mantendo "Visão geral" como subtítulo pequeno |

## Ordem de execução e commits

1. Plano (este arquivo). **Não** foi commitado por instrução do pedido: o commit sai junto com a criação da branch, depois da autorização.
2. T1 (se D6 = a), backend-dev: commit "API: GMD na lista de animais".
3. T2 + T3, frontend-dev: commit "Front: libs e ícones do visual novo".
4. T4, frontend-dev: commit "Front: Visão geral com o visual novo".
5. T5 + T6, frontend-dev: commit "Front: lista de Animais com o visual novo (versão 0.10.0)".
6. T7, seguranca: um commit de correções, se houver.
7. T8, Antonio: o portão, a conferência visual e um commit de acertos, se houver.

Depois: atualizar a tabela de partes do `CLAUDE.md` com a linha "Visual do Dashboard e Animais" e mostrar ao usuário o que mudou.
