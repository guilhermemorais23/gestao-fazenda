# Parte 10: colocar a demo na internet (Railway)

Data: 02/12/2026. Branch: `feat/parte-10-deploy-railway` (criada a partir da `main`).
Objetivo: o cliente abre um endereço `https://<nome>.up.railway.app`, entra com senhas próprias e usa a demo por cerca de 20 dias. O que ele lançar **não pode se perder** a cada novo deploy.

Decisões já tomadas pelo usuário:
- **D1**: Railway (cerca de US$ 5/mês), deploy a partir do GitHub, com volume persistente para o SQLite.
- **D2**: no servidor, senhas novas vindas de variáveis de ambiente do Railway, nunca no código nem no README. As senhas de demo (`admin`/`fazenda-admin`, `campo`/`fazenda-campo`) continuam valendo só no computador local.
- **D3**: endereço grátis do Railway (`*.up.railway.app`).

Nada é implementado antes de o usuário autorizar este plano e responder D4 a D10.

---

## 1. O que o código faz hoje (lido em 02/12)

| Ponto | Onde | Problema na internet |
|---|---|---|
| API ouve em `127.0.0.1`, porta `PORT_API ?? 4000` | `app/api/src/server.mjs:9-10` | Nenhum. A API continua interna, e só o Next é exposto. |
| Next ouve em `-H 127.0.0.1 -p 3000` | `app/web/package.json` (`start`) | O Railway exige `0.0.0.0:$PORT`. Precisa de um script de produção. |
| Host permitido só `127.0.0.1`, `localhost` e `[::1]` | API: `app/api/src/auth.mjs:145` (`HOSTS_LOCAIS`, `checarHost`). Web: `app/web/proxy.ts:6` (`HOSTS`) | O site responderia 421 no domínio do Railway. |
| Escrita com `Origin` só de origem local | `app/api/src/auth.mjs:152-169` (`origemLocal`) | Todo POST do navegador viria com `Origin: https://<nome>.up.railway.app` e receberia 403. |
| Cookie `HttpOnly; SameSite=Lax`, sem `Secure` | `app/api/src/auth.mjs:83-86` (`cookieSessao`) | Atrás do HTTPS do Railway, o cookie deve ser `Secure`. No local em http, não pode ser. |
| `trust proxy` desligado e freio de login por `remoteAddress` + login | `app/api/src/app.mjs:72, 89-119` | Continua correto: a API só recebe do Next (127.0.0.1), então o freio conta **por login**. Não precisa de `trust proxy` na API, porque ela não lê IP nem protocolo do cliente. |
| Usuários do seed com senha fixa | `app/api/src/auth.mjs:12-39` (`USUARIOS_DEMO`, `criarUsuariosDemo`) | No servidor, as senhas têm de vir de `SENHA_ADMIN` e `SENHA_CAMPO`. |
| Banco: `DB_PATH` só aceita `.db` dentro de `app/api/data/` | `app/api/src/db/caminho.mjs` e `server.mjs:15` | Dá para montar o volume **nessa mesma pasta**, sem afrouxar a regra (ver D5). |
| Esquema de versão antiga faz `DROP` de todas as tabelas e o seed roda de novo | `app/api/src/db/abrir.mjs:14-31` e `app/api/src/seed/aplicar.mjs` (`prepararDemo`) | **Risco de perder os dados do cliente**: um deploy que suba `VERSAO_ESQUEMA` (hoje 10) apagaria tudo. Ver D6. |
| "Hoje" usa o fuso do computador | `app/api/src/regras.mjs:27` (`hojeLocal`) | O contêiner roda em UTC: depois das 21h de Brasília, o "hoje" viraria o dia seguinte. Resolve com `TZ=America/Sao_Paulo`. |
| Senhas de demo aparecem na tela | `app/web/app/login/page.tsx:25-28`, `app/web/app/ajuda/page.tsx:37-40`, `app/web/components/configuracoes/Secoes.tsx:280-301` (painéis "Recriar a demo" e "Contas da demonstração") | Na internet, mostram senhas que não valem e um comando que o cliente não roda. Ver D7. |
| Next repassa `/api/*` para `API_URL`, que só aceita `127.0.0.1` ou `localhost` | `app/web/lib/config.ts`, `app/web/next.config.ts`, `app/web/lib/api.ts:56` | Continua certo: no Railway, a API está no mesmo contêiner. |

Nada muda nas regras de negócio, no esquema nem nos números do Dashboard.

## 2. Arquitetura no Railway

- **Um serviço só**, com um processo de entrada (`app/scripts/start.mjs`) que sobe:
  - a API em `127.0.0.1:4000` (interna, sem porta pública);
  - o Next em `0.0.0.0:$PORT` (o Railway define `PORT`).
  - Se um dos dois cair, o script derruba o outro e sai com código 1, e o Railway reinicia o serviço (política "On failure").
- **Volume** montado na pasta de dados da API dentro do contêiner, com o banco em `<pasta>/fazenda-demo.db`.
- **Variáveis de ambiente** (só nomes aqui; os valores ficam no painel do Railway):

| Variável | Valor | Para quê |
|---|---|---|
| `FAZENDA_PRODUCAO` | `sim` | Liga o modo servidor: senhas do ambiente, cookie `Secure`, telas sem as senhas de demo, proteção do banco. |
| `FAZENDA_HOSTS` | `<nome>.up.railway.app` | Hosts aceitos além dos locais (lista separada por vírgula). |
| `SENHA_ADMIN` | senha forte, com 12 caracteres ou mais | Senha do usuário `admin`. |
| `SENHA_CAMPO` | senha forte, com 12 caracteres ou mais | Senha do usuário `campo`. |
| `TZ` | `America/Sao_Paulo` | Data de "hoje" no fuso de Brasília (o Dockerfile já define, mas fica explícito). |

O Railway também define `PORT` sozinho. `NODE_ENV=production` e `NEXT_TELEMETRY_DISABLED=1` ficam no Dockerfile.

Sem `FAZENDA_PRODUCAO=sim`, tudo funciona exatamente como hoje no computador local (padrão fechado).

---

## 3. Tarefas

Ordem: backend-dev (T1 a T6), depois frontend-dev (T7 a T9), depois seguranca (T10), por fim o portão do Antonio (T11). Um commit por etapa.

### backend-dev

**T1. Configuração de produção num módulo puro e testável**
- Arquivo novo: `app/api/src/producao.mjs`, com `lerConfig(env)` que devolve `{ producao, hostsExtras, senhas }`.
- Faz assim:
  - `producao` só é verdadeiro com `FAZENDA_PRODUCAO === "sim"`;
  - `FAZENDA_HOSTS` é lido em minúsculas, sem espaços e sem porta;
  - cada host é validado pela mesma regex do `hostLocal` (só `[a-z0-9.-]`, até 100 caracteres), e entradas inválidas, `*` ou vazias são **descartadas**;
  - em produção, `SENHA_ADMIN` e `SENHA_CAMPO` são obrigatórias, com 12 a 200 caracteres e diferentes entre si e das senhas de demo. Se faltar algo, lança erro com mensagem clara, **sem ecoar a senha**.
- Teste novo, `app/api/tests/parte10-producao.test.mjs`, cobre: env vazio dá modo local e nenhum host extra; `*`, `evil.com:80/x` e espaços são rejeitados; falta de senha, senha curta e senha igual à de demo fazem a configuração recusar.

**T2. Host e Origin: aceitar o domínio sem afrouxar o padrão local**
- Em `app/api/src/auth.mjs`:
  - `hostLocal(host)` passa a ser `hostPermitido(host, extras)`, mantendo `hostLocal` para os usos atuais;
  - `checarHost` vira uma fábrica, `criarChecarHost(extras)`;
  - `origemLocal` aceita `https://<host extra>` (só https para host extra; http e https para os locais).
- Em `app/api/src/app.mjs`, `createApp({ ..., hostsExtras = [] })` usa a fábrica.
- Testes em `app/api/tests/parte10-producao.test.mjs` provam:
  - sem extras, o comportamento é idêntico ao atual (os testes da Parte 8 seguem verdes sem mudança);
  - com extra, o Host `x.up.railway.app` passa e `y.up.railway.app` dá 421;
  - um POST com `Origin: https://x.up.railway.app` passa, e com `Origin: http://x.up.railway.app` ou `https://evil.com` dá 403.
- O backend-dev confirma com um teste qual `Host` chega à API pelo rewrite do Next (o original ou `127.0.0.1:4000`), porque a regra tem de funcionar nos dois casos.

**T3. Cookie `Secure` em produção**
- `cookieSessao(token, { apagar, seguro })` acrescenta `; Secure` quando `seguro` é verdadeiro. `createApp({ cookieSeguro = false })` repassa no login e no logout.
- Teste: sem a opção, o `Set-Cookie` é igual ao de hoje; com ela, termina com `Secure`, e o logout também.
- `trust proxy` continua `false` (justificativa na seção 1).

**T4. Senhas do servidor**
- `criarUsuariosDemo(db, senhas?)` usa `senhas.admin` e `senhas.campo` quando informadas; sem elas, mantém `USUARIOS_DEMO` (comportamento local).
- Função nova, `sincronizarSenhas(db, senhas)`, chamada a cada subida em produção. Para cada login, se `conferirSenha` falhar com a senha do ambiente, grava o hash novo, apaga as sessões daquele usuário e registra uma linha na auditoria ("senha trocada pelo ambiente", **sem a senha**).
- Com isso, trocar a senha no Railway e reiniciar troca a senha de verdade, e um banco criado antes com senha de demo nunca fica com ela.
- Testes:
  - depois de sincronizar, `entrar` com `fazenda-admin` falha e com a senha do ambiente funciona;
  - a sessão antiga cai;
  - sincronizar duas vezes com a mesma senha não grava nada.

**T5. Proteção do banco do cliente (ver D6)**
- Em `app/api/src/db/abrir.mjs`, `abrirBanco(caminho, { producao })` muda o caso do esquema com versão diferente quando `producao` é verdadeiro:
  - antes de qualquer `DROP`, copia o arquivo para `fazenda-demo-backup-AAAAMMDD-HHMM.db` na mesma pasta (`VACUUM INTO`, com o caminho por parâmetro);
  - depois, **recusa subir** com uma mensagem que explica o que fazer, a menos que `FAZENDA_RECRIAR_BANCO=sim` esteja definido.
- Banco vazio (primeira subida) continua gerando a demo normalmente.
- No modo local, nada muda.
- Testes: um banco com `user_version` antigo em modo produção não perde as tabelas e gera o backup; com a variável, recria; em modo local, recria como hoje.

**T6. Subida em produção: `server.mjs`, script de entrada e Docker**
- `app/api/src/server.mjs`: lê `lerConfig(process.env)`.
  - Se a configuração der erro, imprime a mensagem e faz `process.exit(1)`.
  - Passa `hostsExtras`, `cookieSeguro: producao` e as senhas para o seed e para `sincronizarSenhas`.
  - `HOST` continua `127.0.0.1`.
- `app/scripts/start.mjs` (novo): sobe `node api/src/server.mjs` e `next start -H 0.0.0.0 -p $PORT` (padrão 3000), repassa SIGTERM aos dois e encerra os dois se um cair. Sem `taskkill`: roda só em Linux; no Windows o usuário segue com `npm run dev`.
- `app/package.json`: script novo `"start": "node scripts/start.mjs"`; a versão sobe de **0.11.0 para 0.12.0** (também em `app/package-lock.json`).
- `Dockerfile` na raiz do repositório (ver D4):
  - imagem `node:24-slim` com `WORKDIR /srv/app`;
  - copia `app/`, roda `npm ci` e `npm run build -w web`;
  - define `ENV NODE_ENV=production TZ=America/Sao_Paulo NEXT_TELEMETRY_DISABLED=1`;
  - `CMD ["node","scripts/start.mjs"]`.
- `.dockerignore`: tira `**/node_modules`, `**/.next`, `**/*.db*`, `**/.env*`, `.git`, `docs`, `.claude` e `.codex`.
- `railway.json` na raiz: `build.builder = DOCKERFILE`, `deploy.restartPolicyType = ON_FAILURE` e **sem** `healthcheckPath` (ver D8).
- Prova local, sem as portas 3000 e 4000:
  - `npm run build -w web`;
  - `PORT=3200 PORT_API=4200 API_URL=http://127.0.0.1:4200 FAZENDA_PRODUCAO=sim FAZENDA_HOSTS=teste.local SENHA_ADMIN=... SENHA_CAMPO=... DB_PATH=app/api/data/parte10-teste.db node scripts/start.mjs`;
  - `curl` com `Host: teste.local` em `/login` deve dar 200, e com `Host: evil.com` deve dar 421;
  - `POST /api/login` com a senha do ambiente dá 200, com `Set-Cookie ... Secure`; com `fazenda-admin`, dá 401;
  - no fim, apagar o `parte10-teste.db`.
  - Se houver Docker na máquina, também `docker build` (opcional, porque o build de verdade é o do Railway).
- Commit: "Parte 10: API e subida em produção (hosts, cookie Secure, senhas do ambiente, banco protegido, Dockerfile)".

### frontend-dev

**T7. Proxy do Next aceita os hosts do ambiente**
- A lógica sai de `app/web/proxy.ts` para `app/web/lib/hosts.ts`, com `hostPermitido(host, extras)` e `lerHostsExtras(env)`, usando as mesmas regras do T1 (regex, minúsculas, sem `*`).
- `proxy.ts` lê `process.env.FAZENDA_HOSTS` em tempo de execução.
- A mensagem de erro 421 deixa de dizer "só 127.0.0.1/localhost" e passa a dizer "Host não permitido".
- Teste novo, `app/web/tests/parte10-hosts.test.ts`, espelha os casos do T2, inclusive: sem env, só os 3 hosts locais.

**T8. Telas sem as senhas de demo no servidor (ver D7)**
- Helper `app/web/lib/ambiente.ts` com `emProducao()`, que lê `process.env.FAZENDA_PRODUCAO === "sim"` **em tempo de execução**. As páginas que o usam chamam `await connection()` (`next/server`) para não ficarem com o valor do build; antes, conferir o guia em `node_modules/next/dist/docs/`.
- Em produção:
  - `app/web/app/login/page.tsx` troca o quadro das senhas por "Use o usuário e a senha que você recebeu.";
  - `app/web/app/ajuda/page.tsx` mostra os perfis sem a senha;
  - em `Secoes.tsx`, o painel "Contas da demonstração" mostra só os logins, e o painel "Recriar a demo" diz "Feito pela equipe de suporte" em vez do comando.
- Fora de produção, as telas ficam idênticas às de hoje.
- Teste: as funções que montam esses textos ficam em `lib/` e são testadas nos dois modos. Prova: com `FAZENDA_PRODUCAO=sim`, nenhum texto contém `fazenda-admin` nem `fazenda-campo`.

**T9. Não indexar em buscadores**
- `app/web/app/robots.ts` com `disallow: "/"`.
- Em `app/web/next.config.ts`, o cabeçalho `X-Robots-Tag: noindex`.
- Teste simples do `robots`.
- Commit: "Parte 10: site aceita o domínio do Railway e esconde as senhas de demo".

### seguranca

**T10. Revisão do diff `main...HEAD`, com foco em:**
1. Padrão fechado: sem `FAZENDA_PRODUCAO` e sem `FAZENDA_HOSTS`, Host e Origin continuam só locais, e não há curinga, sufixo genérico (`.up.railway.app`) nem regex frouxa.
2. Origin para host extra só em `https`, e escrita sem Origin continua como hoje.
3. Nenhuma senha em código, teste versionado, log, auditoria, README ou mensagem de erro. Os testes usam senhas geradas na hora.
4. O cookie `Secure` é aplicado no login e no logout, e `HttpOnly` e `SameSite=Lax` continuam.
5. API em `127.0.0.1` (não exposta) e `API_URL` ainda restrita à máquina local.
6. O freio de login continua contando por login. Registrar como risco aceito: alguém de fora pode travar o login `admin` por 5 minutos errando 10 vezes.
7. Docker: `.dockerignore` tira `.env` e `*.db`, a imagem não carrega banco local e não há `ARG` ou `ENV` com segredo.
8. Banco: nenhum caminho apaga dados do cliente sem `FAZENDA_RECRIAR_BANCO=sim`, e o backup é feito antes do `DROP`.
9. Sem `dangerouslySetInnerHTML` novo e sem mudança fora do escopo.
- Se achar algo, o backend-dev ou o frontend-dev corrige, e o commit é "Parte 10: correções da segurança".

### Antonio

**T11. Portão** (regras de `.claude/agents/antonio.md`):
- `npm test`, com a contagem da API e da web (hoje 255 + 317, e deve subir);
- `npm run check`;
- a prova local do T6;
- leitura do diff;
- `parte2-igual.test.mjs` **sem mudança**;
- versão 0.12.0;
- `CLAUDE.md` com a linha da Parte 10 na tabela e um guia curto `docs/deploy-railway.md` com o passo a passo da seção 5 (só nomes de variáveis, nunca valores).

---

## 4. Decisões em aberto (resposta do usuário antes de implementar)

- **D4. Como o Railway monta a aplicação.**
  - (a) **Dockerfile** próprio com `node:24-slim`;
  - (b) Railpack ou Nixpacks automático, lendo `engines.node >=24`.
  - **Recomendo (a)**: fixa o Node 24 (o `node:sqlite` exige), a pasta do volume e o fuso, e o mesmo Dockerfile serve em qualquer lugar. O (b) depende de o detector achar a pasta `app/` e o Node certo.
- **D5. Onde fica o banco.**
  - (a) Montar o volume exatamente na pasta de dados da API dentro do contêiner (`/srv/app/api/data`), sem mudar a regra de `caminho.mjs`;
  - (b) liberar `DB_PATH` fora de `app/api/data/` (ex.: `/data`).
  - **Recomendo (a)**: zero afrouxamento na regra que impede apagar outro arquivo. Basta digitar o caminho certo no painel.
- **D6. Deploy novo com esquema diferente.**
  - (a) Em produção: backup automático e **recusa** de subir até alguém definir `FAZENDA_RECRIAR_BANCO=sim`;
  - (b) backup e recriação automática;
  - (c) como hoje (apaga e refaz).
  - **Recomendo (a)**: durante os 20 dias, nenhum deploy apaga em silêncio o que o cliente lançou. Na prática, nenhuma parte planejada muda o esquema.
- **D7. O que as telas mostram no servidor.** Esconder as senhas de demo e o comando `demo:reset` (login, Ajuda e Configurações) só quando `FAZENDA_PRODUCAO=sim`. **Recomendo sim**: as senhas não valeriam lá e confundiriam o cliente.
- **D8. Healthcheck do Railway.** O healthcheck do Railway chega com outro Host (`healthcheck.railway.app`), que a checagem de Host recusaria.
  - (a) Sem healthcheck;
  - (b) acrescentar esse host na lista.
  - **Recomendo (a)**: com volume, o Railway já para o serviço antigo antes de subir o novo, então há segundos de indisponibilidade no deploy de qualquer forma. Se a subida falhar, o log mostra e a política "On failure" reinicia.
- **D9. Qual branch o Railway publica.**
  - (a) Só a `main`, depois do PR desta parte;
  - (b) a branch da Parte 10.
  - **Recomendo (a)**: o que vai ao cliente é sempre o que foi aprovado e juntado. Também recomendo publicar a partir de agora **só quando o usuário juntar na main**, sem deploy automático de outras branches.
- **D10. Cópia de segurança dos dados do cliente.**
  - (a) Ligar os backups do volume no painel do Railway (diários), se o plano permitir;
  - (b) só o backup do T5.
  - **Recomendo (a) + (b)**, porque custa centavos e protege contra erro humano.

## 5. Passo a passo para o usuário no Railway (depois do PR da Parte 10 na `main`)

1. **Criar a conta.** Entre em railway.com, clique em "Login" e entre com o GitHub. Assine o plano **Hobby** (US$ 5/mês, que já incluem US$ 5 de uso). Sem plano pago, o serviço para no fim do teste grátis.
2. **Novo projeto.** Clique em "New Project", depois "Deploy from GitHub repo", autorize o Railway a ver **só** o repositório da fazenda e escolha-o.
3. **Branch.** No serviço criado, vá em "Settings", depois "Source", e confira que a branch é **`main`** (D9). O Railway encontra o `Dockerfile` e o `railway.json` sozinho.
4. **Variáveis**, antes do primeiro deploy funcionar. Na aba "Variables", clique em "New Variable" e crie:
   - `FAZENDA_PRODUCAO` = `sim`
   - `SENHA_ADMIN` = uma senha forte, gerada num gerenciador de senhas, com 12 caracteres ou mais
   - `SENHA_CAMPO` = outra senha forte, diferente da primeira
   - `TZ` = `America/Sao_Paulo` (opcional: o Dockerfile já define)
   - **Não crie** `DB_PATH`, `PORT`, `PORT_API` nem `API_URL`: os padrões já apontam para o volume (`/srv/app/api/data/fazenda-demo.db`) e para a API interna. O Railway define `PORT` sozinho.
   - `FAZENDA_RECRIAR_BANCO` **não** é criada agora. Só serve numa emergência (ver passo 10).
   - Não coloque essas senhas no GitHub, em e-mail aberto ou no README. Mande ao cliente por um canal privado.
5. **Volume.** No serviço, use "Settings" e depois "Volumes", ou clique com o botão direito no serviço e escolha "Attach Volume". O **Mount path** é `/srv/app/api/data`, e 1 GB sobra.
6. **Domínio.** Em "Settings", depois "Networking", clique em "Generate Domain". Se ele pedir a porta, use a da linha `[start] site em 0.0.0.0:<porta>` do log (o valor de `PORT`). **Não** use a 4000 da linha `[api] ouvindo`, que é a API interna. Copie o endereço, algo como `fazenda-horizonte-production.up.railway.app`.
7. **Avisar o domínio ao sistema.** Volte em "Variables" e crie `FAZENDA_HOSTS` = o endereço copiado, **sem** `https://` e sem barra no fim. Salve, e o Railway refaz o deploy.
8. **Backups (D10).** Em "Volumes", depois "Backups", ative o backup diário, se disponível.
9. **Testar.**
   - Abra `https://<endereço>`. Deve aparecer a tela de login sem as senhas de demo.
   - Entre com `admin` e a `SENHA_ADMIN`; confira o Dashboard e faça um lançamento qualquer.
   - Em "Deployments", clique em "Redeploy" e confirme que o lançamento continua lá.
   - Saia e entre com `campo` e a `SENHA_CAMPO`; o Financeiro deve aparecer como "Sem acesso".
10. **Se der erro.** Em "Deployments", abra o último deploy e veja "View logs". Mensagens começando com `[api]` explicam o motivo (ex.: "SENHA_ADMIN ausente"). Para trocar uma senha, mude a variável: o Railway reinicia sozinho e a senha antiga para de valer.
    - Se o log disser "Banco com esquema versão X ... Nada foi apagado; cópia salva em ...", um deploy mudou o esquema: os dados do cliente estão intactos e há uma cópia no volume. Só para **apagar e recriar a demo**: crie `FAZENDA_RECRIAR_BANCO` = `sim`, espere o deploy subir e **apague a variável** logo depois.
11. **Fim dos 20 dias.** Em "Settings", use "Delete Service" ou "Delete Project", o que apaga o volume e os dados. Se quiser guardar os dados antes, peça ao Antonio um plano de exportação.

Custo esperado: Next + API em cerca de 300 a 400 MB de memória mais o volume dá perto dos US$ 5 de uso incluídos no Hobby, talvez com US$ 1 a 3 a mais no mês.

## 6. Resumo para o portão

- **Precisa de `demo:reset`?** Não. O esquema não muda (continua v10). No servidor, a primeira subida gera a demo sozinha, já com as senhas do ambiente.
- **Os números do Dashboard mudam?** Não. `parte2-igual.test.mjs` fica intocado. No servidor, os dados são gerados no dia da primeira subida, com datas relativas, como num `demo:reset`.
- **Versão:** 0.11.0 para 0.12.0.
- **Fora do escopo:** domínio próprio, e-mail, cadastro de usuários pela tela, Postgres, CI, vários serviços e escala.
