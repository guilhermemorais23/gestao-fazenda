# Revisão final — Partes 7, 8 e 9 (30/11/2026)

Revisão visual feita no navegador (Chromium) em **375 px (celular)**, **768 px (tablet)** e **1280 px (notebook/PC)**. Foram 132 telas: 40 endereços como Administrador nas 3 larguras e 8 como Campo no celular.

Pedido do usuário: **anotar e não corrigir**. Nada desta lista foi mexido.

## Medição automática

- **Rolagem lateral da página:** nenhuma tela. As tabelas largas rolam dentro do próprio quadro.
- **Erro "A API está ligada?":** nenhuma tela.
- **Erro no console do navegador:** nenhum, fora o 404 esperado do endereço inventado.
- **Perfil Campo:** foi mandado para "Sem acesso" em Financeiro, e o menu esconde Financeiro, Compras, Vendas e Equipe.
- **Login, sair e voltar para a página pedida:** funcionando.

## Bugs e ajustes visuais (prioridade para a demo)

| # | Onde | O que acontece | Gravidade |
|---|---|---|---|
| V1 | Financeiro, tablet (768) | O campo **Status** dos filtros fica por baixo do campo **Origem**: os dois se sobrepõem e a seta do Status some. | Média |
| V2 | Financeiro, tablet (768) | Na tabela "Custo acumulado por lote", o "R$" quebra numa linha e o número na outra. Lê mal. | Média |
| V3 | Alertas, Configurações e outras listas com etiqueta | A etiqueta ("Novo", "Futuro", "Descoberta técnica pendente") fica **colada no título**, sem espaço. | Baixa, mas aparece muito |
| V4 | Dashboard | "Movimentação financeira" é um **gráfico de barras**, e "Rebanho por espécie" também. A regra do projeto diz "gráficos sempre de linha". Vem das Partes 1–2, por isso não foi mexido. | Média (regra do projeto) |
| V5 | Dashboard, PC | O cartão "Rebanho por espécie" fica com um **grande espaço vazio** ao lado de "Peso e evolução". | Baixa |
| V6 | Dashboard | Com o filtro padrão (últimos 30 dias), o **resultado aparece negativo em vermelho** (−R$ 2.866,52). Na frente do cliente, a primeira impressão é "a fazenda dá prejuízo". Vale abrir a demo em 90 dias ou ajustar o seed. | Média (apresentação) |
| V7 | Financeiro | As barras de despesa são **azuis**, fora da paleta verde. Pode ser de propósito (receita × despesa), mas destoa do resto. | Baixa |
| V8 | Financeiro, cartões de lançamento | A etiqueta "Pago/Recebido" muda de lugar de um cartão para outro: às vezes na linha do título, às vezes embaixo. | Baixa |
| V9 | Menu lateral, PC 1280×800 | O botão **Sair** fica abaixo da dobra. O menu rola, mas quem não rola não acha o botão. | Baixa |
| V10 | Alertas e Atividades, celular | Os 3 cartões de contagem empilham um por linha e ocupam meia tela antes da lista. Caberiam lado a lado. | Baixa |
| V11 | Relatório na tela, celular | A tabela rola para o lado sem nenhuma dica visual, e a primeira coluna (código) não fica fixa. | Baixa |
| V12 | Animais, celular | A lista mostra os 67 animais em cartões, sem paginação: a página passa de 14 mil px. | Baixa |
| V13 | Configurações (Parte 9) | Na tabela de perfis, a coluna "Área" tem letra menor que as outras colunas. | Baixa |
| V14 | Configurações (Parte 9) | Nas regras dos alertas, cada item vira uma caixa com borda e o texto encosta na borda esquerda. | Baixa |
| V15 | Meu ponto, data | No navegador em inglês, a data aparece como 11/30/2026. Num Windows em português aparece certo (dd/mm). Conferir no PC da demo. | Conferir |

## Bugs e pontos de regra (não visuais)

| # | Onde | O que acontece |
|---|---|---|
| B1 | Ficha do animal com o perfil Campo | A API devolve **custo de aquisição e custo consolidado** (R$) ao Campo, que não deveria ver dinheiro (D4). Achado da segurança, ficou para decisão. |
| B2 | Dashboard com o perfil Campo | Mostra despesas, receitas e resultado. Ficou como decisão (D4). |
| B3 | Perfil Campo | Consegue **abrir** os formulários de cadastro (ex.: /animais/novo). Só o salvar é recusado (403). Melhor esconder o botão ou mandar para "Sem acesso". |
| B4 | Lançamento manual (Parte 7) | Dá para ligar o lançamento a um lote encerrado ou a um animal vendido ou morto. |
| B5 | `createApp` | Sobe **sem login** se alguém esquecer `auth: true`. Hoje o servidor de verdade passa `auth: true`, então não há falha. Sugestão: inverter o padrão. |
| B6 | Desempenho | O relatório "custos" calcula o custo animal por animal, e o custo por lote faz várias consultas. Com 67 animais vai bem; com milhares, pesa. |
| B7 | Alertas calculados | Atividade atrasada, sem pesagem e despesa acima do limite só são criados quando alguém abre a tela de Alertas, nunca pelo Dashboard. Isso foi feito de propósito, para não mudar os números congelados. Resultado: o Dashboard pode mostrar menos alertas que a tela de Alertas. |

## Corrigido nesta rodada (segurança da Parte 8)

- O perfil Campo conseguia furar a permissão com letra maiúscula, barra no fim ou `%XX` (ex.: `/api/FINANCEIRO`).
  - Corrigido: o caminho é normalizado antes da checagem, e os relatórios de dinheiro também recusam o Campo dentro da rota.
  - Com teste.
- O freio de tentativas de login travava todo mundo depois de 10 erros, porque tudo chega pelo mesmo IP do Next.
  - Agora conta por login, e o login certo zera a contagem.
  - Com teste.

## Acertos de gravidade baixa e conferência visual (30/11/2026, versão 0.9.2)

Conferido no Edge (headless, em português) em 375, 768 e 1280 px, com banco limpo.

| # | Situação |
|---|---|
| V1, V2, V4, V5, V6, V12 | Já corrigidos nos ajustes da demo. |
| V3 | **Corrigido.** A etiqueta tem espaço do título (Alertas, Configurações). |
| V7 | **Mantido de propósito.** O azul separa despesa (azul) de receita (verde), igual ao gráfico de linha do Dashboard. Vermelho passaria a ideia de "alarme", e outro verde confundiria com receita. |
| V8 | **Corrigido.** No cartão de lançamento, Pago/Recebido fica sempre no topo, à direita. |
| V9 | **Corrigido.** No PC, nome, perfil e Sair ficam numa faixa só, e o Sair aparece sem rolar em 1280×800. |
| V10 | **Corrigido.** Os 3 cartões de contagem de Alertas e Atividades ficam lado a lado no celular. |
| V11 | **Corrigido.** O relatório no celular mostra "Arraste a tabela para o lado…" e a primeira coluna fica fixa. |
| V13 | **Corrigido.** A coluna Área tem a mesma letra das outras. |
| V14 | **Corrigido.** As regras dos alertas têm folga da borda. |
| V15 | **Conferido.** Com o navegador em português a data sai 30/11/2026. Ainda vale olhar no PC da demo. |

Achados da conferência visual, também corrigidos:

- **Pesagens no celular** tinha rolagem lateral da página inteira: a tabela esticava o bloco que abre e fecha. Agora a tabela rola dentro do quadro.
- **Financeiro:** a descrição do lançamento ficava centralizada e em letra pequena, e a Categoria/Origem e a etiqueta de status estavam em letra de número (mono). Agora a descrição fica à esquerda, com letra normal, e o texto usa a fonte de texto.
- **Dashboard › Movimentação financeira › Ver os valores** (celular): o "R$" quebrava longe do número. Agora fica na mesma linha.

Ficou anotado (não mexido):

- Gráfico "Movimentação financeira" no celular: o "R$ 0" do eixo encosta na primeira data (01/11). É leve; dá para resolver afastando o texto do eixo.
- Alertas no celular: o filtro Status corta o texto ("Abertos (novos"). Um rótulo mais curto ("Abertos") resolveria.
- Na tabela de Lançamentos, o título "Descrição" fica centralizado sobre um texto alinhado à esquerda. Fica assim para seguir a regra das tabelas centralizadas.
