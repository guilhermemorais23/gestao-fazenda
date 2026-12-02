# Parte 10: imagem do servidor (Railway). Um contêiner com a API interna e o Next exposto.
# Nenhum segredo aqui: senhas e hosts vêm das variáveis do painel do Railway.
FROM node:24-slim

WORKDIR /srv/app

# Dependências primeiro (camada reaproveitada quando só o código muda).
COPY app/package.json app/package-lock.json ./
COPY app/api/package.json api/
COPY app/web/package.json web/
RUN npm ci

COPY app/ ./
ENV NODE_ENV=production TZ=America/Sao_Paulo NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w web

# O banco fica em /srv/app/api/data: o volume do Railway é montado nessa pasta (D5).
CMD ["node", "scripts/start.mjs"]
