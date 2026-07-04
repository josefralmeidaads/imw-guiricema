---
name: hostinger-vps-provisioning
description: Use ao provisionar do zero (ou auditar) o VPS Hostinger que hospeda produção — checklist de segurança e instalação antes de qualquer deploy rodar nele. Ver specs/deploy-hostinger-cd.md.
---

# Checklist: provisionar o VPS Hostinger de produção

Este servidor não parte de nenhum estado pré-existente — assuma sempre a checklist inteira na primeira vez, e use-a também para auditar um servidor já provisionado.

## 1. Acesso e usuários
- [ ] Criar usuário não-root dedicado para deploy (nunca usar `root` direto nem para a CI).
- [ ] Copiar a chave pública do par que a CI vai usar (`SSH_PRIVATE_KEY` no GitHub Actions Secrets) para `~/.ssh/authorized_keys` desse usuário.
- [ ] Desabilitar login por senha no SSH (`PasswordAuthentication no` em `/etc/ssh/sshd_config`) e desabilitar login direto de `root` (`PermitRootLogin no`).
- [ ] Confirmar que o usuário de deploy está no grupo `docker` (para rodar `docker compose` sem `sudo` na Action).

## 2. Firewall
- [ ] `ufw` (ou equivalente) liberando só `22` (SSH), `80` e `443` (HTTP/HTTPS via Caddy). Todo o resto bloqueado por padrão — em especial `5432` (Postgres) e `6379` (Redis) nunca expostos publicamente.
- [ ] Confirmar que o firewall está ativo (`ufw status`) antes de prosseguir, não só configurado.

## 3. Docker
- [ ] Docker Engine + plugin `docker compose` (não o binário standalone `docker-compose` v1, descontinuado) instalados via repositório oficial do Docker, não via `apt` genérico do Ubuntu (versão costuma ficar desatualizada).
- [ ] `docker run hello-world` como usuário de deploy (sem `sudo`) confirma que o grupo `docker` está correto.

## 4. Diretório de deploy
- [ ] Criar `/opt/imw-guiricema` (ou caminho equivalente combinado com o time) pertencente ao usuário de deploy.
- [ ] Copiar `infra/docker-compose.prod.yml` e `infra/Caddyfile` para lá (via primeiro deploy manual ou `scp` inicial — depois disso o pipeline de CD só faz `pull` de imagem, nunca reenvia esses arquivos de novo a cada deploy a menos que mudem).
- [ ] Criar `.env` nesse diretório com todos os secrets de produção (ver tabela em `specs/deploy-hostinger-cd.md`) e `chmod 600 .env`.

## 5. Caddy / TLS
- [ ] Domínios (site, admin, api) já apontando via DNS (registro A) para o IP do VPS **antes** de subir o Caddy — ele não emite certificado Let's Encrypt sem o DNS resolver primeiro.
- [ ] Subir o Caddy e confirmar certificado válido nos 3 domínios (`curl -v https://<dominio>` sem erro de TLS) antes de considerar o servidor pronto para receber deploy de aplicação.

## 6. Antes de considerar o servidor "pronto"
- [ ] Rodar `GET /health` pela URL pública da API e confirmar `200` com Postgres/Redis `ok`.
- [ ] Confirmar que `docker compose logs` não expõe secret nenhum em texto plano além do necessário (variável de ambiente aparece no `docker inspect`, isso é esperado — o que não pode é senha aparecendo em log de aplicação).

## Lembrete
Esta checklist é sobre o servidor, não sobre o pipeline de CD em si (isso é a skill `production-deploy-pipeline`). Não misture os dois — provisionar mal o servidor uma vez custa muito mais para corrigir depois do que gastar um pouco mais de cuidado agora.
