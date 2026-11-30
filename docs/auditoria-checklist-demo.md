# Auditoria do Checklist de Validação — Demo Fazenda Horizonte

> **Atualização (30/11/2026, branch `fix/pendencias-auditoria`):** as pendências abaixo foram corrigidas.
> - **B1/B2:** quem não é administrador não recebe nenhum valor em R$ em resposta da API. O Dashboard do Campo some com os cards de dinheiro, o "Caixa" do semáforo e o painel financeiro. Os relatórios perdem as colunas em R$.
> - **B3:** as telas de cadastro mandam o Campo para "Sem acesso", e os botões Novo, Editar e Entrada somem.
> - **B4:** lançamento novo só aceita animal ativo e lote ativo.
> - **B7:** o Dashboard sincroniza os alertas calculados e mostra o mesmo que a tela de Alertas.
> - **Ponto noturno:** aceito até 16 horas (22:00 → 06:00 = 8 h).
> - **README:** criado.
> - **CSV:** era um falso alarme da auditoria. O arquivo já tem BOM UTF-8 (o leitor do teste removia o BOM antes de conferir).
> - **B5:** continua como está (o servidor real sempre sobe com login).

**Data:** 30/11/2026 · **Branch:** `fix/pesagens-paginacao` (commit `7f5fca8`, web 0.9.2) · **Código:** não alterado nesta auditoria.

## Como foi verificado

1. **Portão automático:** `npm test` (API 223/223, web 201/201) e `npm run check` (typecheck, lint e `next build` sem erro).
2. **Fluxo pela API, com login real** (script `auditoria-demo.mjs`, banco em memória com o seed da demo).
   - Percorreu entrada → transferência → pesagem → compra de insumo → consumo → venda → lançamento manual → cancelamento.
   - Conferiu os cards do Dashboard e a contagem de lançamentos **a cada passo**.
   - Cobriu também permissões do Campo, B1–B5, alertas, relatórios/CSV, DELETE, integridade do banco e seed determinístico.
   - Resultado: **97 passaram, 6 falharam** (2 eram erro do próprio script), mais 5 observações.
3. **Sistema rodando de verdade:** uma cópia em portas separadas (web 3200, API 4200), com banco novo e reset.
   - **72 telas** abertas como Administrador e como Campo, procurando erro, "A API está ligada?", `undefined`/`NaN`, 404 e página em branco.
   - Todos os **1.414 links internos** dessas telas foram seguidos.
4. **Visual nas larguras 375, 768 e 1280:** conferência do Antonio feita hoje, com prints (`docs/revisao-final.md`).

---

## Resultado por seção

| Seção | Resultado | Evidência / observação |
|---|---|---|
| 0. Preparação | **PASSOU com ressalva** | Node 24 exigido (`.nvmrc`, `engines`). O reset recria 68 animais, esquema v9. Selo DADOS FICTÍCIOS presente. Reset só por comando, sem botão na interface. **Não existe README**: as instruções estão em `CLAUDE.md` e `docs/sistema-completo.md`. |
| 1. Portão automático | **PASSOU** | Testes 223 + 201, typecheck, lint e build ok. Testes sem internet (banco em memória). Console do navegador: sem erros na revisão visual de hoje. |
| 2. Login e permissões | **PASSOU com ressalvas** | Login, senha errada (401), logout invalida a sessão, sem login → `/login?volta=`. Campo bloqueado pela **API** em Financeiro, Vendas, Compras, Equipe, Fornecedores e relatórios de dinheiro, inclusive com `/api/FINANCEIRO`, barra no fim e `%66`. As telas restritas levam a "Sem acesso". O Campo não grava animal, entrada, lote, produto, categoria, lançamento nem venda (403). O Campo registra pesagem, consumo e manejo (201). **Falhas: B1, B2 e B3** (abaixo). |
| 3. Dashboard | **PASSOU** | Os cards mudam exatamente o esperado em cada operação. Financeiro = Dashboard em 30, 90 e 365 dias. "Ver mais" leva à página certa. Aviso de "fazenda toda" presente. Números congelados por teste. **Ressalva B7** (alertas). |
| 4. Animais | **PASSOU** | Lista, filtros e paginação abrem. A ficha abre em todas as abas. Vendido sai do ativo e a ficha continua. Sem DELETE. Cadastro simples não gera despesa. |
| 5. Entradas | **PASSOU** | Compra de 3 animais = 1 despesa; rateio fecha exato (R$ 10.000,01). Entrada com erro não grava nada. Nascimento sem despesa. |
| 6. Lotes e locais | **PASSOU** | A transferência grava histórico, e o lote/local atual é sempre o destino da última movimentação. Lote e local não podem ser apagados (405). Capacidade só avisa. |
| 7. Pesagens | **PASSOU** | GMD = (352−350)/2 = 1,0 kg/dia, igual na lista e na ficha. Recusa data futura, 2ª pesagem no dia, peso acima do limite e animal vendido. Ganho fora da faixa pede confirmação (409). Anular exige motivo, e a anulada fica sem GMD. Balança aparece como "Descoberta técnica pendente". |
| 8. Estoque | **PASSOU** | Compra = +1 despesa e +100 kg. Consumo = −50 kg, sem despesa. Recusa consumo acima do saldo e retroativo que deixaria o saldo negativo. **Comprado = estoque + consumido** em todos os produtos. |
| 9. Financeiro | **PASSOU com ressalva** | Sem dupla contagem em nenhum fluxo; o banco não tem lançamento repetido por origem. Cancelar tira da soma e mantém na lista. "Compra/Venda de animais" à mão é recusada. Custo consolidado não cria lançamento. **Falha B4** (abaixo). |
| 10. Compras/fornecedores | **PASSOU** | As telas abrem; a compra de insumo liga movimento e despesa. |
| 11. Vendas | **PASSOU** | 2 animais por kg = 1 receita (R$ 12.222,00, exata) + 1 despesa de frete. Os animais saem do ativo, a ficha fica e vender de novo é recusado. |
| 12. Sanidade | **PASSOU** | Manejo de lote com próximo agendado (gera alerta), inclusive pelo Campo. |
| 13. Reprodução | **PASSOU** | Cobertura com previsão de parto; macho de outra espécie é recusado. Genealogia do seed coerente (sexo, espécie, ninguém pai de si mesmo, pais mais velhos). |
| 14. Equipe e ponto | **PASSOU com ressalva** | Atividade e ponto de entrada/saída funcionam; funcionário não pode ser apagado. **Ponto que vira a noite (22h→6h) é recusado** ("saída precisa ser depois da entrada"). |
| 15. Alertas | **PASSOU com ressalva** | Marcar visto e resolver funcionam. **B7 continua:** Dashboard mostrava 7 alertas e a tela de Alertas 8; depois de abrir Alertas, o Dashboard passou a 8. |
| 16. Relatórios | **PASSOU com ressalva** | Os 8 relatórios abrem e baixam CSV com `;` e colunas consistentes; o Campo não acessa os de dinheiro. **CSV sem BOM:** no Excel do Windows, os acentos podem aparecer quebrados ("RaÃ§Ã£o"). PDF marcado como Futuro. |
| 17. Telas sem ação | **PASSOU** | 72 telas e 1.414 links internos sem erro e sem 404; endereço inventado dá a página 404 do app. Recursos futuros rotulados. Voltar com volta ao Dashboard. |
| 18. Responsividade | **PASSOU** | Conferência de hoje em 375/768/1280: nenhuma rolagem lateral da página; tabelas rolam dentro do quadro (ver `docs/revisao-final.md`). |
| 19. Segurança | **PASSOU com ressalva** | Escuta só em 127.0.0.1. Host estranho → 421. Escrita sem JSON → 415. Limite de corpo ativo. Cookie HttpOnly. Senha com scrypt. Freio de login. SQL parametrizado. Sem segredos no repositório. **B5 continua** (abaixo). |
| 20. Integridade | **PASSOU** | Ativos = soma das espécies. Animal e lote da mesma espécie. Nenhuma pesagem antes da entrada. Alertas apontam para registros que existem. Seed determinístico. Animal vendido mantém o último lote (de propósito, para histórico); as contagens usam só ativos. |
| 21. Ensaio da demo | **NÃO TESTADO** | Depende de você: ensaiar o roteiro (`docs/roteiro-demo.md`). |
| 22. Perguntas ao cliente | **N/A** | Lista para a reunião. |
| 23. Itens conhecidos | ver tabela abaixo | |
| 24. Limites | **PASSOU** | Balança/RFID como "Descoberta técnica pendente"; WhatsApp, offline e PDF como "Futuro". |

## Itens conhecidos (seção 23)

| Item | Continua? | Impacto na demo | Evidência |
|---|---|---|---|
| **B1** Ficha e lote mostram R$ ao Campo | **Sim** | Médio, só se mostrar o perfil Campo | O JSON da ficha para o Campo traz `custoAquisicaoCentavos`, `alimentacaoCentavos` e `totalCentavos`; o do lote traz `valorCentavos`; o Estoque mostra custo e valor. |
| **B2** Dashboard mostra dinheiro ao Campo | **Sim** | Médio, idem | Cards de despesas (R$ 8.160,00) e receitas aparecem para o Campo. |
| **B3** Campo abre formulários de cadastro | **Sim** | Baixo/médio | Para o Campo, `/animais/novo`, `/animais/entrada`, editar animal, lote, local, produto e entrada de estoque abrem (200), e os botões "Novo animal" e "Nova entrada" aparecem na lista. O salvar é recusado (403). |
| **B4** Lançamento ligado a animal vendido | **Sim** | Baixo | Despesa manual ligada ao BOI-040 (vendido) foi aceita (201). Lote encerrado: o seed não tem nenhum, então não foi testado. |
| **B5** `createApp` sem login por padrão | **Sim** | Nenhum (o servidor real passa `auth: true`) | `app.mjs:66` tem o padrão `auth = false`. |
| **B7** Alertas só ao abrir a tela | **Sim** | Baixo | 7 × 8 até abrir Alertas. |
| Custo/Dashboard pesados com volume | Não medido em volume | Nenhum com 68 animais | Telas respondem em ~10–35 ms na cópia de teste. |
| SQLite, um processo | Sim, por desenho | Nenhum na demo | Não apresentar como pronto para muitos usuários. |

## Bugs por gravidade

| # | Problema | Gravidade | Risco na apresentação | Correção sugerida |
|---|---|---|---|---|
| 1 | B1/B2: o Campo vê valores em R$ (ficha, lote, estoque, Dashboard) | **Médio** | Só se você entrar como Campo e o cliente perguntar "o peão vê o caixa?" | Na API, tirar os campos `*Centavos` para o perfil Campo e esconder os cards de dinheiro no Dashboard. |
| 2 | B3: o Campo abre formulários de cadastro que não pode salvar | **Baixo/médio** | Se clicar "Novo animal" como Campo, só descobre o 403 ao salvar | Esconder os botões e mandar esses endereços para "Sem acesso" quando o perfil for Campo. |
| 3 | CSV sem BOM: acentos quebrados no Excel | **Médio** se abrir o CSV no Excel na frente do cliente | Visual ruim | Adicionar BOM UTF-8 no início do CSV (1 linha). |
| 4 | B4: lançamento manual aceita animal vendido (e provavelmente lote encerrado) | **Baixo** | Improvável aparecer | Recusar na validação do lançamento. |
| 5 | B7: Dashboard com 1 alerta a menos até abrir Alertas | **Baixo** | Se alguém comparar os números | Abrir a tela de Alertas uma vez antes da demo, ou calcular os alertas também no Dashboard. |
| 6 | Ponto que vira a noite é recusado | **Baixo** | Só se registrar turno noturno | Aceitar saída no dia seguinte. |
| 7 | Falta README | **Baixo** | Nenhum | Criar um README curto com os comandos. |

**Bloqueadores:** nenhum. **Altos:** nenhum.

## O que NÃO mostrar ao cliente

- **O perfil Campo**, se não for corrigir B1–B3. Ou mostrar só pesagem, manejo e consumo, sem abrir ficha com custo, Dashboard, Estoque nem "Novo animal".
- **Abrir o CSV no Excel**, enquanto não tiver o BOM. Mostrar o relatório na tela, ou dizer que exporta e não abrir.
- **Registro de ponto noturno.**
- **Comparar o número de alertas** entre Dashboard e tela de Alertas sem antes abrir Alertas.

## Antes da demo (obrigatório)

1. Na quarta de manhã: `npm.cmd run demo:reset` e depois `npm.cmd run dev`.
2. Entrar como Administrador, abrir a tela de Alertas uma vez (acerta o B7) e voltar ao Dashboard.
3. Conferir a data no computador da apresentação (formato dd/mm).
4. Ensaiar o roteiro (seção 21).

## Melhorias opcionais, se houver tempo

- Corrigir B1–B3 (esconder dinheiro e cadastros do Campo).
- BOM no CSV.
- B4 e o ponto noturno.
- README.

---

## Recomendação

**APROVADO COM RESSALVAS.**

- Os fluxos críticos passaram ponta a ponta, com os números conferidos a cada passo: entrada → lote → pesagem → compra → consumo → financeiro → venda → Dashboard.
- Não há dupla contagem.
- Login e permissões funcionam na API.
- Build e testes estão verdes.
- Nenhuma tela quebra.

As ressalvas são do perfil Campo (B1–B3), do CSV no Excel e de detalhes de alertas e ponto. Dá para evitar todas no roteiro, ou corrigir em pouco tempo.
