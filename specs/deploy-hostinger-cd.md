# Spec: Deploy de produção no VPS Hostinger (CD)

## Contexto
O CI (`.github/workflows/ci.yml`) já cobre lint/typecheck/test/build/docker-build-smoke-test dos 3 apps, mas termina aí — nenhuma imagem é publicada, nenhum servidor é tocado. Este spec define o passo que falta: publicar a imagem e colocá-la rodando de verdade num VPS da Hostinger.

Ponto de partida real: o VPS ainda não tem nada configurado (sem Docker, sem domínio apontado, sem reverse proxy, sem secrets). Este spec cobre tanto o provisionamento inicial (uma vez) quanto o pipeline de CD recorrente (a cada push na `main`).

## Decisão: um servidor só, deploy só a partir da `main`
- Push/merge na `main` (com CI verde) → build da imagem → push pro `ghcr.io` → SSH no VPS → `docker compose pull && up -d` → healthcheck → sucesso ou rollback automático.
- `homolog` continua sem deploy próprio — só roda o CI existente para validar antes do merge pra `main`. Se no futuro fizer sentido um ambiente de homologação separado, é um spec novo (não expandir este sem revisar a decisão).

## Escopo desta primeira versão
Dentro:
- Provisionamento do VPS (Docker, firewall, usuário de deploy, Caddy).
- `infra/docker-compose.prod.yml` + `infra/Caddyfile` + `infra/deploy.sh`.
- Job de CD em `.github/workflows/` (build + push pro GHCR + SSH deploy + healthcheck + rollback).
- Gestão de secrets de produção (GitHub Actions Secrets + `.env` no servidor).

Fora (não implementar sem novo pedido explícito):
- Ambiente de homologação com deploy próprio.
- Zero-downtime real com múltiplas réplicas / rolling update — a v1 aceita alguns segundos de indisponibilidade da API durante o `up -d` (o front dos outros dois serviços continua servindo estático normalmente).
- Backup automatizado do volume do Postgres para storage externo (fica como próximo spec).
- Observability externa (ex: Sentry, Grafana) — fora do que já existe (`/health`, logs do container).

## Topologia de produção
```
Internet → Caddy (80/443, TLS automático) →
  ├── site.<dominio>   → container "site" (nginx estático)
  ├── admin.<dominio>  → container "admin" (nginx estático)
  └── api.<dominio>    → container "api" (Fastify)
                              ↓ rede interna docker (sem porta pública)
                         postgres + redis
```
Domínios exatos e se Postgres/Redis rodam em container no mesmo VPS ou como serviço gerenciado à parte: **a decidir com o usuário antes de implementar** — este spec assume "tudo no mesmo VPS em container" como default até alguém decidir diferente.

## Provisionamento do servidor (uma vez — ver skill `hostinger-vps-provisioning`)
1. Usuário não-root com sudo, SSH só por chave (senha desabilitada).
2. `ufw` liberando só 22/80/443.
3. Docker Engine + Compose plugin instalados.
4. Diretório de deploy (`/opt/imw-guiricema` ou similar) com `docker-compose.prod.yml`, `Caddyfile` e `.env` (`chmod 600`).
5. Caddy validando TLS pelos domínios reais antes do primeiro deploy de aplicação.

## Pipeline de CD (recorrente — ver skill `production-deploy-pipeline`)
1. Trigger: push na `main`, só depois dos jobs de CI (`site`/`admin`/`api`) terem passado.
2. Build + tag da imagem com o SHA do commit, push pro `ghcr.io`.
3. SSH no servidor (`appleboy/ssh-action` ou equivalente) executando `infra/deploy.sh`.
4. `deploy.sh`: `docker compose -f docker-compose.prod.yml pull` → `up -d` → poll em `/health` (timeout curto, ex: 30s) → se OK, mantém; se falhar, `docker compose` volta pra tag anterior registrada localmente e o job do GitHub Actions falha (nunca fica em estado quebrado silencioso).
5. Notificação de sucesso/falha — canal a definir (pode ser só o próprio status do Actions por enquanto).

## Gestão de secrets
| Secret | Onde vive | Uso |
|---|---|---|
| Chave SSH privada do usuário de deploy | GitHub Actions Secret (`SSH_PRIVATE_KEY`) | Autenticar a Action no VPS |
| Host/usuário do VPS | GitHub Actions Secret (`SSH_HOST`, `SSH_USER`) | Idem |
| `JWT_SECRET`, senha do Postgres, `GOOGLE_CLIENT_ID`/`SECRET`, etc. | `.env` no servidor (`chmod 600`), **não** passa pelo GitHub Actions | Lido direto pelo `docker-compose.prod.yml` no `up -d`, nunca trafega pela Action |

Nunca logar o conteúdo do `.env` em nenhum step do workflow. Rotação de secret é manual por enquanto (editar `.env` no servidor + `docker compose up -d` de novo).

## Critérios de aceite
- [ ] VPS provisionado: Docker funcionando, firewall só com 22/80/443, SSH só por chave, usuário de deploy sem privilégio root direto.
- [ ] Domínios com TLS válido servindo os 3 apps via Caddy.
- [ ] Push na `main` com CI verde builda e publica a imagem no `ghcr.io` automaticamente, sem passo manual.
- [ ] Deploy no VPS acontece sem builda nada localmente no servidor (só `pull`).
- [ ] Deploy com `/health` falhando não derruba a versão anterior em produção — o job do Actions falha e a versão anterior continua no ar.
- [ ] Nenhum secret de produção aparece em log do GitHub Actions nem está commitado no repositório.
- [ ] Rodar o deploy uma segunda vez seguida (sem mudança de código) é idempotente — não duplica container nem causa downtime maior que o necessário para o restart.
