# Build context precisa ser a RAIZ do monorepo:
#   docker build -f apps/admin/Dockerfile -t imw-admin \
#     --build-arg VITE_API_URL=https://api.exemplo.com \
#     --build-arg VITE_GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com .
# Vite embute VITE_* no bundle em BUILD time, não em runtime — pra apontar
# pra outro ambiente (staging/produção) é preciso rebuildar a imagem com os
# --build-arg corretos, não basta trocar variável de ambiente do container
# rodando.
FROM node:22-bookworm-slim AS base
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --filter @imw/admin...
ARG VITE_API_URL
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
RUN pnpm --filter @imw/admin run build

FROM nginx:1.27-alpine AS runtime
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html

EXPOSE 80
# 127.0.0.1, nunca "localhost": nginx só escuta em IPv4 (listen 80; sem
# stanza [::]), mas "localhost" resolve pra ::1 primeiro no container —
# wget tenta só o primeiro endereço e falha com "Connection refused",
# mesmo com o nginx saudável (visto em produção, ver infra/RUNBOOK).
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
