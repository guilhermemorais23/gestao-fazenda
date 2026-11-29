# MVP Demonstrativo — Sistema Integrado de Gestão da Fazenda

**Versão:** 0.1 — Documento-base de produto, escopo e apresentação  
**Objetivo imediato:** construir uma demonstração navegável e convincente até **quarta-feira, 02/12/2026**, com dados fictícios e um fluxo integrado de operação.  
**Status:** especificação inicial para validação com o cliente.  

---


## 1. Visão do produto

Criar uma plataforma central para registrar, acompanhar e demonstrar a gestão de uma fazenda com operação de **bovinos, ovinos e equinos**, incluindo animais, lotes, pesagens, alimentação, sanidade, reprodução, compras, vendas, estoque, pessoas, atividades e financeiro.


O sistema deve responder, com poucos cliques, perguntas como:
- Quantos animais temos e onde estão?
- Quando cada animal entrou e qual era seu peso?
- Quanto ele pesou nas últimas pesagens e quanto ganhou de peso?
- Quanto de ração/suplemento foi consumido por animal ou lote?
- Quanto custou manter determinado lote ou animal?
- Quais manejos foram realizados, por quem e quando?
- O que está próximo de vencer, acabar, acontecer ou precisar de atenção?
- Quanto foi gasto, quanto entrou de receita e qual o resultado estimado?

### 1.1 Estratégia do MVP

Este MVP **não será uma implementação completa de todas as regras pecuárias**. Será um modelo de demonstração que representa todas as áreas principais, com dados de exemplo e fluxos suficientes para explicar a proposta e validar a direção do produto.


**Princípio:** toda funcionalidade exibida deve ter um nível de interação real coerente. Não apresentar botão que aparenta funcionar e não faz nada. Onde a integração ou regra complexa ainda não estiver pronta, mostrar claramente como *Preparado para integração*, *Simulação* ou *Futuro*.


### 1.2 Objetivos da demonstração

1. Mostrar uma visão geral da fazenda e do rebanho.
2. Mostrar cadastro e ficha completa de um animal.
3. Mostrar lote e transferência de animais.
4. Registrar entrada de animal e saída/venda.
5. Registrar pesagem e evolução do peso.
6. Registrar entrada e consumo/saída de ração ou suplemento.
7. Demonstrar estoque atualizado por movimentações.
8. Demonstrar um manejo sanitário/reprodutivo.
9. Registrar despesa e receita e visualizar o impacto financeiro.
10. Mostrar funcionários/responsáveis e atividades.
11. Mostrar alertas e relatórios básicos.
12. Explicar a futura integração com balança, leitor RFID e uso offline.

---

## 2. Usuários, perfis e permissões (demo)

### Perfis sugeridos
- **Proprietário:** acesso total, dashboard e financeiro.
- **Administrador:** gestão operacional e configurações.
- **Gerente:** animais, lotes, manejos, estoque e relatórios.
- **Campo:** registrar tarefas, alimentação, pesagens e manejo autorizado.
- **Veterinário:** sanidade, tratamentos e reprodução.
- **Financeiro:** compras, despesas, receitas e relatórios financeiros.
- **Consulta:** somente visualização.


### MVP

Implementar login e pelo menos 2 perfis de demonstração (Administrador e Campo/Operador), ou simular permissões visualmente se o prazo exigir. A arquitetura e os componentes devem permitir ampliar permissões depois.


---

## 3. Navegação principal

Sugestão de menu lateral:

1. **Dashboard**
2. **Animais**
3. **Lotes**
4. **Pesagens**
5. **Manejo**
   - Alimentação
   - Sanidade
   - Reprodução
   - Atividades
6. **Estoque**
7. **Financeiro**
8. **Compras**
9. **Vendas**
10. **Equipe**
11. **Locais**
12. **Relatórios**
13. **Alertas**
14. **Configurações / Integrações**

Para a demo, os módulos podem estar em uma navegação simples, com páginas funcionais e sem excesso de submenus.


---

## 4. Dashboard — visão geral

### Indicadores principais (cards)
- Total de animais ativos.
- Bovinos, ovinos e equinos.
- Animais em confinamento.
- Peso médio atual (se houver registros de peso).
- Estoque de ração/suplemento (quantidade e valor estimado).
- Despesas do período.
- Receitas do período.
- Resultado do período (receita menos despesas; deixar claro se é resultado simplificado).

### Blocos de dashboard
- **Rebanho por espécie:** gráfico ou distribuição.
- **Peso / evolução:** gráfico com dados fictícios de pesagem.
- **Movimentação financeira:** entradas x saídas.
- **Estoque crítico:** produtos abaixo do estoque mínimo.
- **Agenda/alertas:** vacinação, vermifugação, manejo, pesagem pendente e previsões de parto (demo).
- **Atividades recentes:** últimas movimentações de animais, pesagens, manejos e lançamentos financeiros.

### Filtros
- Período.
- Espécie.
- Lote.

### Critério de aceite
Dashboard abre sem erros, exibe dados consistentes com os cadastros e os números mudam quando registros da demo são adicionados ou alterados, sempre que possível.


---

## 5. Cadastro de animais e ficha individual

### 5.1 Cadastro
Campos mínimos:
- Identificador interno (gerado ou digitado).
- Número do brinco / RFID (opcional no MVP).
- Nome/apelido (opcional).
- Espécie: bovino, ovino, equino.
- Raça.
- Sexo.
- Categoria/fase (bezerro, matriz, reprodutor, cria, recria, engorda, etc.; opções podem variar por espécie).
- Data de nascimento (ou estimada, com indicação).
- Origem: compra, nascimento, transferência, outro.
- Data de entrada na fazenda.
- Valor de aquisição (se comprado).
- Peso de entrada (opcional; pode ser lançado via pesagem).
- Lote atual.
- Local atual (pasto, piquete, curral, confinamento, baia etc.).
- Pai e mãe (opcionais; selecionar animais existentes).
- Status: ativo, vendido, transferido, morto, perdido/inativo.
- Foto principal (opcional).
- Observações.

### 5.2 Lista de animais
- Busca por código, brinco, nome.
- Filtro por espécie, sexo, lote, categoria, status e local.
- Ordenação por código, data de entrada, peso (quando disponível).
- Ação: visualizar ficha, editar, registrar pesagem, movimentar, registrar manejo.
- Cadastro individual e, se viável, cadastro/importação em lote.

### 5.3 Ficha do animal — abas ou seções
- Resumo.
- Pesagens.
- Manejo e sanidade.
- Alimentação/custos.
- Reprodução/genealogia.
- Movimentações.
- Documentos e fotos.

### 5.4 Linha do tempo
Eventos exibidos por data:
- Entrada.
- Pesagem.
- Alimentação/manejo.
- Vacina/medicação/vermifugação.
- Reprodução/gestação/parto.
- Mudança de lote/local.
- Venda, transferência, morte ou baixa.

### Aceite
Um animal pode ser criado, editado, encontrado na listagem, aberto em ficha e ter pelo menos pesagem, manejo, movimentação e custo/registro financeiro vinculados.

---

## 6. Lotes, grupos e locais

### 6.1 Lotes
Campos:
- Nome/código.
- Espécie.
- Objetivo: cria, recria, engorda, confinamento, reprodução, outro.
- Data de formação.
- Local/pasto/piquete/confinamento.
- Responsável.
- Observações.
- Status.

Funções:
- Criar lote.
- Ver quantidade de animais.
- Adicionar/remover animais.
- Transferir animais entre lotes.
- Consultar peso médio (com base nas pesagens existentes).
- Consultar custos lançados no lote.

### 6.2 Locais
Cadastro básico de locais:
- Fazenda (se houver mais de uma, preparar estrutura multi-fazenda).
- Pasto.
- Piquete.
- Curral.
- Confinamento.
- Baia.
- Galpão/depósito.

Campos: nome, tipo, capacidade opcional, área opcional, status e observação.

### Aceite
Criar lote, vincular animais e mudar lote/local com histórico da movimentação.

---

## 7. Pesagem e evolução de peso

### 7.1 Registro de pesagem
Campos:
- Animal individual ou lote (preferencialmente individual para demo; lote pode ter pesagem média/estimada claramente identificada).
- Peso (kg).
- Data e hora.
- Tipo: entrada, acompanhamento, pré-venda, saída, outro.
- Local/equipamento.
- Responsável.
- Observação.
- Origem do dado: manual, importado ou integração.

### 7.2 Indicadores calculados
- Peso anterior.
- Peso atual.
- Ganho total entre registros.
- Dias entre pesagens.
- Ganho médio diário (GMD), somente quando datas e pesos válidos estiverem disponíveis.
- Gráfico de evolução.
- Comparação com média do lote, se houver dados.

**Fórmula GMD:** (peso atual − peso anterior) ÷ número de dias entre pesagens. Não calcular se o intervalo for zero/negativo ou faltar peso/data válida.

### 7.3 Integração com balança — requisito de descoberta
**Não assumir que a balança atual é compatível.** Antes de prometer integração, descobrir:
- Marca e modelo exatos.
- Foto do indicador/display e das etiquetas de identificação.
- Manual técnico ou link do fabricante.
- Possui porta USB? Serial/RS-232? Bluetooth? Wi-Fi? Ethernet?
- Existe saída de dados de peso, além do display?
- Protocolo/documentação de comunicação.
- Software atual e como exporta os dados.
- A balança transmite peso automaticamente ou exige comando/estabilização?
- Como identifica o animal (RFID, teclado, brinco digitado)?
- Computador, tablet ou celular disponível no curral?
- Distância, conectividade e rede no local?
- É necessário capturar apenas o peso ou peso + identificação + data + hora?
- O fabricante permite conectar equipamento de terceiros?

### MVP de demonstração para pesagem
- Entrada manual de peso funcional.
- Histórico e gráfico.
- GMD calculado quando válido.
- Campos “Equipamento” e “Origem”.
- Tela de integração com status **Aguardando identificação/modelo da balança**.
- Simulação de leitura de equipamento apenas se identificada claramente como SIMULAÇÃO, sem fingir que está conectado a equipamento real.

### Aceite
Registrar uma pesagem, consultar histórico e visualizar alteração do peso e GMD.

---

## 8. Alimentação, ração e suplementos

Este módulo precisa estar no MVP porque é essencial para controlar custo.


### 8.1 Produtos de alimentação
Cadastro:
- Nome.
- Categoria: ração, suplemento, sal mineral, milho, silagem, ingrediente, outro.
- Unidade: kg, saco, tonelada, litro, unidade (configurável, conforme aplicável).
- Estoque mínimo.
- Custo de referência/custo médio.
- Fornecedor padrão (opcional).
- Observação.

### 8.2 Entrada de ração/insumo
Campos:
- Produto.
- Quantidade recebida.
- Unidade.
- Custo unitário.
- Custo total.
- Data.
- Fornecedor.
- Documento/nota (opcional).
- Depósito/local.
- Responsável.
- Observação.

Ao confirmar:
- Aumentar estoque.
- Registrar movimentação de entrada.
- Registrar despesa financeira (se a compra foi paga/lançada; evitar duplicar lançamento financeiro automático se o fluxo de compra já criar a despesa).
- Atualizar custo/valor do estoque conforme regra definida.

### 8.3 Consumo/saída de alimentação
Campos:
- Produto.
- Quantidade retirada/consumida.
- Unidade.
- Data e hora.
- Destino: animal, lote, confinamento, local ou centro de custo.
- Quantidade de animais (se for lote).
- Responsável.
- Observação.

Ao confirmar:
- Reduzir estoque.
- Registrar movimentação de saída.
- Registrar custo no destino selecionado (lote/animal/centro de custo).
- Atualizar alertas de estoque mínimo.

### 8.4 Fórmulas e dietas — demonstração
Criar um recurso simples de dieta:
- Nome da dieta.
- Ingredientes.
- Quantidade ou percentual por ingrediente.
- Custo estimado.
- Lote/espécie a que se destina.

No MVP, pode ser apenas uma composição demonstrativa; cálculo nutricional profissional não está incluído e deve ser validado por especialista.

### 8.5 Aceite
Entrada de produto aumenta saldo; consumo reduz saldo; ambas as movimentações ficam no histórico e custo de saída é associado ao lote/animal/destino.

---

## 9. Estoque e movimentações

### 9.1 Estoque demonstrativo
Categorias:
- Alimentação/ração/suplementos.
- Medicamentos e vacinas.
- Insumos.
- Materiais/equipamentos (opcional).

### 9.2 Movimentações
Tipos:
- Entrada por compra.
- Entrada manual/ajuste autorizado.
- Consumo/manejo.
- Perda/descarte.
- Transferência entre depósitos.
- Saída de venda, quando produto comercializado.

Campos: item, tipo, quantidade, unidade, data/hora, origem/destino, responsável, custo unitário, custo total, referência (compra/manejo/ajuste) e observação.

### 9.3 Regras
- Não permitir saída maior que o estoque disponível, salvo se existir regra explícita de estoque negativo e permissão.
- Toda alteração deve gerar movimentação, não apenas mudar o saldo.
- Saldo deve ser derivável das movimentações ou conciliado com elas.
- Ajustes precisam indicar motivo e usuário.
- Mostrar estoque mínimo e alerta.

### Aceite
Saldo e histórico de movimentações consistentes, incluindo entrada de compra e saída por consumo.

---

## 10. Sanidade e manejo veterinário

### 10.1 Tipos de eventos
- Vacinação.
- Vermifugação.
- Medicamento/tratamento.
- Exame/diagnóstico.
- Doença/ocorrência.
- Consulta veterinária.
- Procedimento.
- Outros manejos.

### 10.2 Registro
- Animal ou lote.
- Tipo.
- Produto/procedimento.
- Data/hora.
- Dose/quantidade e unidade (quando aplicável).
- Responsável.
- Veterinário (opcional).
- Custo.
- Próxima data (opcional).
- Observação.
- Anexo/foto.

### 10.3 Demonstração
Mostrar um registro de vacinação ou vermifugação e um alerta de próximo manejo. Regras clínicas, protocolos e dosagens não serão prescritos pelo sistema neste MVP.


---

## 11. Reprodução e genealogia — visão demonstrativa

### Dados possíveis
- Animal/matriz.
- Reprodutor/pai.
- Método: monta natural, inseminação ou outro.
- Data do evento.
- Protocolo (opcional).
- Resultado/diagnóstico.
- Previsão de parto (quando informada/definida por profissional).
- Parto/nascimento.
- Filhote(s) vinculado(s).
- Observações.

### MVP
- Aba de reprodução no perfil.
- Registro simples de evento reprodutivo.
- Vínculo de pai/mãe.
- Visualização básica de genealogia (se dados disponíveis).
- Alguns dados de exemplo.

Não incluir cálculo reprodutivo avançado, protocolos veterinários ou indicadores de melhoramento genético no MVP.


---

## 12. Entrada, saída, compra e venda de animais

### 12.1 Entrada
Registrar:
- Animal ou quantidade/lote.
- Origem.
- Fornecedor/vendedor.
- Data.
- Peso de entrada.
- Valor unitário/total.
- Identificação.
- Lote/local de destino.
- Responsável.
- Documentos e fotos.

**Impactos esperados:** animal entra no rebanho; peso inicial pode gerar pesagem; compra cria registro financeiro/despesa, evitando duplicidade; animal é vinculado a lote/local.

### 12.2 Venda/saída
Registrar:
- Animal ou lote.
- Tipo de saída: venda, transferência, morte, perda, descarte, outra.
- Data.
- Peso de saída, quando aplicável.
- Comprador/destino.
- Valor de venda.
- Despesas associadas (frete, comissão, taxas, etc.).
- Responsável.
- Documento.
- Observação.

**Impactos esperados:** status do animal atualizado; animal não aparece como ativo no rebanho; evento preservado; receita lançada (quando venda); custos e resultado atualizados.

### 12.3 Demonstração
Mostrar entrada de um animal comprado, pesagem inicial, despesas de criação, pesagem posterior e venda simulada com cálculo de receita e custos.

---

## 13. Financeiro — obrigatório no MVP

O MVP precisa de um **financeiro simplificado, porém integrado**.

### 13.1 Categorias de entradas
- Venda de animais.
- Venda de produtos.
- Outras receitas.
- Ajustes de entrada (restritos e identificados).

### 13.2 Categorias de saídas
- Compra de animais.
- Ração e alimentação.
- Suplementos.
- Medicamentos/vacinas.
- Veterinário.
- Funcionários/mão de obra (demo simplificada).
- Combustível.
- Manutenção.
- Frete.
- Equipamentos.
- Outras despesas.

### 13.3 Lançamento financeiro
Campos:
- Tipo: receita/despesa.
- Categoria.
- Descrição.
- Valor.
- Data de competência.
- Data de pagamento/recebimento (opcional).
- Status: previsto, pendente, pago/recebido, cancelado.
- Forma de pagamento (opcional).
- Fazenda.
- Animal/lote (opcional).
- Fornecedor/cliente (opcional).
- Referência vinculada (compra, venda, manejo, consumo, entrada de animal).
- Observação.

### 13.4 Financeiro integrado
Os principais fluxos devem criar lançamentos ou permitir confirmação de criação, sem duplicar:
- Compra de animal → despesa/custo de aquisição.
- Compra de ração → despesa + entrada de estoque.
- Consumo de ração → baixa de estoque + custo atribuído ao lote/animal (não criar nova despesa de caixa, pois a compra já foi contabilizada; tratar como custo de consumo/competência para evitar dupla contagem).
- Venda de animal → receita + saída do rebanho.
- Manejo com produto → baixa de estoque + custo do manejo.
- Compra de medicamento → despesa + estoque.

### 13.5 Dashboard financeiro
- Total de receitas no período.
- Total de despesas no período.
- Resultado simplificado.
- Despesas por categoria.
- Receitas por categoria.
- Custos associados a animais/lotes.
- Filtro por período.

### 13.6 Custo por animal/lote — demonstração
Mostrar custo acumulado estimado, com fontes:
- Aquisição.
- Alimentação consumida.
- Sanidade.
- Manejo.
- Outros custos diretamente atribuídos.

**Nota de escopo:** rateio de despesas indiretas (salários, energia, infraestrutura, depreciação) e contabilidade formal não estão incluídos no MVP; mostrar como evolução futura ou método simplificado claramente explicado.

### Aceite
Cadastrar receita/despesa, filtrar período, visualizar resumo e vincular custo a animal/lote. Entradas/saídas de ração e animal devem refletir no financeiro conforme as regras acima.


---

## 14. Compras e fornecedores — versão MVP

### Cadastro de fornecedor
- Nome/empresa.
- CPF/CNPJ (opcional na demo).
- Contato.
- Telefone/e-mail.
- Categoria de fornecimento.
- Observação.

### Compra
- Fornecedor.
- Data.
- Produtos/animais.
- Quantidade.
- Valor unitário e total.
- Status de pagamento.
- Documento/nota.
- Destino de estoque/lote.

### MVP
Compra simples de insumo/ração com entrada automática no estoque e despesa associada. Compra de animais pode usar fluxo específico de entrada animal.

---

## 15. Vendas — versão MVP

- Cliente/comprador.
- Animal/lote.
- Data.
- Quantidade.
- Peso.
- Preço unitário ou preço/kg.
- Valor total.
- Despesas relacionadas.
- Status do recebimento.
- Observações.

### MVP
Registrar venda demonstrativa, retirar animal do rebanho ativo e criar receita financeira.

---

## 16. Funcionários, ponto e atividades

### Cadastro de funcionário
- Nome.
- Cargo/função.
- Contato.
- Status.
- Permissão/role.

### Atividades
- Título/tipo.
- Data e hora.
- Responsável.
- Animal/lote/local.
- Descrição.
- Status (pendente/concluída).
- Foto/anexo (opcional).

### Ponto — demo simplificada
- Registro de entrada/saída ou jornada demonstrativa.
- Consulta por funcionário e período.
- Horas calculadas de forma básica.

**Fora do MVP:** folha de pagamento, banco de horas conforme legislação, biometria, geolocalização, integração oficial de ponto, cálculo trabalhista e controles de conformidade completos.

---

## 17. Fotos, arquivos e documentos

- Foto principal do animal.
- Galeria de fotos por animal.
- Fotos vinculadas a manejo/evento.
- Anexo de documento de compra/venda.
- Documentos sanitários e reprodutivos (demo).

### MVP
Se upload real não for viável no prazo, usar suporte básico a imagem/local ou placeholders claramente demonstrativos. Evitar simular upload funcional se não houver armazenamento real.

---

## 18. Alertas

### Alertas demonstrativos
- Estoque abaixo do mínimo.
- Manejo/vacina próximo.
- Animal sem pesagem há determinado período (regra demo configurável).
- Atividade pendente.
- Animal próximo da data prevista de parto (se dado inserido).
- Despesa/custo acima de limite demonstrativo.

### MVP
Lista de alertas com status: novo, visto, resolvido. Não é necessário envio por WhatsApp/e-mail nesta etapa.

---

## 19. Relatórios e exportação

### Relatórios do MVP
- Inventário atual de animais por espécie/lote/status.
- Pesagens e evolução.
- Movimentações de animais.
- Entradas/saídas de estoque.
- Consumo de ração por lote.
- Receitas e despesas por período.
- Custo estimado por animal/lote.
- Manejos registrados.

### Exportação
Prioridade:
1. Visualização na tela.
2. CSV/Excel, se fácil de entregar.
3. PDF como evolução, caso o prazo permita.

---

## 20. Integrações e dispositivos

### 20.1 Balança
**Status:** descoberta técnica pendente.  
No MVP: pesagem manual e interface preparada para equipamento. Não declarar integração real antes de testar com equipamento físico/modelo/protocolo.

### 20.2 RFID/brincos eletrônicos
**Status:** futuro/descoberta.  
Identificar modelo de leitor, frequência, protocolo e forma de conexão.

### 20.3 WhatsApp, e-mail e notificações externas
**Status:** futuro.  
MVP usa alertas internos. Integrações externas dependem de provedor, credenciais, custos e aprovação.

### 20.4 Offline
**Status:** futuro ou protótipo simples.  
MVP online-first; confirmar qualidade da internet na fazenda e prioridade real do offline antes de desenhar sincronização.

---

## 21. Segurança, auditoria e confiabilidade

### Requisitos básicos
- Autenticação.
- Senhas armazenadas com hash seguro.
- Controle de acesso por perfil.
- Validação de dados no backend.
- Proteção contra acesso indevido.
- Logs de ações críticas.
- Backup.
- Política de recuperação.
- Registro de alterações em dados críticos.
- Evitar exclusão definitiva de eventos de manejo, pesagem, movimentação e financeiro.

### Auditoria mínima
Para eventos críticos, registrar:
- Usuário.
- Ação.
- Data/hora.
- Registro afetado.
- Valores anterior e novo (quando aplicável).

---

## 22. Dados fictícios para a apresentação

Criar dados consistentes entre telas para que a demo pareça uma operação real, mas identificá-los internamente como dados fictícios.

### Fazenda demonstrativa
- Nome: Fazenda Horizonte (nome fictício; trocar por nome aprovado para apresentação).
- Localização: município/UF fictício ou endereço autorizado pelo cliente.
- Área: valor demonstrativo.

### Rebanho sugerido para demo
- 40 bovinos.
- 20 ovinos.
- 8 equinos.
- 2 lotes de bovinos (recria e confinamento).
- 1 lote ovino.
- Equinos cadastrados individualmente.

### Exemplos de animais
IDs de demonstração:
- BOI-001 a BOI-040.
- OVI-001 a OVI-020.
- EQU-001 a EQU-008.

### Dados fictícios a preparar
- Pesos de entrada e 2–3 pesagens posteriores para parte dos animais.
- Pelo menos 5 eventos sanitários.
- Pelo menos 3 eventos reprodutivos.
- Entradas de 3 produtos de estoque.
- Saídas/consumos de ração vinculadas a lotes.
- Compra de animal e compra de ração.
- Venda de animal demonstrativa.
- Despesas operacionais.
- 3 funcionários e tarefas.
- 5 alertas.

**Regra:** valores e dados fictícios não devem ser apresentados como dados reais da fazenda.

---

## 23. Roteiro da demonstração (8–12 minutos)

### 1 — Dashboard (1 min)
Mostrar visão geral: animais, espécies, lotes, pesos, estoque, despesas, receitas e alertas.

### 2 — Animal (1–2 min)
Abrir um animal, mostrar cadastro, foto, identificação, lote/local e timeline.

### 3 — Entrada de animal (1 min)
Demonstrar entrada, peso, custo de aquisição e vinculação ao lote.

### 4 — Pesagem (1 min)
Registrar peso manual, mostrar histórico, ganho total e GMD.

### 5 — Alimentação e estoque (2 min)
Mostrar compra/entrada de ração, saldo de estoque e consumo destinado a um lote. Demonstrar baixa automática do estoque e atribuição de custo.

### 6 — Manejo sanitário/reprodução (1 min)
Registrar uma vacina/vermifugação ou evento reprodutivo e mostrar no histórico do animal.

### 7 — Financeiro (2 min)
Mostrar despesa de compra/alimentação, receita de venda e resumo do período. Abrir custo de lote/animal.

### 8 — Venda (1 min)
Registrar ou abrir venda demonstrativa, mostrar baixa do animal e receita.

### 9 — Futuro e integrações (1 min)
Mostrar tela de balança com status “integração pendente de validação do modelo”, explicar RFID, offline, mobile, reprodução avançada e expansão.

---

## 24. Perguntas para o cliente — discovery/levantamento

### Fazenda e operação
1. Qual é o nome oficial da fazenda e onde fica?
2. Quantas propriedades/áreas serão controladas?
3. Qual área total e quais áreas produtivas existem?
4. Quantos animais existem hoje por espécie?
5. Quantos animais espera ter nos próximos 12, 24 e 36 meses?
6. A operação será cria, recria, engorda, confinamento, reprodução ou combinação?
7. Há animais de terceiros que precisam ser controlados separadamente?

### Identificação animal
8. Como identificam atualmente cada animal: brinco, tatuagem, nome, RFID ou planilha?
9. O código de identificação já existe ou o sistema deverá gerar?
10. É necessário registrar pai, mãe e genealogia de todos os animais?
11. Existem dados históricos que precisam ser importados? Em quais formatos?
12. O cadastro será individual ou haverá lotes de animais com identificação coletiva em algum cenário?

### Pesagem e balança
13. Qual a marca e modelo da balança?
14. Poderiam enviar fotos da balança, do indicador, das etiquetas e das portas/conexões?
15. A balança possui USB, Serial/RS-232, Bluetooth, Wi-Fi ou Ethernet?
16. Existe manual ou documentação do fabricante?
17. Hoje como os pesos são guardados: papel, Excel, software, impressão?
18. O peso precisa ser associado automaticamente ao animal? Como a identificação será feita?
19. Existe computador, tablet ou celular próximo à balança?
20. A internet funciona no local de pesagem?
21. A pesagem deve capturar data/hora, operador, animal, lote e peso automaticamente?

### Alimentação e estoque
22. Quais rações, suplementos, ingredientes e insumos são utilizados?
23. Quais unidades de medida: kg, sacos, tonelada, litros?
24. Como controlam entrada e saída hoje?
25. Existe depósito único ou vários depósitos?
26. O consumo é lançado por animal, por lote ou estimado por trato?
27. Quer registrar sobra de cocho e perdas?
28. Quer controlar formulação de dietas ou apenas composição e custo?
29. Há estoque mínimo e alertas de compra?
30. O estoque precisa controlar lote de fabricação e validade?

### Confinamento e produção
31. Quantos animais por ciclo de confinamento?
32. Qual a duração média do ciclo?
33. Quais dados são necessários para comparar ciclos?
34. Como são calculadas e acompanhadas as dietas hoje?
35. O sistema deverá calcular conversão alimentar ou apenas armazenar os dados?
36. Quais indicadores o proprietário considera essenciais?

### Reprodução e sanidade
37. Quais espécies terão controle reprodutivo?
38. Quais eventos precisam ser registrados para bovinos, ovinos e equinos?
39. O veterinário participa do sistema? Precisa de usuário próprio?
40. Existem protocolos sanitários atuais para importar ou cadastrar?
41. É necessário alertar sobre datas de vacinação, tratamentos, gestação e parto?
42. Pedigree e genealogia são importantes para todos os equinos ou outros animais também?

### Financeiro e custos
43. O financeiro será caixa, competência ou os dois?
44. Quais despesas devem ser controladas?
45. Deseja custo por animal, por lote, por espécie, por ciclo e por fazenda?
46. Como devem ser rateados custos indiretos (funcionários, energia, estrutura, combustível)?
47. Compras de ração devem atualizar estoque e financeiro automaticamente?
48. Vendas de animais devem atualizar o rebanho e gerar receita automaticamente?
49. Quer controlar contas a pagar e receber, vencimentos e pagamentos?
50. Precisa de exportação para contador ou integração contábil?
51. Há planilhas ou software financeiro que será substituído/integrado?

### Funcionários e rotina
52. Quantos funcionários utilizarão o sistema?
53. Quais funções e permissões cada pessoa deve ter?
54. O ponto será apenas registro interno ou precisa atender requisitos legais de controle de jornada?
55. Como os funcionários registram atividades hoje?
56. É necessário exigir foto como evidência em quais tarefas?
57. A fazenda tem sinal de internet em todos os locais?
58. O uso será por celular, tablet, computador ou todos?
59. O modo offline é indispensável desde a primeira versão?

### Gestão, relatórios e alertas
60. Quais 5 relatórios o proprietário mais precisa?
61. Quais indicadores ele quer ver no dashboard diariamente?
62. Quais alertas são indispensáveis?
63. Deseja notificações via WhatsApp, e-mail ou apenas dentro do sistema?
64. Quem poderá consultar o financeiro?
65. É necessário exportar PDF, Excel ou CSV?

### Futuro e produto
66. O sistema será exclusivo da propriedade ou existe intenção de vender para outras fazendas?
67. Se virar produto, outras propriedades precisam ter dados completamente separados?
68. Será necessário cobrar assinatura?
69. Existe marca/nome/logo desejado para o produto?
70. Qual orçamento inicial está previsto?
71. Qual é a prioridade real: operar já, substituir um sistema atual ou começar a preparar o negócio para 2027?
72. O que é obrigatório para a primeira entrega e o que pode esperar?

---

## 25. Decisões e pendências a confirmar

| Tema | Decisão/Pendência | Status |
|---|---|---|
| Nome e identidade do sistema | Definir com cliente | Pendente |
| Nome da fazenda na demo | Confirmar/usar fictício | Pendente |
| Espécies | Bovinos, ovinos, equinos confirmados no pedido inicial | Confirmar detalhes |
| Quantidade inicial de animais | Levantar | Pendente |
| Identificação | Brinco/RFID/código | Pendente |
| Balança | Marca/modelo/portas/protocolo | **Crítico** |
| Financeiro | Método simplificado do MVP | Definir e validar |
| Estoque | Unidade, depósitos, produtos | Pendente |
| Offline | Necessidade e áreas sem sinal | Pendente |
| Funcionários/ponto | Escopo e requisitos legais | Pendente |
| Importação de dados | Planilhas/software atual | Pendente |
| Integrações | Equipamentos e APIs | Pendente |
| SaaS futuro | Confirmar intenção | Pendente |

---

## 26. Fora do escopo do MVP demonstrativo

A menos que seja aprovado como requisito adicional, não incluir na entrega rápida:
- Integração real com qualquer balança sem modelo e teste.
- Integração real RFID.
- Sincronização offline completa.
- Aplicativo nativo de iOS/Android.
- Folha de pagamento e cálculos trabalhistas.
- Controle de ponto com conformidade legal completa.
- Contabilidade formal ou fiscal.
- Emissão de documentos fiscais.
- Integrações bancárias.
- Cálculo nutricional profissional de dietas.
- Prescrição de protocolo veterinário.
- Genética/melhoramento avançado.
- GIS/mapa georreferenciado completo.
- Telemetria/IoT.
- IA preditiva em produção.
- SaaS multi-tenant completo e billing.
- Portal externo para fornecedores/compradores.
- Importação automatizada de todos os sistemas antigos.

Esses itens podem ser exibidos no roadmap, mas não devem ser considerados entregues sem implementação e validação.

---

## 27. Plano de trabalho até quarta-feira — MVP demonstrativo

**Meta:** demo integrada, visualmente consistente e com fluxos essenciais funcionando. Priorizar vertical slices (um fluxo completo) em vez de telas desconectadas.

### Dia 1 — Base e navegação
- Definir estrutura e identidade visual.
- Layout principal, sidebar, header e navegação.
- Dashboard com dados mockados consistentes.
- Cadastro/listagem de animais.
- Ficha do animal.
- Seed de dados fictícios.

### Dia 2 — Operação
- Lotes e locais.
- Entrada de animal.
- Pesagem manual e histórico.
- Produtos/estoque.
- Entrada de ração.
- Saída/consumo de ração por lote.
- Manejo básico (sanidade ou evento).

### Dia 3 — Financeiro e apresentação
- Financeiro simplificado.
- Despesa/receita vinculada.
- Venda/saída animal.
- Atualização de estoque e rebanho nos fluxos.
- Alertas.
- Revisão visual e bugs.
- Preparar roteiro e dados para demo.

**Nota:** este cronograma é agressivo. Se a base atual já existe, adaptar e reaproveitar. Se estiver começando do zero, reduzir escopo de interações periféricas e garantir que os fluxos principais funcionem de ponta a ponta.


---

## 28. Prioridade por funcionalidade

### P0 — Precisa estar funcionando na demo
- Dashboard.
- Lista/cadastro/ficha de animais.
- Lotes.
- Entrada de animal.
- Pesagem manual.
- Produtos de estoque.
- Entrada de ração.
- Consumo/saída de ração.
- Financeiro: receita e despesa.
- Venda/saída animal.
- Custo associado ao animal/lote.
- Dados demonstrativos consistentes.

### P1 — Mostrar funcional, simples
- Sanidade/manejo.
- Reprodução.
- Atividades e funcionários.
- Locais/pastos.
- Alertas.
- Relatórios básicos.
- Fotos/documentos.

### P2 — Mostrar roadmap ou protótipo
- Integração com balança.
- RFID.
- Offline.
- Ponto avançado.
- Mobile nativo.
- Dietas/nutrição avançada.
- Genética avançada.
- IA.
- Multi-fazenda/SaaS.

---

## 29. Regras de consistência — evitar números contraditórios

1. Todo animal ativo deve pertencer a uma espécie válida.
2. Um animal pode estar em um lote/local atual, ou sem lote explicitamente.
3. Venda/baixa muda status; não apagar ficha.
4. Pesagem precisa de peso positivo, data válida e animal válido.
5. GMD somente com dois registros de peso válidos e intervalo positivo.
6. Entrada de estoque aumenta saldo por movimentação.
7. Consumo diminui saldo por movimentação.
8. Consumo precisa de destino/custo atribuído, quando houver dados.
9. Compra de produto não deve duplicar despesa ao ser confirmada no financeiro.
10. Venda de animal não deve gerar receita duplicada.
11. Movimentação financeira tem referência de origem quando automatizada.
12. Estoque não deve ser alterado sem histórico.
13. Dados demo precisam ser plausíveis e consistentes entre dashboard, listas e relatórios.
14. Registros fictícios precisam ser identificados no ambiente demonstrativo.
15. Toda ação de demonstração deve ter feedback claro (sucesso, erro ou validação).

---

## 30. Definição de pronto para apresentação

O MVP está pronto para apresentar quando:
- [ ] A aplicação inicia e navega sem erros bloqueantes.
- [ ] Dashboard exibe dados demo consistentes.
- [ ] É possível abrir e buscar animais.
- [ ] É possível criar/editar animal.
- [ ] É possível visualizar ficha e timeline.
- [ ] É possível criar lote e vincular animal.
- [ ] É possível registrar entrada de animal.
- [ ] É possível registrar pesagem manual e ver evolução.
- [ ] É possível cadastrar produto/ração.
- [ ] É possível registrar compra/entrada e ver estoque aumentar.
- [ ] É possível registrar consumo/saída e ver estoque diminuir.
- [ ] Consumo de ração gera custo vinculado a lote/animal sem duplicar caixa.
- [ ] É possível registrar despesa e receita.
- [ ] É possível demonstrar venda/saída de animal.
- [ ] Financeiro mostra entradas, saídas e resultado simplificado.
- [ ] Manejo/sanidade tem pelo menos um fluxo de registro.
- [ ] Reprodução tem exemplos e estrutura de registro.
- [ ] Alertas aparecem com dados coerentes.
- [ ] Integração de balança está claramente como pendente de identificação/teste, não falsamente conectada.
- [ ] A demo utiliza dados fictícios.
- [ ] Existe roteiro de apresentação e usuário demo.
- [ ] Não há botões sem ação ou telas que quebrem a apresentação.

---

## 31. Roteiro de apresentação ao cliente

### Abertura
“Hoje a proposta é mostrar como a fazenda pode centralizar a operação. A ideia é que, desde a entrada do animal até a venda, tudo fique registrado e conectado: peso, manejo, alimentação, estoque e custos.”

### Dashboard
“Essa é a visão do proprietário. Aqui ele entende o que está acontecendo na operação, quantos animais tem, como estão os lotes, o estoque e a situação financeira.”

### Ficha do animal
“Cada animal tem uma história dentro do sistema. A gente consegue consultar quando entrou, quanto pesava, onde está, o que recebeu, os manejos realizados e os custos que conseguimos atribuir a ele.”

### Pesagem
“A pesagem pode começar manualmente. Antes de automatizar, precisamos identificar a balança utilizada e verificar se ela possui saída de comunicação e qual protocolo oferece. Depois podemos avaliar a captura automática.”

### Alimentação/estoque
“Quando entra ração, ela vai para o estoque. Quando é utilizada, registramos o consumo, o lote que recebeu e o responsável. O sistema baixa o saldo e registra o custo daquele consumo.”

### Financeiro
“Além de saber quanto tem no estoque e quantos animais existem, a fazenda consegue começar a acompanhar quanto está gastando e quanto está recebendo. A evolução pode chegar ao custo completo por animal e por ciclo.”

### Futuro
“Essa primeira versão é a base. Conforme a fazenda cresce, adicionamos reprodução mais completa, offline, RFID, integração com balança, gestão de equipe e indicadores avançados, sem precisar começar outro sistema.”

---

## 32. Observações de desenvolvimento

- Reaproveitar componentes de formulário, tabelas, modais, filtros e cards.
- Priorizar consistência visual e responsividade.
- Evitar construir páginas isoladas com dados incompatíveis.
- Criar seed/demo data centralizado.
- Manter as regras de negócio no backend sempre que houver backend.
- Validar dados e valores monetários.
- Separar registros de caixa (entrada/saída financeira) de custos de consumo (competência/atribuição) para evitar dupla contagem.
- Preparar IDs e relacionamentos para futuras integrações.
- Documentar o que é real, o que é simulado e o que é roadmap.
- Não adicionar complexidade de multi-tenant/SaaS antes de confirmar que o produto será comercializado para outras fazendas, mas evitar decisões que impeçam essa evolução.

---

## 33. Resumo do MVP acordado para construção

**MVP demonstrativo = uma pequena amostra funcional de toda a plataforma, com foco nos fluxos integrados.**

### Inclui
- Dashboard.
- Animais multi-espécie.
- Ficha e histórico.
- Lotes e locais.
- Entrada de animal.
- Pesagem manual e evolução.
- Alimentação/ração.
- Entrada e saída de estoque.
- Manejo/sanidade básico.
- Reprodução demonstrativa.
- Compra e venda.
- Financeiro simplificado.
- Custos associados a animal/lote.
- Funcionários/atividades simples.
- Alertas.
- Relatórios básicos.
- Tela/descrição de integração com balança pendente de validação.
- Dados fictícios e roteiro de demonstração.

### Não inclui como funcionalidade real nesta entrega rápida
- Conexão física com balança não identificada.
- RFID real.
- Offline robusto.
- Ponto legal/folha.
- Contabilidade completa.
- Integrações externas.
- IA em produção.
- SaaS comercial completo.

### Objetivo de quarta-feira

Ao final da demonstração, o cliente deve entender que:
1. O sistema acompanha a fazenda de ponta a ponta.
2. Os registros são ligados entre si.
3. O histórico individual dos animais é preservado.
4. Pesagem, alimentação, estoque e financeiro se conectam.
5. É possível começar com uma versão menor e crescer por etapas.
6. A integração com balança será estudada tecnicamente antes de prometer automação.

---

## 34. Próximos passos depois deste documento

1. Confirmar quais módulos serão realmente implementados para a demo.
2. Revisar a arquitetura e o código já existente, caso haja projeto iniciado.
3. Escolher/confirmar stack e padrão visual.
4. Definir modelo de dados mínimo.
5. Criar seed com dados demonstrativos.
6. Implementar os fluxos P0 ponta a ponta.
7. Construir os módulos P1 com funcionalidade simples.
8. Deixar P2 como roadmap/tela explicativa.
9. Testar a demo com o roteiro.
10. Apresentar o protótipo e recolher respostas do cliente.
11. Transformar respostas em escopo, orçamento e cronograma de produção.

**Este documento é uma especificação inicial. Requisitos, valores, protocolos de equipamentos e processos operacionais deverão ser confirmados com o cliente antes de se tornarem compromisso de entrega.**
