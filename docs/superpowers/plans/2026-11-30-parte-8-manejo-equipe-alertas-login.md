# Parte 8 — Sanidade, reprodução, equipe, alertas, relatórios e login

Aprovada pelo usuário em 30/11 junto com as Partes 7 e 9 (trabalho autônomo, sem push). As decisões
abaixo seguem a opção recomendada.

## O que entra

1. **Sanidade (spec 10).** Tabela `eventos_sanitarios`: tipo (vacinação, vermifugação, medicamento,
   exame, ocorrência, consulta, procedimento, outro), animal **ou** lote, produto/procedimento, data,
   dose e unidade, responsável, veterinário, custo, próxima data, observação.
   - **D1 (custo):** o custo do manejo é *custo atribuído* (entra no custo consolidado do animal/lote,
     como o consumo de ração) e **não gera despesa**. A compra do medicamento é lançada no Financeiro ou
     no Estoque. Assim não há dupla contagem.
   - **D2 (próximo manejo):** com próxima data, o registro abre um alerta (vacina, vermifugação ou
     manejo) na mesma transação.
   - Registro errado é **anulado com motivo**, nunca apagado (como a pesagem).
2. **Reprodução (spec 11).** Tabela `eventos_reprodutivos`: fêmea, reprodutor (opcional), tipo
   (cobertura, inseminação, diagnóstico, parto, outro), data, resultado, previsão de parto, filhote,
   observação. Previsão de parto abre alerta de parto. Sem cálculo reprodutivo.
3. **Equipe (spec 16).** `funcionarios` (nome, função, contato, status, perfil de acesso), `tarefas`
   (as "Atividades" da tela: título, tipo, data, responsável, animal/lote/local, descrição, pendente ou
   concluída) e `ponto` (entrada/saída do dia, horas calculadas de forma básica). Fora: folha, banco de
   horas, biometria.
4. **Alertas (spec 18).** Tela com status novo → visto → resolvido. Tipos novos: `manejo`,
   `atividade` (atividade pendente vencida) e `despesa_limite` (despesas do mês acima do limite
   demonstrativo de R$ 30.000).
   - **D3:** os alertas calculados (atividade vencida, limite de despesa) são sincronizados ao abrir a
     lista de alertas (`GET /api/alertas`), não dentro do Dashboard: o Dashboard congelado
     (`parte2-igual`) não muda.
   - Estoque mínimo é automático: pode ser marcado como visto, mas só se resolve repondo o estoque.
5. **Relatórios (spec 19).** 8 relatórios na tela com período e CSV (`;`, UTF-8 com BOM, para o Excel
   em português). Célula que começa com `= + - @` ganha um apóstrofo (sem injeção de fórmula).
6. **Login com 2 perfis (spec 2).**
   - Usuários `admin` (Administrador, acesso total) e `campo` (Campo/Operador). Senhas de demo
     mostradas na tela de login (dados fictícios).
   - Senha com `scrypt` + sal; sessão em tabela com token aleatório (só o hash fica no banco), cookie
     `HttpOnly; SameSite=Lax`, 12 h.
   - **D4 (perfil Campo):** não abre Financeiro, Compras, Vendas, Equipe (cadastro) nem os relatórios
     de dinheiro, e não cadastra animal, entrada/compra, lote, local ou produto. Registra pesagem,
     transferência, consumo, manejo, reprodução, atividades, alertas e o próprio ponto. A API recusa
     com 403 e o menu esconde. O Dashboard (congelado desde a Parte 2) continua igual para os dois
     perfis; esconder os R$ dele do Campo fica como sugestão.
   - **Host/DNS rebinding:** a API só aceita `Host` 127.0.0.1, localhost ou [::1]. Em POST/PUT/PATCH,
     se vier `Origin`, ele também precisa ser local.
   - O usuário logado entra na auditoria no lugar de "demo".
   - O proxy do Next (`proxy.ts`) leva quem não tem sessão para `/login`.
7. **Ficha do animal:** abas Manejo (sanidade) e Genealogia (eventos reprodutivos) passam a ter
   dados.

## Fora desta parte
Integrações, configurações de regras de alerta e revisão visual: Parte 9.
