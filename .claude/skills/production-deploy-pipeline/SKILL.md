---
name: production-deploy-pipeline
description: Use ao implementar ou alterar o job de CD (build + push de imagem + deploy via SSH) em .github/workflows ou os arquivos em infra/ que ele consome. Ver specs/deploy-hostinger-cd.md.
---

# Padrão: CD de imagem já buildada, deploy via SSH, gated por healthcheck

## Ordem das etapas — nunca pular nem reordenar
1. **CI verde primeiro.** O job de CD só roda depois (ou como continuação) dos jobs de lint/typecheck/test/build já terem passado para os apps afetados. Nunca builda/publica imagem de um código que não passou no CI.
2. **Build + tag pelo SHA do commit**, nunca `latest` como única tag — `latest` sozinho não permite saber qual commit está rodando em produção nem fazer rollback preciso.
3. **Push pro `ghcr.io`** (GitHub Container Registry) — o servidor nunca builda nada, só consome imagem pronta.
4. **SSH no servidor** (ex: `appleboy/ssh-action`) executando um script de deploy (`infra/deploy.sh`), nunca uma sequência de comandos soltos inline no YAML — mais fácil de testar/revisar o script isoladamente.
5. **`docker compose pull` + `up -d`** — nunca `down` seguido de `up` (isso gera downtime desnecessário; `up -d` sozinho já recria só o que mudou).
6. **Healthcheck gate**: depois do `up -d`, o script faz poll em `GET /health` com timeout curto (ex: 30s, intervalo de 2-3s). Só reporta sucesso se `/health` responder `200`.
7. **Rollback automático**: se o healthcheck não passar dentro do timeout, o script reaplica a tag anterior (guardada localmente, ex: num arquivo `.last-good-tag` no diretório de deploy) e falha o job — nunca deixa o servidor num estado onde a versão nova quebrada continua "no ar" só porque o comando `docker compose up` em si não retornou erro.

## Regras não-negociáveis
- Nenhum secret de produção (`JWT_SECRET`, senha de banco, client secret do Google) passa pelo GitHub Actions — só SSH host/user/key. O resto vive no `.env` do servidor (ver skill `hostinger-vps-provisioning`).
- Nenhum step do workflow imprime o conteúdo do `.env` nem de variável sensível (cuidado especial com `docker compose config`, que expande variáveis de ambiente no output — nunca rodar esse comando num step sem redirecionar/mascarar).
- Deploy só a partir da branch `main`. Um workflow de CD acionado por PR ou por `homolog` é bug, não feature.
- Todo deploy é idempotente: rodar duas vezes seguidas sem mudança de código não deve duplicar container, vazar recurso ou aumentar o downtime.
- Se o time decidir múltiplos ambientes no futuro (ex: homolog com deploy próprio), isso é uma extensão explícita deste padrão — não generalizar preventivamente antes de precisar.

## Onde isso se conecta com o resto do projeto
- `/health` já existe e já checa Postgres + Redis (`apps/api/src/shared-kernel/http/health.route.ts`) — reaproveitar, nunca criar um segundo endpoint de healthcheck.
- O smoke-test de build Docker que já existe em `.github/workflows/ci.yml` (job `docker-build`, `push: false`) é o candidato natural a virar o primeiro estágio do job de CD — não duplicar a lógica de build em dois lugares.
