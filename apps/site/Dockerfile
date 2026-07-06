# Build context precisa ser a RAIZ do monorepo:
#   docker build -f apps/site/Dockerfile -t imw-site \
#     --build-arg VITE_API_URL=https://api.exemplo.com .
# Vite embute VITE_* no bundle em BUILD time, não em runtime — pra apontar
# pra outro ambiente é preciso rebuildar a imagem com o --build-arg correto.
FROM node:22-bookworm-slim AS base
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --filter @imw/site...
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm --filter @imw/site run build

FROM nginx:1.27-alpine AS runtime
COPY apps/site/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/site/dist /usr/share/nginx/html

EXPOSE 80
# 127.0.0.1, nunca "localhost": nginx só escuta em IPv4 (listen 80; sem
# stanza [::]), mas "localhost" resolve pra ::1 primeiro no container —
# wget tenta só o primeiro endereço e falha com "Connection refused",
# mesmo com o nginx saudável (visto em produção, ver infra/RUNBOOK).
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
