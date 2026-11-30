# Parte 9 — Integrações, ensaio da demo e QA visual

Branch `feat/parte-9-integracoes-demo`, criada a partir da Parte 8 (que tem a 7 embaixo).

## O que entra

1. **Tela Configurações / Integrações** (`/configuracoes`), só leitura:
   - dados da fazenda (fictícia) e números básicos;
   - integrações com a situação real (spec 20): Balança = *descoberta técnica pendente*; RFID, WhatsApp/e-mail, offline e PDF = *Futuro*. Cada cartão diz o que se usa hoje no lugar e leva à tela que já existe;
   - perfis de acesso (Administrador e Campo) e o que cada um faz;
   - regras dos alertas (o limite de despesa não aparece para o Campo);
   - últimas 15 alterações do histórico de auditoria (só Administrador).
2. **API** `GET /api/configuracoes` (`app/api/src/configuracoes.mjs`). Nenhuma gravação.
3. Menu: Configurações sai de "Em construção". A rota `[...slug]` fica, sem páginas (tudo 404).
4. **Roteiro da demo** em `docs/roteiro-demo.md` (spec 23 e 31), com logins e caminho de cliques.
5. **QA visual** em 375, 768 e 1280 px: só anotar, sem corrigir (pedido do usuário). Lista em `docs/revisao-final.md`.

## Decisões (tomadas pelo recomendado, com o aval do usuário para a Parte 9 inteira)

- **D1.** Não há "simulação de balança" com botão: a spec manda não declarar integração real. A tela mostra a situação e leva à pesagem manual.
- **D2.** Editar dados da fazenda, usuários e limites dos alertas: *Futuro* (aparece escrito, sem botão).
- **D3.** O histórico completo fica só para o Administrador, porque mostra registros de dinheiro.

## Portão

Testes + typecheck + lint + build. A revisão de segurança da Parte 8 pediu uma correção (permissão do Campo furada com maiúscula, barra no fim ou `%XX`), que foi feita na branch da Parte 8 com teste e trazida para cá.
