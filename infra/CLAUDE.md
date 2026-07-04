# infra — Deploy de produção (VPS Hostinger)

Escopo do subagent `infra-specialist`. Carrega automaticamente as skills `hostinger-vps-provisioning` e `production-deploy-pipeline`.

## Stack
VPS Hostinger (Ubuntu) + Docker Engine + Docker Compose plugin + Caddy (reverse proxy com TLS automático via Let's Encrypt) + GitHub Actions (CD) + GitHub Container Registry (`ghcr.io`) para as imagens já buildadas pela CI.

Um servidor só: push na `main` (depois do pipeline de CI em `.github/workflows/ci.yml` passar) dispara o deploy. `homolog` não tem deploy próprio — serve só para validar CI antes do merge (ver decisão em `specs/deploy-hostinger-cd.md`).

## Provisionamento do servidor
Passo a passo definitivo (criação do VPS na Hostinger, hardening, firewall, DNS, secrets) em `infra/RUNBOOK-provisioning.md` — siga-o do início antes de implementar qualquer coisa desta pasta. Servidor ainda não existe até esse runbook ser executado.

## O que vive aqui (quando implementado — ver spec antes)
- `infra/docker-compose.prod.yml` — stack de produção. Diferente do `docker-compose.yml` da raiz (que é só para desenvolvimento local): aqui os serviços `api`/`admin`/`site` usam `image:` apontando pra tag publicada em `ghcr.io`, nunca `build:` — a imagem já vem pronta da CI, o servidor nunca compila nada.
- `infra/Caddyfile` — roteamento por domínio (site, admin, api) + certificado TLS automático, renovado sozinho.
- `infra/deploy.sh` — script executado no servidor via SSH pela Action de CD: `docker compose pull` → `docker compose up -d` → aguarda `GET /health` responder 200 → só então remove a imagem anterior. Se o healthcheck falhar, mantém a versão anterior rodando e sai com erro (falha o job do GitHub Actions, nunca derruba produção silenciosamente).

## Regras (não-negociáveis)
- **Nunca builda imagem no servidor de produção.** A imagem é buildada e publicada pela CI (`ghcr.io/<org>/<app>:<sha>`); o servidor só faz `pull`.
- **Postgres/Redis nunca expostos em porta pública** em produção — só na rede interna do `docker compose`, diferente do `docker-compose.yml` de dev (que expõe `5432`/`6379` de propósito, para acesso local de debug).
- **TLS sempre automático via Caddy** (Let's Encrypt) — nunca certificado manual, nunca HTTP puro em produção.
- **Secrets de produção nunca são commitados.** Vivem em dois lugares: GitHub Actions Secrets (usados só durante o job de CD) e um `.env` no servidor com permissão `600`, gerado uma vez no provisionamento e nunca versionado.
- **Deploy só a partir da `main`**, só depois do pipeline de CI (lint/typecheck/test/build) já ter passado — nunca pular CI para acelerar um deploy.
- **Todo deploy é gated por healthcheck** em `/health` (já existe em `apps/api/src/shared-kernel/http/health.route.ts`, checa Postgres + Redis) antes de considerar sucesso.
- **Toda mudança em `infra/` ou em `.github/workflows/*deploy*` passa pelo `infra-specialist`**, nunca editada solta por outro subagent — o blast radius de um erro aqui é produção real da igreja.
