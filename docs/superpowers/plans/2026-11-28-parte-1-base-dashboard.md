# Parte 1 — Base + Dashboard só com títulos — Plano de implementação

> **Para quem executa:** use superpowers:subagent-driven-development (ou superpowers:executing-plans) e siga tarefa por tarefa. Os passos usam checkbox (`- [ ]`).
> **Status:** aguardando autorização do usuário. Nada deste plano é executado antes disso.

**Goal:** abrir `http://localhost:3000` e ver o esqueleto da demo Fazenda Horizonte: menu lateral com os 14 itens (Manejo com 4 subitens), cabeçalho "Visão geral" com selo DADOS FICTÍCIOS e filtros Período/Espécie/Lote (visíveis, desligados e avisando isso), 8 cards com "—", 6 blocos tracejados, e uma página "Em construção — Parte N" para cada item do menu. Funciona no notebook e no celular.

**Architecture:** pasta `app/` com dois pacotes (npm workspaces): `app/web` (Next.js 16, App Router, servidor de desenvolvimento em :3000) e `app/api` (Express 5 em 127.0.0.1:4000, só `/api/health` nesta parte). O Next repassa `/api/*` para a API (rewrite), então o navegador só fala com :3000 e não há CORS. Um único comando (`npm run dev` em `app/`) sobe os dois. Menu, cards e blocos ficam em arquivos de dados (`app/web/lib/*.ts`) testados com `node --test`; as telas só desenham esses dados.

**Tech Stack:** Node 24.21 (já instalado), npm workspaces, Next.js 16 + React 19 + TypeScript, CSS puro com variáveis (sem Tailwind), fontes via pacotes `@fontsource-variable/*` (ficam no disco, sem internet na hora da demo), Express 5, `node:test`. Sem banco nesta parte.

**Spec:** `docs/superpowers/specs/2026-11-28-mvp-fazenda-design.md` (Parte 1, Visual) e `Especificacao_MVP_Gestao_Fazenda_Demo.md` seções 3 (menu), 4 (dashboard), 29 item 14 (dado fictício identificado), 32 (componentes reaproveitáveis, responsividade).

---

## Decisões (vão para o resumo da entrega)

| Decisão | Motivo | Se estiver errada, custa |
|---|---|---|
| API já nasce com `GET /api/health` | Prova agora que os dois processos sobem juntos e que o rewrite do Next funciona. A Parte 2 só acrescenta o banco, sem mexer em estrutura. | ~40 linhas de código e 1 teste a mais. Remover é apagar uma pasta. |
| Next em **servidor** (`next dev` / `next start`), **sem** `output: 'export'` | A demo é local e a tela vai buscar dados da API em tempo real (Parte 2+). Rewrite `/api/*` só funciona com servidor. | Se um dia for hospedar estático, trocar para export e chamar a API por URL completa com CORS — mudança de 1 arquivo de config + CORS na API. |
| Next 16 (a mesma da equipe) | Equipe já conhece; spec pede Next. | Nenhum específico. Atenção: Next 16 muda APIs — ler `node_modules/next/dist/docs/` antes de escrever código (ver Global Constraints). |
| Fontes por `@fontsource-variable/*`, não `next/font/google` | `next/font/google` baixa da internet no build; se o local da apresentação estiver sem rede, o build quebra. Pacote npm fica no disco. | Pacotes a mais (~1 MB). Trocar é mudar 3 imports. |
| Páginas "Em construção" por **uma rota só** `app/[...slug]/page.tsx` com `generateStaticParams` + `dynamicParams = false`, lendo o mesmo `lib/menu.ts` | Um arquivo em vez de 16; impossível ter item de menu sem página (mesma fonte de dados) e endereço inventado dá 404. | Quando cada módulo ganhar tela própria (Parte 3+), a rota específica (ex.: `app/animais/page.tsx`) tem prioridade sobre o catch-all; basta tirar o item da lista de "em construção". |
| "Manejo" é **título de grupo sempre aberto**, não botão | Regra do design: nada clicável sem ação. Abrir/fechar não é necessário com 4 subitens. | Menu um pouco mais alto. Virar acordeão depois é pequeno. |
| Filtros são `<select disabled>` com aviso "Filtros funcionam a partir da Parte 2" | Mostra o lugar e o formato finais sem fingir que filtram. | Nenhum. |
| Arquivos em **LF** (`.gitattributes` `* text=auto eol=lf`) | Os documentos existentes já estão em LF; projeto novo, sem herança CRLF. | Nenhum relevante no Windows (editores lidam com LF). |
| Versão visível no rodapé do menu (`v0.1.0 · Parte 1`), lida do `package.json` do web | Mesma prática da equipe: o usuário sabe qual entrega está vendo. Cada parte sobe o número do meio (Parte 2 = 0.2.0). | Nenhum. |
| Sem `concurrently`: um script `app/scripts/dev.mjs` (~40 linhas) sobe os dois processos | Evita dependência para algo trivial; o script também confere se as portas 3000 e 4000 estão livres e **para com mensagem** se não estiverem (não derruba nada). | Se der problema no Windows, trocar por `concurrently` (1 dependência). |

**Riscos conhecidos**
- **Porta 3000:** em outro projeto do usuário a porta 3000 é do Remotion Studio, que não pode ser derrubado. O `dev.mjs` só avisa e sai; quem decide é o usuário. (Hoje a porta está livre.)
- **OneDrive:** o projeto fica dentro do OneDrive. A sincronização de `node_modules`/`.next` pode dar erro `EPERM`/arquivo travado no Windows. Se acontecer, pausar a sincronização durante o desenvolvimento; não mover a pasta sem autorização.
- **Arquivo duplicado:** `Especificacao_MVP_Gestao_Fazenda_Demo (1).md` é idêntico ao original. Não entra no git; o usuário decide se apaga.

---

## Global Constraints

- **Somente local.** Git local; sem GitHub, sem push, sem PR. O portão final é commit/merge local, depois da aprovação do usuário.
- Nada da Parte 2 em diante: sem banco, sem seed, sem números, sem login.
- Toda instalação com versão exata (`npm install --save-exact`); `package-lock.json` commitado.
- **Antes de escrever código Next**, o frontend-dev lê em `app/web/node_modules/next/dist/docs/` pelo menos: App Router (layout, page, rotas dinâmicas/catch-all, `generateStaticParams`, `dynamicParams`, `params` assíncrono), `rewrites` no `next.config`, e configuração de ESLint (em Next 16 não há `next lint`; usa-se `eslint` direto com `eslint-config-next`). Anotar no relatório o que mudou em relação ao que esperava.
- Libs em `app/web/lib/` são TypeScript "apagável" (sem `enum`, sem `namespace`, só `import type` entre elas) para rodar direto no Node 24 nos testes.
- Cores só pelos tokens do design (definidos uma vez em `globals.css`): `--fundo #f4f8f2`, `--superficie #ffffff`, `--borda #d3e3cc`, `--destaque #2f7a3d`, `--folha #8cc084`, `--alerta #b7791f`, mais `--texto` e `--texto-suave` (verde-escuro/cinza, contraste AA sobre `--fundo`).
- Fontes: Bricolage Grotesque (títulos), Figtree (texto), JetBrains Mono (valores dos cards).
- API escuta **só em 127.0.0.1**, `x-powered-by` desligado, sem CORS.
- Nenhum `.env` nesta parte; `.gitignore` já cobre `.env*`, `*.db`, `node_modules`, `.next`.
- Não mexer em nada fora de `c:\Users\guilh\OneDrive\Documentos\fazenda`.

## Review Focus (o que o Antonio e a seguranca olham com mais cuidado)

1. Nenhum link sem destino e nenhum botão sem ação (o rastreamento do qa-teste prova isso).
2. Filtros claramente sinalizados como desligados; cards com "—", nunca número inventado.
3. Selo DADOS FICTÍCIOS visível em desktop e celular.
4. Responsivo em 1366 px e 390 px sem rolagem horizontal; menu do celular abre, fecha e fecha sozinho ao navegar.
5. API presa em 127.0.0.1, sem cabeçalho que revele tecnologia, sem dependência com vulnerabilidade alta/crítica.

---

## Estrutura de arquivos (tudo novo)

```
fazenda/
  .gitignore
  .gitattributes
  app/
    package.json              workspaces ["web","api"]; scripts dev, test, check
    scripts/dev.mjs           confere portas 3000/4000 e sobe api + web
    api/
      package.json            express (exato); scripts dev, test
      src/app.mjs             createApp(): Express app com /api/health e 404 em JSON
      src/server.mjs          createApp().listen(4000, "127.0.0.1")
      tests/health.test.mjs
    web/
      package.json            next, react, react-dom, @fontsource-variable/* ; version 0.1.0
      next.config.ts          rewrites /api/:path* -> http://127.0.0.1:4000/api/:path*
      tsconfig.json
      eslint.config.mjs
      app/globals.css         tokens, fontes, layout base, grade responsiva
      app/layout.tsx          html pt-BR + <Shell>
      app/page.tsx            Dashboard "Visão geral"
      app/[...slug]/page.tsx  "Em construção — Parte N"
      app/not-found.tsx       página 404 com link para o Dashboard
      components/Shell.tsx    (client) menu lateral + barra do celular
      components/Filtros.tsx
      components/CardIndicador.tsx
      components/BlocoReservado.tsx
      lib/menu.ts             dados do menu + funções
      lib/dashboard.ts        dados dos 8 cards e 6 blocos
      tests/menu.test.ts
      tests/dashboard.test.ts
```

---

## Tarefa 0 — Repositório local (sessão principal, ordem do Antonio)

**Files:** `.gitignore`, `.gitattributes`

- [ ] `git init -b main` em `c:\Users\guilh\OneDrive\Documentos\fazenda`.
- [ ] Criar `.gitignore` (`node_modules/`, `.next/`, `*.db`, `*.db-*`, `.env*`, `*.log`, `Especificacao_MVP_Gestao_Fazenda_Demo (1).md`) e `.gitattributes` (`* text=auto eol=lf`).
- [ ] Commit inicial em `main`: `.gitignore`, `.gitattributes`, `Especificacao_MVP_Gestao_Fazenda_Demo.md`, `docs/`. Mensagem: `Documentos do MVP: especificação, design aprovado e plano da Parte 1`.
- [ ] `git switch -c feat/parte-1-base-dashboard`. Todo o resto acontece nesta branch.

Commits sempre com: `git -c user.name="Guilherme Morais" -c user.email="guilherme.morais23@outlook.com" commit`, mensagem em português terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Tarefa 1 — API mínima e comando único (backend-dev)

**Files:** `app/package.json`, `app/scripts/dev.mjs`, `app/api/package.json`, `app/api/src/app.mjs`, `app/api/src/server.mjs`, `app/api/tests/health.test.mjs`

**Interfaces:**
- `createApp(): import("express").Express` — sem `listen`, para o teste subir em porta 0.
- `GET /api/health` → `200 {"ok":true,"servico":"api-fazenda","parte":1}`.
- Qualquer outra rota → `404 {"erro":"Rota não encontrada"}` (JSON, nunca página HTML do Express).

Passos (TDD):
- [ ] Criar `app/package.json` (privado, `workspaces: ["web","api"]`, scripts: `dev` = `node scripts/dev.mjs`, `test` = roda os testes dos dois workspaces, `check` = test + tsc + eslint + build do web).
- [ ] `npm install --save-exact express@5 -w api`.
- [ ] Escrever `tests/health.test.mjs`: sobe `createApp()` em porta 0, testa (a) `/api/health` 200 com o JSON exato, (b) `/api/nada` 404 JSON, (c) resposta **sem** cabeçalho `x-powered-by`. Rodar `npm test -w api` → **falha** (app não existe).
- [ ] Implementar `app.mjs` e `server.mjs` (host `127.0.0.1`, porta `4000` ou `PORT_API`). Rodar → **3/3 verde**.
- [ ] Escrever `scripts/dev.mjs`: confere se 3000 e 4000 estão livres (tentando `net.createServer().listen` em cada); se alguma estiver ocupada, imprime "Porta X ocupada por outro programa — feche-o ou avise" e sai com código 1, **sem matar processo**. Se livres, sobe `npm run dev -w api` e `npm run dev -w web` (com `shell: true` no Windows), repassa a saída com prefixo `[api]`/`[web]`, e encerra os dois no Ctrl+C.
- [ ] Commit: `API local: rota /api/health e comando único para subir a demo`.

## Tarefa 2 — Base do Next, tokens e dados do menu/dashboard (frontend-dev)

**Files:** `app/web/package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `app/globals.css`, `lib/menu.ts`, `lib/dashboard.ts`, `tests/menu.test.ts`, `tests/dashboard.test.ts`

**Interfaces:**
```ts
// lib/menu.ts
export type ItemMenu = { rotulo: string; href: string; parte: number; filhos?: ItemMenu[] };
export const MENU: ItemMenu[];                       // 14 itens; Manejo tem 4 filhos e não tem href próprio clicável
export function rotasEmConstrucao(): { slug: string[]; rotulo: string; parte: number }[];
export function encontrarPorSlug(slug: string[]): { rotulo: string; parte: number } | null;

// lib/dashboard.ts
export const CARDS: { titulo: string; dica: string }[];   // 8
export const BLOCOS: { titulo: string; descricao: string }[]; // 6
```
Rotas e parte em que cada uma ganha tela (do design): Dashboard `/` (1) · Animais `/animais` (3) · Lotes `/lotes` (4) · Pesagens `/pesagens` (5) · Manejo: Alimentação `/manejo/alimentacao` (6), Sanidade `/manejo/sanidade` (8), Reprodução `/manejo/reproducao` (8), Atividades `/manejo/atividades` (8) · Estoque `/estoque` (6) · Financeiro `/financeiro` (7) · Compras `/compras` (7) · Vendas `/vendas` (7) · Equipe `/equipe` (8) · Locais `/locais` (4) · Relatórios `/relatorios` (8) · Alertas `/alertas` (8) · Configurações / Integrações `/configuracoes` (9).

Passos:
- [ ] `npm install --save-exact next@16 react react-dom @fontsource-variable/bricolage-grotesque @fontsource-variable/figtree @fontsource-variable/jetbrains-mono -w web` e `npm install --save-exact -D typescript @types/react @types/react-dom @types/node eslint eslint-config-next -w web`. Anotar as versões instaladas no relatório.
- [ ] **Ler os docs do Next 16** listados nas Global Constraints.
- [ ] `package.json` do web: `version: "0.1.0"`, scripts `dev` = `next dev -p 3000`, `build`, `start` = `next start -p 3000`, `test` = `node --test "tests/*.test.ts"`, `lint` = `eslint .`, `typecheck` = `tsc --noEmit`. `tsconfig` com `allowImportingTsExtensions` (os testes importam `../lib/menu.ts`).
- [ ] `next.config.ts` com o rewrite de `/api/:path*`.
- [ ] Escrever os testes **antes** das libs:
  - `menu.test.ts`: 14 itens no topo, na ordem da spec seção 3; Manejo com Alimentação, Sanidade, Reprodução, Atividades; todos os `href` únicos e começando com `/`; todo item que não é Dashboard tem `parte` entre 2 e 9; `rotasEmConstrucao()` devolve 16 rotas (todas menos `/`); `encontrarPorSlug(["manejo","sanidade"])` → Sanidade/8; `encontrarPorSlug(["inexistente"])` → `null`.
  - `dashboard.test.ts`: 8 cards com os títulos exatos do design (Animais ativos; Bovinos · Ovinos · Equinos; Em confinamento; Peso médio atual; Estoque de ração; Despesas do período; Receitas do período; Resultado simplificado) e 6 blocos (Rebanho por espécie; Peso e evolução; Movimentação financeira; Estoque crítico; Agenda e alertas; Atividades recentes), cada um com descrição não vazia.
- [ ] Rodar `npm test -w web` → **falha**. Implementar as libs (descrições tiradas da spec seção 4). Rodar → **verde**.
- [ ] `globals.css`: tokens, imports das fontes, base de tipografia, classes de grade (`.grade-cards`: 4 colunas ≥1200 px, 2 ≥640 px, 1 abaixo; `.grade-blocos`: 2 colunas ≥900 px, 1 abaixo).
- [ ] Commit: `Front: base Next 16, cores da fazenda e dados do menu e do dashboard`.

## Tarefa 3 — Menu lateral e páginas "Em construção" (frontend-dev)

**Files:** `app/layout.tsx`, `components/Shell.tsx`, `app/[...slug]/page.tsx`, `app/not-found.tsx`

- [ ] `layout.tsx`: `<html lang="pt-BR">`, título "Fazenda Horizonte — Demo", importa `globals.css`, envolve tudo em `<Shell>`.
- [ ] `Shell.tsx` (único componente `"use client"`): marca "Fazenda Horizonte", menu desenhado a partir de `MENU` (item ativo pelo `usePathname`, com `aria-current="page"`; Manejo como título de grupo com os 4 subitens indentados), rodapé `v0.1.0 · Parte 1` (lido do `package.json`). Em tela ≥1024 px o menu fica fixo à esquerda (≈248 px). Abaixo disso, barra no topo com botão "Menu" (`aria-expanded`, `aria-controls`) que abre o menu como gaveta; fecha no botão, no Esc, clicando fora e ao trocar de página.
- [ ] `[...slug]/page.tsx`: `generateStaticParams` = `rotasEmConstrucao()`, `dynamicParams = false`; mostra o nome do item, "Em construção — Parte N", uma frase do que virá e link "Voltar ao Dashboard". Respeitar `params` assíncrono do Next 16.
- [ ] `not-found.tsx`: "Página não encontrada" + link para o Dashboard.
- [ ] Conferir no navegador local: todos os 16 links abrem a página certa; `/xyz` dá 404.
- [ ] `npx tsc --noEmit` e `npx eslint .` limpos no web.
- [ ] Commit: `Front: menu lateral responsivo e páginas Em construção para cada módulo`.

## Tarefa 4 — Dashboard "Visão geral" (frontend-dev)

**Files:** `app/page.tsx`, `components/Filtros.tsx`, `components/CardIndicador.tsx`, `components/BlocoReservado.tsx`

- [ ] Cabeçalho: título "Visão geral" (Bricolage), selo **DADOS FICTÍCIOS** (âmbar, texto em maiúsculas, sempre visível, inclusive no celular).
- [ ] `Filtros.tsx`: três `<select disabled>` com rótulo visível — Período ("Últimos 30 dias"), Espécie ("Todas"), Lote ("Todos") — e, ao lado, aviso visível "Filtros funcionam a partir da Parte 2" ligado aos selects por `aria-describedby`.
- [ ] `CardIndicador.tsx` (reaproveitável na Parte 2, recebe `titulo`, `valor`, `dica`): nesta parte `valor = "—"` em JetBrains Mono, com texto auxiliar "Disponível na Parte 2" e `aria-label` "sem dado ainda" no traço.
- [ ] `BlocoReservado.tsx`: título do bloco + área com borda tracejada (`--borda`), altura mínima ~180 px, com a descrição do que vai aparecer.
- [ ] `page.tsx` desenha `CARDS` e `BLOCOS` nas grades. Nenhum botão nesta tela.
- [ ] `npm test -w web`, `npx tsc --noEmit`, `npx eslint .`, `npm run build -w web` — tudo limpo.
- [ ] Commit: `Front: dashboard Visão geral com 8 cards e 6 blocos reservados`.

## Tarefa 5 — Conferência no navegador (qa-teste)

Com `npm run dev` em `app/` (portas 3000 e 4000), Edge headless via CDP (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`). Prints salvos no scratchpad da sessão, não no projeto.

- [ ] `curl http://localhost:3000/api/health` → 200 com o JSON da Tarefa 1 (prova o rewrite). `curl http://127.0.0.1:4000/api/nada` → 404 JSON.
- [ ] Dashboard em 1366×768: menu com 14 itens + 4 subitens, "Visão geral", selo, 3 filtros desabilitados + aviso, 8 cards com "—", 6 blocos tracejados, rodapé `v0.1.0 · Parte 1`. Print.
- [ ] Rastreamento: coletar todos os `<a href>` da página e de cada página visitada; cada destino interno responde 200 e mostra o título esperado; nenhum `href` vazio ou `#`. Listar resultado (esperado: 17 rotas, 0 quebradas).
- [ ] Botões: listar todos os `<button>` habilitados; cada um deve ter efeito (esperado: só o "Menu" do celular).
- [ ] Celular 390×844: sem rolagem horizontal (`scrollWidth <= innerWidth`), selo visível, cards em 1 coluna; abrir menu, navegar para Estoque → página "Em construção — Parte 6" e gaveta fechada; reabrir e fechar com Esc. Prints.
- [ ] Casos de erro: `/xyz` → página 404 com link para o Dashboard; `/manejo` (grupo sem página) → 404; com a API desligada, o dashboard continua abrindo (não depende da API nesta parte); `dev.mjs` com a porta 4000 ocupada por um processo de teste → mensagem clara e saída 1, processo de teste intacto.
- [ ] Console do navegador sem erros nas páginas visitadas.
- [ ] Relatório: tabela passo → resultado, caminhos dos prints.

## Tarefa 6 — Parecer de segurança (seguranca)

- [ ] Ler o diff inteiro da branch (`git diff main...feat/parte-1-base-dashboard`).
- [ ] Conferir: nenhum segredo/`.env`/e-mail em código; `.gitignore` cobre `.env*` e `*.db`; API presa em `127.0.0.1`; sem `x-powered-by`; sem CORS aberto; rewrite aponta só para `127.0.0.1:4000`; nenhuma chamada a domínio externo em tempo de execução (fontes locais); nenhum `dangerouslySetInnerHTML`.
- [ ] `npm audit --omit=dev` em `app/` — sem alta/crítica (se houver, dizer qual pacote e se afeta uso local).
- [ ] Parecer: OK / pendências com gravidade.

## Tarefa 7 — Portão do Antonio e entrega ao usuário

- [ ] Rodar nesta sessão: `npm test` em `app/` (anotar N/N da API e do web), `npx tsc --noEmit`, `npx eslint .`, `npm run build -w web`.
- [ ] Repetir pessoalmente no navegador o roteiro do qa-teste (desktop + celular + 404).
- [ ] Ler o diff inteiro; confirmar branch `feat/parte-1-base-dashboard`, nada fora do escopo, nada da Parte 2.
- [ ] Entregar ao usuário: arquivos criados, o que mudou em linguagem simples, prints, decisões acima, e o comando para abrir.
- [ ] **Somente após o usuário testar e aprovar:** `git switch main` e `git merge --no-ff feat/parte-1-base-dashboard` (local). Nada de push.

---

## Como o usuário abre a tela

```powershell
cd C:\Users\guilh\OneDrive\Documentos\fazenda\app
npm install      # só na primeira vez
npm run dev
```
Depois abrir `http://localhost:3000` no navegador. Para parar: Ctrl+C no terminal.
