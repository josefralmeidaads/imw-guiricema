#!/usr/bin/env bash
# Executado no VPS (via SSH, pelo job de CD em .github/workflows/cd.yml).
# Nunca builda imagem — só pull + up -d da tag já publicada no ghcr.io.
#
# Uso: ./deploy.sh <tag>
#   <tag> = SHA do commit cuja imagem deve subir (a mesma tag usada no
#   build/push do workflow de CD).
#
# Contrato:
#   - Sucesso (exit 0): a nova tag está no ar e respondeu 200 em /health
#     dentro do timeout.
#   - Falha (exit 1): a nova tag NÃO ficou no ar. Se existir uma tag
#     anterior conhecida (.last-good-tag), o script já reaplicou ela antes
#     de sair — produção não fica na versão quebrada. Se não existir tag
#     anterior (primeiro deploy), a versão nova quebrada permanece no ar e
#     exige intervenção manual (não há para onde fazer rollback).
set -euo pipefail

cd "$(dirname "$0")"

COMPOSE_FILE="docker-compose.prod.yml"
LAST_GOOD_FILE=".last-good-tag"
HEALTH_URL="http://127.0.0.1:3000/health"
HEALTH_TIMEOUT_SECONDS=30
HEALTH_POLL_INTERVAL_SECONDS=3

NEW_TAG="${1:?uso: deploy.sh <tag>}"

if [ ! -f ".env" ]; then
  echo "ERRO: .env não encontrado em $(pwd) — abortando (nunca gerar secret novo aqui, ver infra/RUNBOOK-provisioning.md)." >&2
  exit 1
fi

previous_tag=""
if [ -f "$LAST_GOOD_FILE" ]; then
  previous_tag="$(cat "$LAST_GOOD_FILE")"
fi

# poll_health <label>: retorna 0 se /health respondeu 200 dentro do timeout,
# 1 caso contrário. Nunca imprime o corpo da resposta (evita vazar detalhe
# interno em log do Actions à toa) nem o conteúdo do .env.
poll_health() {
  local label="$1"
  local elapsed=0
  while [ "$elapsed" -lt "$HEALTH_TIMEOUT_SECONDS" ]; do
    if curl -fsS -o /dev/null "$HEALTH_URL"; then
      echo "[$label] /health respondeu 200 após ${elapsed}s."
      return 0
    fi
    sleep "$HEALTH_POLL_INTERVAL_SECONDS"
    elapsed=$((elapsed + HEALTH_POLL_INTERVAL_SECONDS))
  done
  echo "[$label] /health não respondeu 200 dentro de ${HEALTH_TIMEOUT_SECONDS}s."
  return 1
}

deploy_tag() {
  local tag="$1"
  echo "Subindo tag=${tag} (docker compose pull + up -d)..."
  IMAGE_TAG="$tag" docker compose -f "$COMPOSE_FILE" --env-file .env pull
  # Roda as migrations pendentes ANTES do "up -d" trocar o container da api:
  # o schema precisa estar pronto antes de qualquer request novo chegar na
  # versão nova da API. Usa a mesma imagem/tag que está sendo deployada
  # (nunca a imagem antiga), contra o Postgres já saudável (o serviço
  # "postgres" tem depends_on: condition: service_healthy no
  # docker-compose.prod.yml, e "docker compose run" respeita esse contrato).
  # Com "set -euo pipefail" no topo, se a migration falhar o script para
  # aqui — o "up -d" abaixo nunca roda e a versão anterior continua no ar.
  # Idempotente também no caminho de rollback (deploy_tag "$previous_tag"):
  # o TypeORM rastreia migrations já aplicadas numa tabela de controle
  # própria e não reaplica nada, então rodar de novo aqui é inofensivo.
  echo "Rodando migrations (tag=${tag})..."
  IMAGE_TAG="$tag" docker compose -f "$COMPOSE_FILE" --env-file .env run --rm api \
    node --import tsx node_modules/typeorm/cli.js migration:run -d src/database/data-source.ts
  IMAGE_TAG="$tag" docker compose -f "$COMPOSE_FILE" --env-file .env up -d
  # Caddyfile pode ter mudado nesta mesma sync (ver step de scp no workflow
  # de CD); reload é idempotente e não derruba conexões em andamento.
  # Best-effort: nunca falha o deploy por causa disso.
  IMAGE_TAG="$tag" docker compose -f "$COMPOSE_FILE" --env-file .env exec -T caddy \
    caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile \
    || echo "aviso: reload do Caddy falhou ou container acabou de subir agora mesmo (ignorando)."
}

echo "=== Deploy iniciado: nova tag=${NEW_TAG} | tag anterior conhecida=${previous_tag:-<nenhuma>} ==="

deploy_tag "$NEW_TAG"

if poll_health "novo deploy ($NEW_TAG)"; then
  echo "$NEW_TAG" > "$LAST_GOOD_FILE"
  # Limpa imagens antigas sem uso há mais de 72h — não mexe nas em uso.
  docker image prune -f --filter "until=72h" >/dev/null 2>&1 || true
  echo "=== Deploy de ${NEW_TAG} concluído com sucesso. ==="
  exit 0
fi

echo "=== Healthcheck falhou para ${NEW_TAG}. Iniciando rollback. ==="

if [ -z "$previous_tag" ]; then
  echo "ERRO CRÍTICO: não existe .last-good-tag (provavelmente o primeiro deploy) — não há para onde fazer rollback." >&2
  echo "A versão ${NEW_TAG} (quebrada) permanece no ar. Intervenção manual necessária agora." >&2
  exit 1
fi

deploy_tag "$previous_tag"

if poll_health "rollback ($previous_tag)"; then
  echo "Rollback para ${previous_tag} concluído e saudável. Produção estável na versão anterior." >&2
else
  echo "ALERTA: rollback para ${previous_tag} também não respondeu em /health. Intervenção manual urgente." >&2
fi

# Mesmo com rollback bem-sucedido, o job do GitHub Actions deve falhar —
# a tag nova nunca ficou no ar de verdade.
exit 1
