# Fazenda Horizonte — MVP de gestão de fazenda (demo)

Sistema web de gestão de pecuária mista (bovinos, ovinos e equinos), com **dados fictícios**. Entrada de animal, pesagem e GMD, ração e estoque, manejo, equipe e financeiro funcionam ligados entre si, sem contar o mesmo dinheiro duas vezes.

- O que o sistema faz, a stack, o banco e a API: [docs/sistema-completo.md](docs/sistema-completo.md)
- Roteiro da apresentação: [docs/roteiro-demo.md](docs/roteiro-demo.md)
- Auditoria do checklist da demo: [docs/auditoria-checklist-demo.md](docs/auditoria-checklist-demo.md)
- Regras do projeto (para quem desenvolve): [CLAUDE.md](CLAUDE.md)

## Requisitos

- **Node 24 ou mais novo**, por causa do banco SQLite embutido (`node:sqlite`). Não precisa instalar banco.
- Windows, macOS ou Linux. No Windows com PowerShell restrito, use `npm.cmd` no lugar de `npm`.

## Como rodar

```bash
cd app
npm install
npm run demo:reset   # cria o banco com os dados fictícios (datas relativas a hoje)
npm run dev          # sobe a API (:4000) e o site (:3000)
```

Abra **http://127.0.0.1:3000** e entre com uma das contas fictícias, que também aparecem na tela de login:

| Perfil | Login | Senha | O que vê |
|---|---|---|---|
| Administrador | `admin` | `fazenda-admin` | Tudo |
| Campo/Operador | `campo` | `fazenda-campo` | Rebanho, pesagem, manejo, consumo e ponto; sem valores em R$ e sem cadastros |

Para recomeçar a demo do zero, pare o `npm run dev` (Ctrl+C) e rode `npm run demo:reset` de novo.

## Verificação

```bash
cd app
npm test         # testes da API e do site
npm run check    # testes + typecheck + lint + build
```

## Estrutura

```
app/
  api/   Express 5 + SQLite (node:sqlite): rotas, regras de negócio, seed da demo, testes
  web/   Next.js 16 + React 19 (TypeScript): telas, componentes, libs puras, testes
docs/    especificação aprovada, planos de cada parte, revisão, auditoria e roteiro
```

## Limites desta versão

Integração com balança e RFID: *descoberta técnica pendente*. WhatsApp/e-mail, uso offline e PDF: *futuro*. Multi-fazenda, fiscal, contas bancárias, dietas e inventário de estoque estão fora desta fase. Roda só no próprio computador (127.0.0.1): ainda não está preparado para internet nem para muitos usuários.
