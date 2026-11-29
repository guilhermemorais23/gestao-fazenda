# MVP Fazenda Horizonte — Design aprovado

**Aprovado pelo usuário em 28/11/2026.** Página visual: https://claude.ai/artifact/Xe7JvsTDyNAcjaSJTdQcAW
**Especificação completa de produto:** `../../../Especificacao_MVP_Gestao_Fazenda_Demo.md` (ler junto).

## Intenção
Demo navegável para apresentar ao cliente na **quarta, 02/12/2026**: sistema web de gestão de fazenda (bovinos, ovinos, equinos) com entrada de animal, pesagem, ração, estoque, manejo e financeiro ligados entre si. Dados fictícios (Fazenda Horizonte). Tudo que aparece funciona; o que não existe aparece como *Simulação* / *Futuro*.

## Stack (decidida)
- Telas: **Next.js + React** (mesma base que a equipe do Antonio já usa).
- Servidor e regras de negócio: **Node + Express**.
- Banco: **SQLite via `node:sqlite`** (embutido no Node 24 instalado; nada a instalar). Pode virar Postgres depois.
- Seed central de dados fictícios, com comando para resetar a demo.
- Código em `Documentos/fazenda/app/`. Roda local em `http://localhost:3000`.

## Forma de trabalho (exigência do usuário)
- **Somente local.** Git local para salvar cada etapa aprovada. **Sem GitHub, sem push, sem PR.**
- Uma parte por vez. Para cada parte: Antonio planeja → **usuário autoriza** → backend-dev/frontend-dev implementam com teste → qa-teste e seguranca conferem → Antonio mostra arquivos alterados, o que mudou e prints → **usuário testa e aprova** → commit local.
- Nunca avançar para a próxima parte sem aprovação explícita.

## Partes (ordem)
1. Base + Dashboard só com títulos (layout, menu lateral, cabeçalho, filtros, 8 cards e 6 blocos como espaços reservados).
2. Banco + seed (fazenda, locais, lotes, 68 animais); dashboard com números reais da demo.
3. Animais: lista, cadastro, ficha com linha do tempo.
4. Lotes, locais e transferência.
5. Entrada de animal + pesagem manual e GMD.
6. Estoque e ração: entrada, consumo e custo por lote.
7. Financeiro + venda/saída de animal (sem dupla contagem).
8. Sanidade, reprodução, equipe, alertas, relatórios, login com 2 perfis.
9. Tela de integrações (balança/RFID/offline como pendente) e ensaio da demo.

## Visual (decidido)
- Cores claras que remetem ao verde (pasto). Fundo verde muito claro (#f4f8f2), superfícies brancas, bordas verde-acinzentadas (#d3e3cc), destaque verde (#2f7a3d), folha (#8cc084), alerta âmbar (#b7791f).
- Fontes: Bricolage Grotesque (títulos), Figtree (texto), JetBrains Mono (dados).
- Menu lateral com os 14 itens da spec (Manejo com subitens Alimentação, Sanidade, Reprodução, Atividades).
- Selo "DADOS FICTÍCIOS" visível no dashboard.

## Dashboard da Parte 1
- Título "Visão geral" + filtros Período, Espécie, Lote (visuais nesta parte; sem ação ainda — marcar claramente).
- 8 cards: Animais ativos; Bovinos · Ovinos · Equinos; Em confinamento; Peso médio atual; Estoque de ração; Despesas do período; Receitas do período; Resultado simplificado. Valores como "—".
- 6 blocos: Rebanho por espécie; Peso e evolução; Movimentação financeira; Estoque crítico; Agenda e alertas; Atividades recentes. Conteúdo = espaço tracejado com descrição.
- Itens do menu além do Dashboard podem levar a uma página "Em construção — Parte N" (não pode haver botão sem ação).

## Fora do escopo
Ver seção 26 da especificação. Login fica para a Parte 8.
