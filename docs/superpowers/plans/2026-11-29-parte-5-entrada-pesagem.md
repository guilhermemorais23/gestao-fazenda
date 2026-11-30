# Parte 5 — Entrada de animal + pesagem manual e GMD — Plano de implementação

> **Status:** aguardando autorização do usuário.
> **Portão desta parte:** `npm.cmd test` + typecheck + lint + build + leitura do diff + segurança leve. Não há navegador, prints nem QA visual; isso fica para a Parte 9.

**Goal:**
- **Entrada de animal** (compra, nascimento ou transferência de outra fazenda), de um animal ou de vários de uma vez. A compra lança **uma única despesa** no financeiro.
- **Pesagem manual**, de um animal ou do lote inteiro, com GMD.
- A pesagem nova aparece na ficha (aba Pesagens e gráfico), no detalhe do lote, na página **Pesagens** do menu e no Dashboard (peso médio e "Peso e evolução").

**Architecture:** segue o padrão das Partes 2 a 4: regras e validação na API (Express + `node:sqlite`), páginas do Next renderizadas no servidor e formulários no cliente enviando JSON. O esquema do banco sobe para a **versão 4**, e a API recria a demo sozinha. Nenhuma dependência nova.

**Spec:** 5 (cadastro), 7 (pesagem e GMD), 12.1 (entrada), 13.4 (compra de animal → despesa), 21 (auditoria), 22 (dados fictícios), 29 (consistência e sem dupla contagem).

---

## Decisões já tomadas (fronteiras)

| Decisão | Motivo |
|---|---|
| Nova tabela **`entradas`**: um registro por evento de entrada, com tipo, data, fornecedor/origem (texto), responsável, documento (só o número, em texto), observações, valor total e o lançamento ligado. Cada animal criado aponta para a sua entrada. | Uma compra de 10 garrotes vira **um** evento e **uma** despesa (spec 12.1 e 29.9). A ficha de cada animal mostra "Entrou na compra de 10 garrotes". |
| **Compra cria exatamente 1 despesa** (`origem = compra_animais`), ligada à entrada e, se houver, ao lote. O custo de aquisição de cada animal é a sua parte do total. O rateio é exato: a soma das partes é igual ao total, centavo por centavo. **Nascimento e transferência não criam lançamento.** | Spec 13.4 e regra 29.10, sem dupla contagem. A restrição do banco passa a aceitar compra sem lote. |
| **Fronteira com a Parte 3:** "Novo animal" continua sendo o cadastro direto, sem compra e sem despesa. A compra **só** entra pela "Nova entrada". | Decisão D1 da Parte 3, mantida. |
| A **pesagem** ganha os campos da spec 7.1: tipo (entrada, acompanhamento, pré-venda, saída ou outro), equipamento/local (texto), responsável, observação, origem do dado (`manual`) e data/hora do registro. As pesagens do seed que hoje são do tipo "rotina" passam a "acompanhamento". | Spec 7.1. Os valores e as datas das pesagens não mudam. |
| **Validação da pesagem:** animal ativo; data entre a entrada do animal e hoje; **uma pesagem por animal por dia**; peso maior que 0 e até o limite da espécie (bovino 1.500 kg, ovino 200 kg, equino 1.200 kg). | Regra 29.4. Recusa datas futuras e pesos absurdos. |
| **GMD** = (peso atual − peso anterior) ÷ dias entre as duas pesagens. Só é calculado quando o intervalo é maior que zero; sem isso, o GMD fica vazio e nunca vira zero. O lote mostra o **GMD médio** dos animais que têm duas pesagens válidas. | Spec 7.2 e regra 29.5. |
| **Pesagem por lote:** a tela lista os animais ativos do lote, com uma data em comum e um campo de peso por animal. Campo vazio quer dizer "não pesado". É tudo ou nada: se um peso for recusado, nada é gravado e a tela diz qual animal falhou. Vale o limite de 200 por pedido. | Mesmo padrão da transferência em grupo da Parte 4. |
| **Auditoria:** a entrada registra a criação de cada animal ("criado", usuário "demo"). A pesagem guarda o usuário e o horário em que foi registrada. | Mantém a regra das Partes 3 e 4 (spec 21). |
| **Telas:** "Nova entrada" fica em `/animais/entrada`, com acesso pela lista de Animais. O resumo de cada entrada fica em `/entradas/[id]`, mostrando os animais criados e a despesa. **Pesagens** deixa de estar "Em construção" no menu: a página mostra as pesagens recentes com filtros (espécie, lote, período) e os botões "Registrar pesagem" e "Pesar lote". A ficha do animal troca o aviso "Registrar pesagem: Parte 5" por um botão de verdade, e o detalhe do lote ganha "Pesar lote". Os textos "(Parte 5)" do cadastro direto viram link para "Nova entrada". | Nenhum botão sem ação. |
| **Seed:** a compra que já existe dos 10 garrotes (BOI-031 a BOI-040) vira um registro em `entradas`, ligado à despesa que já existe. Nenhum valor muda. | **Os números do Dashboard após o reset ficam iguais.** O teste `parte2-igual` continua valendo sem alteração. |
| Versão do front **0.5.0**; esquema do banco **4**. | É preciso rodar `npm.cmd run demo:reset` (a API também recria o banco sozinha). |

## Decisões em aberto (para o usuário)

- **D1. Como informar o preço da compra.** *Recomendo:* digitar o **valor total** da compra **ou** o **valor por cabeça**, e o sistema faz a outra conta e reparte por igual. Preço por kg ou por arroba fica para depois.
- **D2. Peso muito diferente da pesagem anterior.** Exemplo: GMD acima de 3 kg/dia ou abaixo de −2 kg/dia num bovino (há limites por espécie). *Recomendo:* **avisar e pedir confirmação** ("Confirmar mesmo assim"), sem bloquear, porque a balança pode errar e o peso real pode surpreender. A pesagem confirmada fica marcada.
- **D3. Corrigir uma pesagem lançada errada.** *Recomendo:* **anular com motivo**. A pesagem continua guardada e visível na ficha como "anulada", mas sai do gráfico, do GMD e do Dashboard. Nada é apagado (spec 21). A alternativa é não permitir correção nesta parte.
- **D4. Entrada em grupo.** *Recomendo sim*, até 200 animais por entrada. Os dados em comum (espécie, raça, data, destino, fornecedor, preço) são preenchidos uma vez, e cada animal tem a sua linha com sexo, categoria, brinco (opcional) e peso de entrada (opcional). Atende a spec 12.1 ("animal ou quantidade/lote").

---

## Arquivos

- **API (`app/api/`)**
  - Alterados:
    - `src/db/schema.sql`: v4, tabela `entradas` e colunas novas em `pesagens`.
    - `src/db/abrir.mjs`
    - `src/regras.mjs`: validação de entrada e de pesagem, limites por espécie e rateio.
    - `src/animais.mjs`: a ficha passa a mostrar a entrada e as pesagens novas, sem contar as anuladas.
    - `src/lotes.mjs`: GMD médio e a última pesagem do lote.
    - `src/dashboard.mjs`: ignora as pesagens anuladas.
    - `src/app.mjs`
    - `src/seed/gerar.mjs` e `src/seed/aplicar.mjs`
  - Novos: `src/entradas.mjs` e `src/pesagens.mjs`.
  - Testes: novos `tests/entradas.test.mjs` e `tests/pesagens.test.mjs`; ajustados `seed`, `animais` e `lotes`.
- **Rotas**

  | Método e rota | O que faz |
  |---|---|
  | `GET /api/entradas/opcoes` | opções do formulário de entrada |
  | `POST /api/entradas` | recebe `{ tipo, data, especie, raca?, loteId?, localId, fornecedor?, responsavel?, documento?, observacoes?, valorTotalCentavos? \| valorCabecaCentavos?, animais:[{ sexo, categoria, brinco?, nome?, pesoKg?, nascimento? }] }`; devolve 201 `{ id, codigos, lancamentoId }` |
  | `GET /api/entradas/:id` | resumo de uma entrada |
  | `GET /api/pesagens?especie=&lote=&periodo=` | lista as pesagens recentes |
  | `POST /api/pesagens` | recebe `{ data, tipo, equipamento?, responsavel?, observacao?, confirmarDiscrepancia?, itens:[{ codigo, pesoKg }] }`; um item = pesagem individual, vários itens = pesagem do lote |
  | `POST /api/pesagens/:id/anular` | anula com `{ motivo }` (se D3 = sim) |

  Todas as rotas seguem o padrão: aceitam só JSON (senão 415), limite de 16 KB, erros por campo, erros por animal no grupo e SQL com parâmetros.
- **Web (`app/web/`)**
  - Páginas: `app/animais/entrada/page.tsx`, `app/entradas/[id]/page.tsx`, `app/pesagens/page.tsx`, `app/pesagens/registrar/page.tsx` (individual, `?animal=`) e `app/lotes/[id]/pesar/page.tsx`.
  - Componentes: `components/entradas/FormEntrada.tsx` e `components/pesagens/` (FormPesagem e TabelaPesagemLote).
  - Libs: `lib/entradas.ts` (montagem do JSON e rateio para mostrar na tela) e `lib/pesagens.ts`.
  - Ajustes: a ficha (botão "Registrar pesagem" e a marca "anulada"), o detalhe do lote ("Pesar lote", GMD médio), `lib/menu.ts` (Pesagens pronta), `lib/tipos.ts` e `globals.css`.
  - Versão 0.5.0 em `web/package.json` e `app/package-lock.json`.

---

## Tarefa 1 — API (backend-dev)

- [ ] **Testes primeiro (TDD).**
  - **Compra:**
    - uma compra de N animais cria N animais, 1 entrada e **exatamente 1 despesa**, com o valor certo;
    - o rateio soma exatamente o total;
    - o custo de aquisição aparece na ficha.
  - **Nascimento e transferência:** criam animais e **0 lançamentos**.
  - **Validações da entrada:**
    - grupo tudo ou nada, com o erro apontando o animal;
    - lote da mesma espécie;
    - data não futura;
    - valor maior que 0 numa compra;
    - limite de 200 animais;
    - 415 quando não vier JSON.
  - **Pesagem:**
    - data entre a entrada e hoje, uma por animal por dia, limites por espécie, animal ativo;
    - D2: o aviso com confirmação;
    - D3: a anulação sai do GMD, do gráfico e do Dashboard e continua na ficha;
    - GMD só com intervalo maior que zero;
    - o lote tudo ou nada.
  - **Dashboard reflete:**
    - uma pesagem nova muda o peso médio e o ponto do mês em "Peso e evolução";
    - a compra soma em "Despesas do período" e nos animais ativos.
  - **Seed:** a entrada dos garrotes ligada à despesa que já existe e `parte2-igual` verde **sem alterar o teste**.
- [ ] Implementar o esquema v4, as rotas e o seed.
- [ ] Rodar `npm.cmd test`; tudo precisa ficar verde.
- [ ] Commit: `API: entrada de animal com compra única no financeiro e pesagem manual com GMD`.

## Tarefa 2 — Telas (frontend-dev)

- [ ] **Testes primeiro (TDD)** nas libs: montagem do JSON da entrada e da pesagem, conversão de valores ("1.234,56" → centavos, "412,5" → kg) e prévia do rateio.
- [ ] **Telas:**
  - Nova entrada: um formulário com as linhas de animais. Ao salvar, abre o resumo da entrada.
  - Página Pesagens.
  - Registrar pesagem (individual), com o aviso de discrepância e o botão "Confirmar mesmo assim".
  - Pesar lote, com o erro por animal.
  - Anular pesagem (se D3).
- [ ] Trocar todos os textos "Parte 5" por ações de verdade.
- [ ] Menu e versão 0.5.0.
- [ ] Rodar `npm.cmd test`, typecheck, lint e build; tudo precisa passar.
- [ ] Commit: `Front: entrada de animal, registro de pesagem e pesagem do lote`.

## Tarefa 3 — Segurança leve (seguranca)

- [ ] **Ler o diff e conferir:**
  - SQL só com parâmetros;
  - tudo ou nada em transação;
  - limites de tamanho e quantidade;
  - nenhum valor monetário em ponto flutuante (só centavos inteiros);
  - textos escapados na tela;
  - `encodeURIComponent` nos links;
  - nenhuma chamada externa.
- [ ] **Rodar:** `npm audit`.

## Tarefa 4 — Portão do Antonio

- [ ] Rodar nesta sessão: testes (anotar N/N), typecheck, lint e build.
- [ ] Ler o diff, conferir a versão 0.5.0 e os arquivos em LF.
- [ ] Conferir que os números do Dashboard ficam iguais após o reset.
- [ ] Relatório curto. Merge e push só se o usuário pedir.

## Como o usuário vai usar

```
cd C:\Users\guilh\OneDrive\Documentos\fazenda\app
npm.cmd run demo:reset
npm.cmd run dev
```
Depois é só abrir `http://localhost:3000/pesagens` e `http://localhost:3000/animais/entrada`. Antes do reset, pare com Ctrl+C o dev que estiver rodando, porque o banco sobe para a versão 4.
