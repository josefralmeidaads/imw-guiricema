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
