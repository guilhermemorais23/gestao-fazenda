# Parte 4 — Lotes, locais e transferência de animais — Plano de implementação

> **Status:** aguardando autorização do usuário.
> **Regra nova do usuário:** sem teste no navegador, sem prints e sem QA visual nesta parte; isso fica para a Parte 9. O portão é `npm.cmd test` + typecheck + lint + build + leitura do diff + revisão de segurança leve.

**Goal:** as páginas **Lotes** e **Locais** passam a funcionar: lista, cadastro, edição e detalhe. Os animais podem ser **transferidos** de lote e/ou de local, sozinhos ou em grupo. Toda transferência fica gravada num histórico, que aparece na aba **Movimentações** e na **linha do tempo** da ficha do animal (Parte 3). O Dashboard reflete a mudança na hora, por exemplo no card "Em confinamento".

**Architecture:** segue o padrão das Partes 2 e 3. A API em Express + `node:sqlite` guarda as regras e a validação. As páginas do Next rodam no servidor e os formulários no navegador, enviando JSON para a API. O esquema do banco vai para a **versão 3**; a API recria a demo sozinha quando sobe com um banco antigo. Nenhuma dependência nova.

**Spec:** seção 6 (lotes e locais e o aceite: mudar lote/local com histórico), seção 5.4 (linha do tempo) e seção 29 (consistência, histórico e nada apagado).

---

## Decisões

| Decisão | Motivo |
|---|---|
| Uma tabela nova, **`movimentacoes_animal`**, com data, animal, lote e local de origem, lote e local de destino, motivo e usuário ("demo"). Cada animal continua guardando o lote e o local atuais. A gravação da movimentação e a troca do lote/local do animal acontecem **na mesma transação**. | O histórico fica completo e as consultas da lista e do Dashboard continuam simples. Um teste confere que o lote e o local atuais de cada animal são sempre o destino da última movimentação, ou os do cadastro quando ele nunca foi movido. |
| A transferência só é aceita se: o animal está ativo; o lote de destino é da mesma espécie e não está encerrado; o local existe, está ativo e não é depósito; o destino é diferente da origem; a data não é anterior à entrada do animal nem à última movimentação dele, e não é futura. | Regra 29: dado coerente sempre. |
| Quando o animal vai para um lote, o local passa a ser **o local do lote** (dá para trocar no formulário). Também é possível mover o animal só de local, sem trocar de lote. | É como a fazenda trabalha. |
| **Lote** tem os campos da spec 6.1: nome, espécie, objetivo, data de formação, local, responsável (texto), observações e status ativo/encerrado. A espécie não muda depois de criado. O lote **nunca é apagado**; só pode ser encerrado quando estiver vazio. O detalhe do lote mostra os animais, a contagem, o peso médio (das pesagens que existem), os lançamentos ligados ao lote e o consumo de ração em kg. O custo completo do lote fica para as Partes 6 e 7. | Spec 6.1 e regra 29 (nada apagado). |
| **Local** tem os campos da spec 6.2: nome, tipo (pasto, piquete, curral, confinamento, baia, galpão ou depósito), capacidade e área (opcionais), status e observação. O local mostra quantos animais estão nele. Um local com animais não pode ser desativado. | Spec 6.2. |
| A criação e a edição de lote e de local entram no **histórico de alterações** (auditoria da Parte 3). | Mantém a regra da Parte 3. |
| **Seed:** os 10 garrotes comprados (BOI-031 a BOI-040) passam a ter o caminho **Curral de manejo → Confinamento** no dia seguinte à chegada. Os animais terminam onde já estavam. | A ficha e a demonstração passam a ter histórico real, e os números das Partes 2 e 3 **não mudam** (o teste `parte2-igual` continua valendo). |
| A ficha do animal ganha o botão **"Transferir"**. O aviso "Mudança de lote/local: Parte 4" sai da edição e no lugar entra um link para a transferência. | É o que a Parte 3 deixou combinado. |
| Os itens Lotes e Locais do menu deixam de estar "Em construção". A versão do front vai de **0.3.0 para 0.4.0**. | Prática da equipe. |

**Comportamento conhecido:** o gráfico "Peso e evolução" do Dashboard agrupa os animais pelo lote **atual**. Um animal transferido leva as pesagens antigas para o lote novo. Para a demonstração isso basta; a média histórica por lote, considerando a data de cada movimentação, pode ser feita depois, se o cliente pedir.

## Decisões para o usuário

- **D1. Transferência em grupo.** *Recomendo sim:* no detalhe do lote, marcar vários animais e transferir todos de uma vez, com a mesma data e o mesmo motivo. Cada animal ganha a sua linha no histórico. A alternativa é transferir só um animal por vez, pela ficha.
- **D2. Mudar o local de um lote leva todos os animais junto.** *Recomendo sim:* por exemplo, "o lote Recria foi do Pasto 1 para o Pasto 2". Cada animal ganha a sua movimentação. A alternativa é a mudança valer só para animais novos no lote.
- **D3. Capacidade do local.** *Recomendo só avisar* ("acima da capacidade: 32/30"), sem bloquear a transferência. A alternativa é bloquear quando a capacidade passar do limite.

---

## Arquivos

- **API** (`app/api/`):
  - alterados: `src/db/schema.sql` (v3), `src/db/abrir.mjs`, `src/regras.mjs`, `src/animais.mjs` (ficha com as movimentações e a linha do tempo), `src/app.mjs`, `src/seed/gerar.mjs`, `src/seed/aplicar.mjs`;
  - novos: `src/lotes.mjs`, `src/locais.mjs`, `src/movimentacoes.mjs`;
  - testes novos: `tests/lotes.test.mjs`, `tests/locais.test.mjs`, `tests/movimentacoes.test.mjs`; testes ajustados: `tests/seed.test.mjs`, `tests/animais.test.mjs`.
- **Web** (`app/web/`):
  - páginas: `app/lotes/` (lista, `novo`, `[id]`, `[id]/editar`), `app/locais/` (lista, `novo`, `[id]/editar`) e `app/animais/transferir/page.tsx`;
  - componentes em `components/lotes/`, `components/locais/` e `components/animais/FormTransferencia.tsx`;
  - libs: `lib/lotes.ts`, `lib/locais.ts`; alterados: `lib/menu.ts`, `lib/tipos.ts`, `app/globals.css`;
  - testes em `tests/`;
  - versão 0.4.0 no `package.json` e no `app/package-lock.json`.

**Rotas da API:**

| Rota | O que faz |
|---|---|
| `GET /api/lotes`, `GET /api/lotes/:id` | lista de lotes e detalhe com animais, peso médio, lançamentos e consumo |
| `POST /api/lotes`, `PUT /api/lotes/:id` | cria e edita lote |
| `GET /api/locais`, `POST /api/locais`, `PUT /api/locais/:id` | lista, cria e edita local |
| `POST /api/movimentacoes` | recebe `{ animais:[codigos], loteDestinoId?, localDestinoId?, data, motivo }` e grava tudo ou nada (se um animal for inválido, nada é gravado e o erro diz qual animal) |

Valem as mesmas proteções da Parte 3: só aceita JSON (senão 415), limite de 16 KB, erros por campo em português e SQL sempre com parâmetros.

---

## Tarefa 1 — API (backend-dev)

- [ ] **Testes primeiro (TDD):**
  - todas as validações acima e o "tudo ou nada" da transferência em grupo;
  - o lote/local atual é igual ao último destino;
  - o lote só é encerrado quando está vazio, e o local com animais não é desativado;
  - a capacidade gera aviso (se D3 = aviso);
  - mudar o local do lote cria uma movimentação para cada animal (se D2 = sim);
  - a auditoria registra lotes e locais;
  - a ficha do animal mostra as movimentações e a linha do tempo em ordem;
  - **o Dashboard reflete:** transferir um animal da Recria para o Confinamento faz "Em confinamento" passar de 14 para 15 e muda a contagem por lote;
  - os números das Partes 2 e 3 continuam iguais depois do seed novo.
- [ ] Implementar o esquema v3, as rotas e o seed. Rodar `npm.cmd test`: tudo verde.
- [ ] Commit: `API: lotes, locais e transferência de animais com histórico`.

## Tarefa 2 — Telas (frontend-dev)

- [ ] Ler `app/node_modules/next/dist/docs/` sobre rotas dinâmicas e `params` assíncrono.
- [ ] **Testes primeiro (TDD)** nas libs: montagem do JSON da transferência, filtros e rótulos.
- [ ] Construir as telas:
  - **Lotes:** lista com contagem, local e peso médio; cadastro e edição; detalhe com a seleção de animais para transferir (se D1 = sim).
  - **Locais:** lista com ocupação e capacidade; cadastro e edição.
  - **Transferência:** a tela "Transferir" a partir da ficha e do lote.
  - **Ficha do animal:** a aba Movimentações e a linha do tempo passam a ter o histórico real.
  - **Erros:** mensagem por campo, e no grupo dizendo qual animal deu problema.
- [ ] Layout responsivo pelo CSS que já existe (sem conferência visual nesta parte).
- [ ] Atualizar o menu e a versão para 0.4.0.
- [ ] Rodar `npm.cmd test`, typecheck, lint e build: tudo limpo.
- [ ] Commit: `Front: lotes, locais e transferência de animais`.

## Tarefa 3 — Segurança leve (seguranca)

- [ ] Ler o diff e conferir:
  - SQL com parâmetros;
  - validação no servidor e o "tudo ou nada";
  - 415 quando o pedido não vem em JSON e o limite de tamanho;
  - textos escapados no front;
  - `encodeURIComponent` nos links;
  - nenhuma chamada externa.
- [ ] Rodar `npm audit`.

## Tarefa 4 — Portão do Antonio

- [ ] Rodar nesta sessão `npm.cmd test` (anotar N/N), typecheck, lint e build.
- [ ] Ler o diff inteiro; conferir a versão 0.4.0 e os arquivos em LF.
- [ ] Entregar um relatório curto. Merge e push só se o usuário pedir.

## Como o usuário vai usar

```
cd C:\Users\guilh\OneDrive\Documentos\fazenda\app
npm.cmd run demo:reset
npm.cmd run dev
```
Depois é só abrir `http://localhost:3000/lotes` e `http://localhost:3000/locais`.
