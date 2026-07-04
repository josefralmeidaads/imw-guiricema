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
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -qO- http://localhost/ >/dev/null || exit 1
