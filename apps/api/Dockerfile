# Build context precisa ser a RAIZ do monorepo, nunca apps/api isolado:
#   docker build -f apps/api/Dockerfile -t imw-api .
# (ou via docker-compose.yml, que já aponta build.context pra raiz) — pnpm
# workspace + packages/shared (dependência interna) só resolvem com o
# monorepo completo no contexto.
FROM node:22-bookworm-slim AS base
# python3/make/g++: bcrypt é um binding nativo (node-gyp) e precisa ser
# compilado AQUI DENTRO do container Linux — nunca copiar um node_modules
# instalado fora (ex. de um host Windows), o binding pré-compilado lá não é
# compatível com este SO/arquitetura (ver auditoria de portabilidade
# Windows/Linux do projeto).
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable
WORKDIR /app
# whatsapp-web.js usa puppeteer para automatizar uma sessão real do WhatsApp
# Web (ver specs/whatsapp-web-notificacao.md) — sem essas duas env vars, o
# `pnpm install` do estágio "deps" abaixo tentaria baixar um Chromium próprio
# via postinstall do puppeteer (download pesado, redundante com o pacote
# `chromium` do apt instalado só no estágio "runtime", ver mais abaixo).
# Setadas aqui em "base" (herdado por "deps" e "runtime") porque só são
# metadata (env var), custo zero de imagem — só a instalação pesada do
# Chromium em si fica isolada no estágio que realmente precisa rodá-lo.
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

FROM base AS deps
COPY . .
RUN pnpm install --frozen-lockfile --prod --filter @imw/api...

# Roda via tsx direto de src/, não do dist/ gerado por `tsc` (script
# "build" do package.json): esse build emite import relativo sem extensão
# (estilo `from '../database/data-source'`), e o Node moderno detecta o
# output como ESM por sintaxe — que exige extensão explícita em specifier
# relativo. "node dist/main.js" puro quebra com ERR_MODULE_NOT_FOUND. tsx é
# o mesmo runtime que já roda migration:run/seed em produção (ver
# package.json) — produção segue o caminho já testado em vez de reescrever
# a estratégia de build/bundling só por causa deste Dockerfile.
FROM base AS runtime
ENV NODE_ENV=production
# Chromium para o whatsapp-web.js (headless, via puppeteer apontando pro
# binário do sistema via PUPPETEER_EXECUTABLE_PATH definido em "base").
# Instalado só aqui no estágio final (nunca em "base"/"deps") — o estágio
# "deps" só instala node_modules e não roda Chromium, então não precisa
# dessa dependência pesada. Pacote `chromium` do Debian já traz as libs
# necessárias (libnss3, libatk1.0-0, libx11-xcb1, libgbm1, etc.) como
# dependências normais (não "recommends"), por isso --no-install-recommends
# continua seguro aqui; fonts-liberation evita glifos quebrados ao renderizar
# a UI do WhatsApp Web. Aumenta bastante o tamanho final da imagem — aceito
# pelo usuário (ver specs/whatsapp-web-notificacao.md).
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-liberation \
  && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api ./apps/api
COPY --from=deps /app/packages ./packages
# apps/api/tsconfig.json faz `extends: "../../tsconfig.base.json"` — sem
# copiar a raiz também, tsx cai nas opções default (sem
# experimentalDecorators/emitDecoratorMetadata) e os decorators do TypeORM
# nas entities quebram em runtime com erro obscuro (undefined.constructor).
COPY --from=deps /app/tsconfig.base.json ./tsconfig.base.json
WORKDIR /app/apps/api

EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

CMD ["node_modules/.bin/tsx", "src/main.ts"]
