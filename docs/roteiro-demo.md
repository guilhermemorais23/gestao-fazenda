# Roteiro da demo — Fazenda Horizonte (8 a 12 minutos)

Baseado nas seções 23 e 31 da especificação. Dados fictícios.

## Antes de começar (no dia, 10 minutos antes)

1. Dentro de `app/`: `npm.cmd run demo:reset`. As datas da demo passam a contar a partir de hoje.
2. `npm.cmd run dev` e abra http://127.0.0.1:3000.
3. Entre com **admin / fazenda-admin** (Marina Alves, Administradora). O segundo perfil é **campo / fazenda-campo** (João Batista, Campo).
4. Deixe uma aba já no Dashboard e feche o resto.

## Passo a passo

| # | Tempo | Tela | O que fazer | O que falar |
|---|---|---|---|---|
| 1 | 1 min | Dashboard | Passar pelos cards: animais por espécie, lotes, peso médio, estoque, despesas, receitas e alertas. | "Essa é a visão do proprietário: o que está acontecendo na operação." |
| 2 | 1–2 min | Animais → BOI-001 | Abrir a ficha: identificação, lote, local, abas Pesagens, Manejo, Custos e a linha do tempo. | "Cada animal tem uma história: quando entrou, quanto pesava, onde está, o que recebeu e quanto custou." |
| 3 | 1 min | Animais → Entrada de animal | Mostrar o formulário: origem, peso, custo de aquisição e lote. Salvar um animal novo. | "A compra vira uma despesa só, já ligada ao animal." |
| 4 | 1 min | Pesagens → Registrar | Pesar o animal novo ou um do lote Recria. Voltar à ficha e mostrar o GMD. | "A pesagem começa manual. Antes de automatizar, precisamos conhecer a balança." |
| 5 | 2 min | Estoque → Entrada e Consumo | Lançar a entrada de Ração de confinamento (gera a despesa), depois o consumo para o lote Confinamento. Mostrar o saldo caindo e o custo no lote. | "O consumo baixa o estoque e vira custo do lote, sem lançar a despesa duas vezes." |
| 6 | 1 min | Manejo → Sanidade → Registrar | Vacinar o lote Recria com próxima dose. Mostrar o alerta novo e o registro na ficha. Em Reprodução, mostrar a OVI-007 prenhe com previsão de parto. | "O que foi feito fica no histórico do animal, e a próxima dose já vira alerta." |
| 7 | 2 min | Financeiro | Mostrar receitas, despesas, resultado e a barra por categoria. Abrir o custo de um lote. | "A fazenda passa a ver quanto gasta e quanto recebe, e o custo por lote e por animal." |
| 8 | 1 min | Vendas → Nova venda | Vender um animal: ele sai do rebanho ativo (sem ser apagado) e vira uma receita. | "Venda é uma receita e uma baixa, nada some do histórico." |
| 9 | 1 min | Configurações / Integrações | Balança como *descoberta técnica pendente*; RFID, WhatsApp, offline e PDF como *Futuro*. | "Essa versão é a base. Integrações entram depois de testar com o equipamento de vocês." |

**Extra, se houver tempo (1 min):** sair e entrar como **campo**. O menu perde Financeiro, Compras, Vendas e Equipe; aparece "Meu ponto" em Atividades. Mostrar que o operador registra o manejo e o consumo do dia.

## Frases de abertura e fechamento

- Abertura: "Hoje a proposta é mostrar como a fazenda pode centralizar a operação, da entrada do animal até a venda: peso, manejo, alimentação, estoque e custos, tudo conectado."
- Fechamento: "Conforme a fazenda cresce, adicionamos reprodução mais completa, offline, RFID, balança, equipe e indicadores, sem começar outro sistema."

## Se algo der errado

- Tela "Não foi possível carregar os dados da demo": a API caiu. Pare o `npm.cmd run dev` e suba de novo.
- Errou a senha várias vezes e o login travou: espere 5 minutos, ou entre com o outro usuário (o freio conta por login).
- Dados bagunçados depois do ensaio: `npm.cmd run demo:reset` e entre de novo (o reset derruba as sessões).

## Perguntas para levar ao cliente (spec 24)

Marca e modelo da balança e se ela tem saída de dados; como identificam os animais hoje (brinco, RFID, planilha); qualidade da internet no campo; quem vai usar no dia a dia e com qual perfil; se há dados antigos para importar.
