# Parte 6 — Estoque e ração: entrada, consumo e custo por lote — Plano de implementação

> **Status:** aguardando autorização do usuário.
> **Portão:** `npm.cmd test` + typecheck + lint + build + leitura do diff + segurança leve. Sem navegador e sem prints (ficam para a Parte 9).
> **Prazo:** demo na quarta, 02/12. O escopo é enxuto de propósito.

**Goal:**
- O menu **Estoque** e o item **Manejo › Alimentação** passam a funcionar.
- **Cadastro de produtos**, com estoque mínimo.
- **Entrada por compra**: grava a entrada no estoque e **uma única despesa**.
- **Consumo/fornecimento por lote**: baixa o estoque e atribui o custo ao lote, **sem despesa nova**.
- O saldo é sempre calculado a partir das movimentações.
- O alerta de estoque mínimo é automático.
- Custo de alimentação por lote, e a parte estimada de cada animal na ficha.

**Architecture:** o mesmo padrão das Partes 2 a 5.
- A API (Express + `node:sqlite`) concentra as regras e grava cada operação numa transação.
- As páginas do Next são renderizadas no servidor; os formulários rodam no cliente e enviam JSON.
- O esquema do banco sobe para a **versão 5**.
- Nenhuma dependência nova.

**Spec:** 8 (alimentação, menos o item 8.4 de dietas), 9 (estoque e movimentações), 13.4 (compra de ração gera despesa e entrada; o consumo não cria despesa), 18 (alerta de estoque), 22 e 29 (itens 6, 7, 8, 9, 11 e 12).

---

## Decisões já tomadas

| Decisão | Motivo |
|---|---|
| **Saldo = entradas − consumos**, sempre calculado e nunca guardado. Consumo maior que o saldo é **recusado**, inclusive o consumo com data passada que deixaria o saldo negativo em algum dia. | Spec 9.3 e regras 29.6, 29.7 e 29.12. |
| **Compra de estoque = 1 movimentação de entrada + 1 despesa** (`origem = compra_estoque`, ligada à movimentação, como já é no seed). Campos da entrada: produto, quantidade, custo unitário **ou** total (em centavos inteiros), data, fornecedor (texto), documento, responsável e observação. | Spec 8.2 e regra 29.9. |
| **Consumo** recebe produto, quantidade, data, **lote de destino**, responsável e observação. A quantidade de animais do lote naquele dia é calculada e guardada. **Não cria lançamento.** O custo do consumo vai para o lote. | Spec 8.3, 13.4 e regra 29.8. |
| **Alerta de estoque mínimo calculado na hora** (saldo < mínimo). Ele aparece quando o saldo cai e some quando volta a subir. Os outros alertas (vacina, pesagem, parto) continuam gravados como hoje. O alerta fixo do Suplemento no seed vira esse alerta calculado, e o total continua em 5. | Spec 18. Assim o alerta nunca fica desatualizado. |
| **Produto**: nome, categoria (ração, suplemento, sal mineral, milho, silagem, ingrediente, medicamento/vacina ou outro), unidade, estoque mínimo e observação. Nada é apagado; o produto pode ser **inativado** quando o saldo é zero. A unidade não muda depois que existe movimentação. | Spec 8.1. A categoria "medicamento/vacina" já deixa a base pronta para a sanidade da Parte 8. |
| **Telas**: <br>• `/estoque`: produtos com saldo, mínimo, valor e alerta, mais os botões Novo produto, Entrada e Consumo. <br>• `/estoque/produtos/[id]`: histórico de movimentações e edição. <br>• `/estoque/entrada` e `/estoque/consumo`. <br>• `/manejo/alimentacao`: lista de fornecimentos com filtros e o custo de alimentação por lote no período, com botão para registrar consumo. <br>• O detalhe do lote ganha "Custo de alimentação". <br>• A ficha do animal troca o texto da Parte 6 pelo dado real. | Nenhum botão sem ação. |
| Histórico: **auditoria** com usuário "demo" para produtos. As movimentações guardam usuário e horário. | Igual às Partes 3, 4 e 5. |
| Versão do front **0.6.0**. Esquema **5**. É preciso rodar `npm.cmd run demo:reset` (a API também recria o banco sozinha). | |

### Fronteira com a Parte 7 (Financeiro)

**Fica na Parte 6:** apenas criar a despesa automática da compra de estoque, uma vez só, e mostrar o custo de alimentação no lote, no animal e em Alimentação.

**Fica na Parte 7:**
- a tela Financeiro: lista de lançamentos, receitas e despesas manuais, categorias, filtro por período e status;
- a tela **Compras**, que junta as compras de animais e de estoque com o fornecedor;
- o **cadastro de fornecedores** (na Parte 6 o fornecedor é só um texto);
- a **Venda** de animal;
- o **custo consolidado** por animal e por lote (aquisição + alimentação + outros) e o resultado.

**Fora do MVP desta demo:** dietas e fórmulas (spec 8.4), ajuste de inventário, perda/descarte e transferência entre depósitos (spec 9.2). Isso pode ser feito depois, se o cliente pedir.

### Dashboard após o reset

- Os **kg não mudam**: Estoque de ração **3.279 kg**.
- O **Estoque crítico** continua só com o Suplemento mineral, e os alertas continuam **5**.
- O valor R$ 6.654,90 **só muda se D1 = custo médio móvel**. O motivo é mais justo: com custo médio móvel, valor em estoque + custo consumido = total comprado, centavo por centavo. O backend-dev informa o novo valor exato.
- Despesas, receitas, resultado, animais e peso continuam iguais. O teste `parte2-igual` só pode mudar no valor do estoque, e só se D1 = custo médio móvel. Qualquer outra diferença é bug.

---

## Decisões em aberto

- **D1. Como valorizar o estoque e o custo do consumo.** *Recomendo **custo médio móvel**:* cada consumo é valorizado pelo custo médio do produto naquele dia, e o valor em estoque passa a ser o total comprado menos o custo já consumido. Isso fecha a conta da regra 29 (comprado = em estoque + consumido) e muda um pouco o card "valor estimado" do Dashboard. A alternativa é manter o custo médio de todas as entradas, como hoje: o card não muda, mas o custo consumido e o valor em estoque deixam de somar o total comprado.
- **D2. Unidades.** *Recomendo **kg, litro e unidade**, sem conversão entre elas.* Quem compra em saco lança o peso em kg. Tonelada e saco com conversão ficam para depois.
- **D3. Custo de alimentação do animal na ficha.** *Recomendo mostrar a **parte estimada do animal***: a soma, em cada consumo do lote, do custo dividido pelo número de animais que estavam no lote naquele dia, considerando entradas, transferências e saídas. Na tela aparece o rótulo "estimado (rateio por cabeça)". A alternativa é mostrar só o custo do lote, com link.
- **D4. Destino do consumo.** *Recomendo **só lote** nesta parte.* Consumo direto para um animal ou para um local fica para depois. Os equinos sem lote não recebem consumo até estarem num lote.

---

## Arquivos

- **API** (`app/api/`)
  - Alterados:
    - `src/db/schema.sql`: v5. Produtos com categoria, unidade, status e observação; movimentações com responsável, fornecedor, documento, animais no lote, custo do consumo, usuário e horário.
    - `src/db/abrir.mjs`
    - `src/regras.mjs`
    - `src/dashboard.mjs`: valor do estoque e alerta calculado.
    - `src/lotes.mjs`: custo de alimentação.
    - `src/animais.mjs`: custo estimado do animal.
    - `src/app.mjs`
    - `src/seed/gerar.mjs` e `src/seed/aplicar.mjs`
  - Novos: `src/estoque.mjs` (produtos, entrada, consumo, saldo no tempo e custo) e `tests/estoque.test.mjs`.
  - Ajustados: `tests/seed.test.mjs`, `tests/dashboard.test.mjs` e `tests/lotes.test.mjs`.
- **Rotas**

  | Rota | O que faz |
  |---|---|
  | `GET /api/estoque` | produtos com saldo, mínimo, valor e alerta |
  | `GET /api/estoque/opcoes` | opções dos formulários |
  | `GET /api/estoque/produtos/:id` | produto e histórico de movimentações |
  | `POST /api/estoque/produtos`, `PUT /api/estoque/produtos/:id` | cadastra e edita produto |
  | `POST /api/estoque/entradas` | recebe `{produtoId, quantidade, custoUnitarioCentavos? \| custoTotalCentavos?, data, fornecedor?, documento?, responsavel?, observacao?}` e devolve 201 `{movimentacaoId, lancamentoId}` |
  | `POST /api/estoque/consumos` | recebe `{produtoId, quantidade, data, loteId, responsavel?, observacao?}` e devolve 201 `{movimentacaoId, custoCentavos}` |
  | `GET /api/alimentacao?lote=&periodo=` | fornecimentos e custo por lote |

  Valem as mesmas regras das partes anteriores: só aceita JSON (senão 415), limite de 16 KB, erros por campo e SQL parametrizado.
- **Web** (`app/web/`)
  - Páginas novas: `app/estoque/page.tsx`, `app/estoque/produtos/novo`, `app/estoque/produtos/[id]` (detalhe e editar), `app/estoque/entrada` e `app/estoque/consumo`.
  - `/manejo/alimentacao` passa a ser página real (sai do catch-all).
  - Componentes: `components/estoque/` (FormProduto, FormEntradaEstoque e FormConsumo).
  - Libs: `lib/estoque.ts`.
  - Ajustes: detalhe do lote, ficha do animal, `lib/menu.ts` (Estoque e Alimentação prontos), `lib/tipos.ts` e `globals.css`.
  - Versão 0.6.0.

---

## Tarefa 1 — API (backend-dev)

- [ ] **TDD (testes antes do código):**
  - **Compra:** a entrada por compra gera exatamente 1 movimentação e 1 despesa, com o valor certo.
  - **Consumo:**
    - gera 0 lançamentos e o custo vai para o lote;
    - é recusado se deixar o saldo negativo em qualquer dia, inclusive com data passada;
    - é recusado com data futura, quantidade ≤ 0, produto inativo ou lote encerrado.
  - **Saldo:** igual à soma das movimentações.
  - **Alerta:** aparece quando o saldo fica abaixo do mínimo e some depois de uma compra.
  - **Valor:** com D1 = médio móvel, total comprado = valor em estoque + custo consumido, em centavos exatos.
  - **Custo por lote no período** e **custo estimado do animal (D3)**, considerando a mudança de lote pelo histórico de movimentações.
  - **Dashboard reflete:** um consumo baixa os kg do card e uma compra soma nas despesas.
  - **Números das Partes 2 a 5 iguais**, exceto o valor do estoque se D1 = médio móvel (diferença justificada no relatório).
- [ ] Implementar o esquema v5, as rotas e o seed. Rodar `npm.cmd test` até ficar verde.
- [ ] Commit: `API: estoque com entrada por compra, consumo por lote e custo de alimentação`.

## Tarefa 2 — Telas (frontend-dev)

- [ ] **TDD nas libs:** montagem do JSON, conversão "1.234,56" → centavos e "412,5" → quantidade, e prévia do custo do consumo.
- [ ] **Telas:** as listadas acima. Mostrar o erro de saldo insuficiente ("Saldo de 150 kg; consumo de 200 kg").
- [ ] Trocar o texto "Custo de alimentação por lote: Parte 6" pelo dado real. Atualizar o menu e a versão para 0.6.0.
- [ ] Rodar `npm.cmd test`, typecheck, lint e build até ficar verde.
- [ ] Commit: `Front: estoque, entrada e consumo de ração e custo de alimentação`.

## Tarefa 3 — Segurança leve (seguranca)

- [ ] Ler o diff. Conferir: SQL com parâmetros, transação, dinheiro só em centavos inteiros, limites de tamanho, textos escapados na tela e nenhuma chamada externa.
- [ ] Rodar `npm audit`.

## Tarefa 4 — Portão do Antonio

- [ ] Rodar testes (anotar N/N), typecheck, lint e build.
- [ ] Ler o diff. Conferir: versão 0.6.0, arquivos em LF e números do Dashboard após o reset.
- [ ] Relatório curto. Merge e push só se o usuário pedir.

## Como o usuário vai usar

```
cd C:\Users\guilh\OneDrive\Documentos\fazenda\app
npm.cmd run demo:reset
npm.cmd run dev
```
Depois é só abrir `http://localhost:3000/estoque` e `http://localhost:3000/manejo/alimentacao`. Antes do reset, pare com Ctrl+C o dev que estiver rodando; o banco sobe para a versão 5.
