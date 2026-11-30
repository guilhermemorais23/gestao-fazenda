# Parte 7 — Financeiro, compras/fornecedores e venda de animal — Plano de implementação

> **Status:** aprovado antecipadamente pelo usuário em 30/11 (Partes 7 a 9 autônomas, sem push e sem PR; em dúvida, a opção recomendada).
> **Portão:** `npm test` + typecheck + lint + build + leitura do diff + segurança leve. Sem navegador (fica para a Parte 9).

**Goal:**
- Os menus **Financeiro**, **Compras** e **Vendas** passam a funcionar.
- **Financeiro:** lista de lançamentos com filtro de período, tipo, categoria, status e origem; resumo (receitas, despesas, resultado simplificado, a pagar e a receber); despesas e receitas por categoria; lançamento manual de receita e despesa; edição e cancelamento (nunca apagar).
- **Venda de animal:** um ou vários animais, comprador, data, peso, preço total, por cabeça ou por kg, despesas da venda e status do recebimento. Gera **1 receita** (e, se houver, **1 despesa** da venda), muda o status do animal para vendido e preserva a ficha.
- **Compras:** compras de animais e de estoque juntas, com o fornecedor; **cadastro de fornecedores**.
- **Custo consolidado** por animal e por lote: aquisição + alimentação + outros custos atribuídos (lançamentos ligados ao animal ou ao lote). Na ficha do animal vendido, o resultado estimado (receita − custos).

**Architecture:** o mesmo padrão das Partes 2 a 6. Esquema **v6**. Nenhuma dependência nova. Versão do front **0.7.0**.

**Spec:** 12.2, 13 (inteira), 14, 15, 29 (itens 3, 9, 10 e 11).

---

## Decisões tomadas (recomendadas)

| Decisão | Motivo |
|---|---|
| **Status do lançamento**: previsto, pendente, pago/recebido e cancelado. O seed nasce todo como pago. O Dashboard e o resumo do Financeiro **não contam os cancelados**; previsto e pendente contam pela data de competência, como hoje. | Spec 13.3. Assim os números do Dashboard da Parte 2 não mudam. |
| **Nada é apagado.** Lançamento manual é editável e pode ser **cancelado**. Lançamento automático (compra de animal, compra de estoque, venda) só muda status, data e forma de pagamento e observação; valor, data de competência e cancelamento ficam na origem. | Regras 29.9, 29.10 e 29.11. O automático nunca diverge da compra ou da venda que o criou. |
| **Venda = 1 receita** (origem `venda_animal`, ligada à venda) + **1 despesa opcional** com o total das despesas da venda (frete, comissão, taxas; origem `despesa_venda`). Índices únicos garantem no máximo uma de cada por venda. | Spec 12.2 e 13.4, regra 29.10. |
| **Preço da venda**: total, por cabeça ou por kg (peso informado de cada animal). O valor é rateado entre os animais com o rateio exato das Partes 5 e 6 (por peso quando o preço é por kg). | Spec 15. |
| **Peso de saída** informado vira uma **pesagem do tipo "saída"** na data da venda (se o animal não tem pesagem válida no mesmo dia), com GMD. | Spec 12.2. A pesagem fica no histórico. |
| **Morte, perda e descarte** continuam pela edição do animal (Parte 3: status morto/baixado com data e motivo). A tela de Vendas explica isso com um link. | Já existe e funciona; evita dois caminhos. |
| **Fornecedor**: cadastro próprio (nome, CPF/CNPJ opcional, contato, telefone, e-mail, categoria, observação, ativo/inativo). As compras continuam guardando o fornecedor como texto (Partes 5 e 6); a tela Compras e o detalhe do fornecedor ligam as compras **pelo nome**. | Não muda as telas de compra das Partes 5 e 6. |
| **Custo consolidado (estimado)**: aquisição (rateio exato da compra) + alimentação (rateio por cabeça, Parte 6) + outros custos (lançamentos não cancelados ligados ao animal, ou ao lote com rateio por cabeça no dia). Rateio de despesas indiretas fica fora (spec 13.6). | Spec 13.6. Atribuir custo não cria dinheiro novo: é só leitura. |
| Categorias da spec 13.1 e 13.2 (mais "Despesas da venda"). A categoria das despesas antigas do seed fica como está. | |
| Auditoria de lançamento, venda e fornecedor, usuário "demo" até o login (Parte 8). | |

## Dashboard após o reset

Os números não mudam: o teste `parte2-igual` continua idêntico. O seed ganha a venda do BOI-040 como registro de venda (mesma receita), fornecedores e o nome do fornecedor nas compras de estoque do seed.

## Rotas novas

| Rota | O que faz |
|---|---|
| `GET /api/financeiro?periodo=&tipo=&categoria=&status=&origem=` | resumo, por categoria e lançamentos |
| `GET /api/financeiro/opcoes` | categorias, status, formas, lotes |
| `GET /api/financeiro/lancamentos/:id` | lançamento, origem e auditoria |
| `POST /api/financeiro/lancamentos`, `PUT /api/financeiro/lancamentos/:id` | lançamento manual e edição |
| `GET /api/vendas`, `GET /api/vendas/opcoes`, `GET /api/vendas/:id`, `POST /api/vendas` | vendas |
| `GET /api/compras?periodo=` | compras de animais e de estoque |
| `GET/POST /api/fornecedores`, `GET/PUT /api/fornecedores/:id` | fornecedores |

## Telas

`/financeiro`, `/financeiro/novo`, `/financeiro/[id]`, `/financeiro/[id]/editar`, `/vendas`, `/vendas/nova`, `/vendas/[id]`, `/compras`, `/compras/fornecedores/novo`, `/compras/fornecedores/[id]`, `/compras/fornecedores/[id]/editar`. Ficha do animal: aba Custos com o consolidado. Detalhe do lote: custo consolidado.

## Fora desta parte

Conciliação bancária, contas a pagar com parcelas, nota fiscal, contabilidade formal e rateio de despesas indiretas.
