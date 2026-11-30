# Rota de testes — Partes 7, 8 e 9

Siga em ordem: cerca de 25 minutos. Cada passo diz **onde clicar** e **o que deve acontecer**. Marque o que funcionou e anote o que estranhar.

## Preparar (dentro de `app/`)

```
npm.cmd install
npm.cmd run demo:reset
npm.cmd run dev
```

Abra http://127.0.0.1:3000. Agora o sistema pede login.

---

## Parte 8 primeiro: login

1. **Sem login:** a tela "Entrar" abre sozinha. Ela já mostra as duas contas da demo.
2. Entre com **admin / fazenda-admin**. Você cai no Dashboard e o nome "Marina Alves (fictícia)" aparece no pé do menu.
3. Teste uma senha errada: deve aparecer "Login ou senha incorretos", sem dizer qual dos dois errou.

---

## Parte 7: Financeiro, Compras e Vendas

### Financeiro (menu **Financeiro**)
4. Confira os 4 cartões: Receitas, Despesas, Resultado simplificado e Em aberto.
5. Embaixo deles aparecem as barras "Despesas por categoria", a tabela "Custo acumulado por lote" e a lista de lançamentos.
6. Clique em **Nova despesa**. Preencha "Combustível", R$ 350,00 e a data de hoje, depois salve.
   - Esperado: aparece um aviso verde e a despesa entra na lista e no total.
7. Abra a despesa que você criou e clique em **Editar**. Mude o valor e salve.
   - Esperado: o valor muda. No pé da página aparece o histórico com o antes e o depois.
8. Mude os filtros **Período**, **Tipo** e **Status**. Os números e a lista mudam junto.

### Compras (menu **Compras**)
9. A tela lista as compras de animais e de ração, que já existiam, com o fornecedor de cada uma.
10. Clique em **Novo fornecedor** e cadastre um. Ele aparece na lista de fornecedores.
11. Clique em **Comprar ração ou insumo**. O botão leva à entrada de estoque.
    - Esperado ao salvar: **1 despesa** no Financeiro e **1 entrada** no Estoque, nunca duas despesas.

### Vendas (menu **Vendas**)
12. Clique em **Registrar venda**. Escolha um boi do Confinamento e informe o peso, o R$/kg e o comprador. Salve.
    - Esperado: abre o resumo da venda.
13. Abra a ficha do animal vendido (Animais → busque o código).
    - Esperado: status "Vendido". Ele **não sumiu** do sistema, mas saiu da contagem de ativos.
14. Volte ao **Financeiro**: deve haver **uma receita só**, de "Venda de animais".
15. Outro caminho para vender: na ficha de um animal ativo, botão **Vender**.

### Custo na ficha e no lote
16. Na ficha de um boi do Confinamento, abra a aba **Custos**. Ela mostra aquisição, alimentação, sanidade, outros e o total. Se o animal foi vendido, mostra também o resultado da venda.
17. Abra **Lotes → Confinamento bovinos**. Aparece o bloco de custo consolidado do lote.

---

## Parte 8: manejo, equipe, alertas e relatórios

### Sanidade (menu **Manejo → Sanidade**)
18. A tela lista vacinas, vermifugações e tratamentos.
19. Clique em **Registrar manejo**. Escolha Vacinação, **Lote: Recria bovinos**, um produto e a dose. Coloque o custo e uma **próxima data**, depois salve.
    - Esperado:
      - o registro aparece na lista;
      - em **Alertas** surge o alerta da próxima dose;
      - o custo vai para o lote, **sem despesa nova** no Financeiro.
20. Abra o registro e use **Anular** com um motivo. Ele fica riscado e não é apagado, e o alerta dele é resolvido.
21. Na ficha de um animal, aba **Manejo**: aparecem os manejos dele e os do lote dele.

### Reprodução (menu **Manejo → Reprodução**)
22. A OVI-007 aparece "prenhe", com a previsão de parto.
23. Clique em **Registrar evento**. Registre um "Parto" da OVI-007: o alerta de parto dela é resolvido.

### Atividades e ponto (menu **Manejo → Atividades**)
24. Os cartões mostram Pendentes, Atrasadas e Concluídas. "Consertar a cerca do piquete" aparece como **Atrasada**.
25. Clique em **Concluir** nela: o alerta "Atividade atrasada" é resolvido. O botão **Reabrir** desfaz.
26. Clique em **Nova atividade**, escolha um responsável e uma data, e salve.
27. No bloco **Meu ponto**, registre a entrada e a saída de hoje.

### Equipe (menu **Equipe**)
28. A lista tem 5 funcionários fictícios, um deles inativo.
29. Abra **Marina Alves**: aparecem a função, as atividades e o ponto dos últimos dias.
30. Clique em **Cadastrar funcionário**, salve um novo e depois teste o **Editar**.

### Alertas (menu **Alertas**)
31. Filtre por **Status** e por **Tipo**.
32. Clique em **Marcar como visto** num alerta e depois em **Resolver**. A contagem dos cartões muda.
33. O alerta de estoque mínimo **não** tem o botão Resolver: ele some sozinho quando o estoque volta acima do mínimo.

### Relatórios (menu **Relatórios**)
34. Clique em **Ver na tela** em "Inventário de animais". A tabela rola para o lado no celular.
35. Clique em **Baixar CSV** e abra o arquivo no Excel. Acentos e colunas devem aparecer certos.

### Perfil Campo
36. Clique em **Sair** (pé do menu) e entre com **campo / fazenda-campo**.
37. O menu fica **sem** Financeiro, Compras, Vendas e Equipe.
38. Digite http://127.0.0.1:3000/financeiro na barra do navegador: deve abrir "Sem acesso".
39. Em **Relatórios** não aparecem os relatórios de dinheiro.
40. Em **Atividades**, o "Meu ponto" registra o ponto do João Batista.
41. O Campo consegue registrar pesagem, consumo de ração e manejo.

---

## Parte 9: Configurações e integrações

42. Entre de novo como **admin** e abra o menu **Configurações / Integrações**.
43. **Fazenda:** mostra nome, município, área e números básicos.
44. **Integrações:**
    - a Balança aparece como "Descoberta técnica pendente";
    - RFID, WhatsApp/e-mail, Offline e PDF aparecem como **Futuro**;
    - cada cartão diz o que se usa hoje e leva à tela que já existe.
45. **Perfis de acesso:** a tabela mostra o que o Administrador e o Campo podem fazer.
46. **Regras dos alertas** e **Últimas alterações**: as suas alterações dos passos anteriores devem aparecer ali, com o seu usuário. Como Campo, esse histórico não aparece.

---

## Acertos de demo (pedidos em 30/11, depois da revisão)

47. **Dashboard, parte de cima (Semáforo do dia):**
    - três luzes: Rebanho, Estoque e Caixa. Cada uma tem ícone (✓ ou !), um número e uma frase, e leva à tela certa;
    - logo abaixo, "O que fazer agora" com os 4 alertas mais urgentes.
48. **Dashboard, embaixo:**
    - uma frase-manchete com o principal do período, depois os 8 cartões;
    - "Movimentação financeira" agora é um **gráfico de linha** (receitas × despesas);
    - "Rebanho por espécie" virou números com a % de cada espécie, sem barras.
49. **Resultado positivo:** no padrão de 30 dias, Dashboard e Financeiro mostram **+R$ 2.983,48**. Entraram receitas fictícias de arrendamento de pasto e venda de esterco.
    - Em 90 e 365 dias o resultado continua negativo, por causa da compra dos garrotes ainda não vendidos. Isso é real e dá para explicar ao cliente.
50. **Financeiro no tablet:** deixe a janela com cerca de 768 px de largura. Os filtros Status e Origem não ficam mais um por cima do outro, e na tabela de custo por lote o "R$" não quebra mais de linha.
51. **Animais:** a lista mostra 20 por página, com "Próxima →" e "← Anterior". Teste no celular e com filtros: a página volta para 1 quando você troca o filtro.
52. **Relatório "Custo estimado por animal e lote":** abre bem mais rápido, com os mesmos valores.

Para voltar ao estado inicial depois do teste: `npm.cmd run demo:reset`.
