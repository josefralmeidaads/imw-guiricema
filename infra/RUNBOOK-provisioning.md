# Runbook: criar e configurar o VPS Hostinger do zero

Passo a passo definitivo para sair de "nenhum servidor" até "VPS pronto para receber o primeiro deploy" (implementa a skill `hostinger-vps-provisioning`). Depois de terminar este runbook, o próximo passo é o `infra-specialist` implementar `infra/docker-compose.prod.yml` + `infra/Caddyfile` + `infra/deploy.sh` + o workflow de CD, conforme `specs/deploy-hostinger-cd.md`.

A interface do hPanel muda com o tempo — os nomes de menu abaixo foram confirmados em julho/2026. Se algum nome estiver diferente na sua tela, o conceito (não o rótulo exato) é o que importa.

## 0. Antes de começar
Você precisa ter em mãos:
- Uma conta na Hostinger com um plano VPS contratado (ou pronto pra contratar).
- Um domínio (pode contratar depois — só é necessário antes da etapa de DNS/TLS, passo 6).
- Acesso a um terminal no seu computador (PowerShell no Windows serve).

## 1. Gerar um par de chaves SSH dedicado ao deploy
Não reuse sua chave pessoal para a CI — gere um par novo, só para o GitHub Actions autenticar no servidor.

```bash
ssh-keygen -t ed25519 -C "imw-guiricema-deploy" -f ~/.ssh/imw_deploy
```
Isso cria dois arquivos:
- `~/.ssh/imw_deploy` — **privada**. Vai virar o secret `SSH_PRIVATE_KEY` no GitHub (passo 9). Nunca compartilhe, nunca commite.
- `~/.ssh/imw_deploy.pub` — **pública**. Essa você cola no servidor (passo 3).

Gere também (ou use) seu próprio par pessoal para acesso manual/emergencial — não é obrigatório mas é recomendado ter os dois: um seu (uso manual) e um da CI (uso automatizado).

## 2. Criar o VPS na Hostinger
1. Entre no [hPanel](https://hpanel.hostinger.com) e contrate/acesse seu plano VPS.
2. Tamanho recomendado: no mínimo 2 vCPUs / 4 GB RAM. A stack sobe Postgres + Redis + API Node + 2 servidores estáticos (admin/site) + Caddy ao mesmo tempo — com 4GB é tranquilo para o volume de uma igreja, mas se o orçamento permitir, 8GB dá mais folga.
3. Na tela de criação, escolha o **template Ubuntu 24.04 com Docker** (procure "Docker" na busca de templates/OS) — ele já vem com Docker Engine e o plugin `docker compose` instalados, poupando a instalação manual.
   - Se essa etapa não aparecer na criação, você troca depois em: **VPS → seu servidor → OS & Panel → Operating System → Change OS** → busque "Docker" → selecione o template. **Atenção**: trocar o OS depois de já ter dado deploy de algo apaga os dados do servidor — só faça essa troca antes de colocar qualquer coisa em produção nele.
4. Se a tela de criação oferecer a opção de adicionar uma chave SSH pública nesse momento, cole o conteúdo de `~/.ssh/imw_deploy.pub`. Se não oferecer, sem problema — você adiciona no próximo passo.
5. Finalize a criação e anote o **IP público** do servidor (aparece no dashboard do VPS).

## 3. Adicionar a chave SSH (se não fez no passo 2)
1. **VPS → seu servidor → Settings → SSH Keys**.
2. **+ SSH key** → cole o conteúdo de `~/.ssh/imw_deploy.pub` → salve.
3. Repita para sua chave pessoal, se quiser acesso manual também.

## 4. Primeiro acesso e hardening
Conecte como root pela primeira vez (única vez que usamos root diretamente):

```bash
ssh -i ~/.ssh/imw_deploy root@<IP_DO_VPS>
```

Dentro do servidor, crie o usuário de deploy (nunca rodar a aplicação nem a CI como root):

```bash
adduser deploy               # defina uma senha só como formalidade do comando, o login vai ser só por chave
usermod -aG sudo deploy
usermod -aG docker deploy    # grupo docker já existe por causa do template

mkdir -p /home/deploy/.ssh
cp /root/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh
chmod 600 /home/deploy/.ssh/authorized_keys
```

**Antes de fechar a sessão root**, abra um **novo terminal** e confirme que consegue logar como `deploy`:

```bash
ssh -i ~/.ssh/imw_deploy deploy@<IP_DO_VPS>
docker run hello-world   # confirma que o grupo docker está funcionando sem sudo
```

Só depois de confirmar esse acesso, volte à sessão root e desabilite login por senha e por root:

```bash
sudo nano /etc/ssh/sshd_config
# altere/confirme estas duas linhas:
#   PermitRootLogin no
#   PasswordAuthentication no
sudo systemctl restart sshd
```

Teste de novo em um terminal novo que `ssh deploy@<IP_DO_VPS>` ainda funciona antes de considerar este passo concluído.

## 5. Firewall — duas camadas
### 5.1 Firewall gerenciado da Hostinger (painel)
Por padrão esse firewall **bloqueia todo tráfego** — você precisa liberar as portas explicitamente.
1. **VPS → seu servidor → Security → Firewall** (ou apenas **Firewall** no menu lateral, dependendo da conta).
2. Crie uma configuração de firewall (ou edite a padrão) com regras de **aceitar**:
   - TCP `22` (SSH)
   - TCP `80` (HTTP — necessário para o desafio do Let's Encrypt)
   - TCP `443` (HTTPS)
3. Atribua essa configuração ao seu VPS. Mudanças levam até ~2 minutos para valer.

### 5.2 UFW dentro do servidor (segunda camada, defesa em profundidade)
```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```
Confirme que **nenhuma** porta além dessas três aparece liberada — em especial `5432` (Postgres) e `6379` (Redis) nunca devem aparecer aqui.

## 6. Apontar o(s) domínio(s) (DNS)
No painel de DNS do seu domínio (pode ser o próprio hPanel, se o domínio for da Hostinger, ou outro registrador):

| Tipo | Nome | Valor |
|---|---|---|
| A | `@` (ou `seudominio.com.br`) | `<IP_DO_VPS>` |
| A | `admin` | `<IP_DO_VPS>` |
| A | `api` | `<IP_DO_VPS>` |

Aguarde a propagação (minutos a poucas horas) e confirme:
```bash
dig +short admin.seudominio.com.br
# deve devolver o IP do VPS
```
Isso precisa estar resolvendo **antes** de subir o Caddy — ele não emite certificado Let's Encrypt sem o DNS já apontando certo.

## 7. Diretório de deploy
Como usuário `deploy`:
```bash
sudo mkdir -p /opt/imw-guiricema
sudo chown deploy:deploy /opt/imw-guiricema
```

## 8. Gerar os secrets de produção
```bash
# JWT_SECRET
openssl rand -hex 32

# Senha do Postgres
openssl rand -base64 24
```
Google Client ID/Secret: reaproveite o já existente do Google Cloud Console (ver `specs/cadastro-usuario-google-oauth.md`) adicionando a URL de produção (`https://admin.seudominio.com.br`) nas origens autorizadas, ou crie um client OAuth separado para produção — decisão sua.

`CORS_ORIGIN`: lista de origens permitidas separadas por vírgula (sem espaço, sem barra final), lida por `apps/api/src/shared-kernel/http/build-app.ts`. Não é opcional — sem essa variável o `docker-compose.prod.yml` recusa subir a API (`:?` obrigatório), justamente para nunca cair no fallback `origin: true` do código, que com `credentials: true` aceita qualquer Origin. Valor de produção:
```
CORS_ORIGIN=https://imwguiricema.com.br,https://admin.imwguiricema.com.br
```

`SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASSWORD`/`SMTP_FROM` e `ADMIN_URL`: opcionais (ver `specs/comment-moderation-notification.md`) — habilitam o e-mail de aviso pro `content_admin`/`super_admin` quando um visitante comenta um post. Sem essas variáveis a API sobe normalmente e só essa notificação fica desligada (erro isolado, nunca derruba o boot nem o fluxo de comentário). Os valores de `SMTP_*` vêm das configurações SMTP de uma conta de e-mail já existente no seu plano de hospedagem Hostinger (hPanel → **E-mails** → a conta que você quer usar como remetente → **Configurar cliente de e-mail** ou **Detalhes de configuração**, normalmente algo como host `smtp.hostinger.com`, porta `587`, usuário = o próprio endereço de e-mail, senha = a senha dessa caixa) — não há placeholder a copiar aqui, você precisa consultar o painel real. `ADMIN_URL` é a URL de produção do admin (ex: `https://admin.imwguiricema.com.br`), usada para montar o link dentro do e-mail. **Deixou de ser dispensável em 2026-08-01**: o fluxo de "Esqueci minha senha" (specs/esqueci-minha-senha.md) monta o link de redefinição a partir dela, então sem `ADMIN_URL` no `.env` da VPS o e-mail chega com um link relativo (`/redefinir-senha?token=…`), sem host — inclicável, e o usuário fica sem conseguir redefinir a senha. Configure junto com os `SMTP_*`; sem SMTP o e-mail nem sai, e sem `ADMIN_URL` ele sai quebrado.

Escreva tudo em `/opt/imw-guiricema/.env` (ainda sem `docker-compose.prod.yml` para consumir — isso vem na próxima etapa, fora deste runbook):
```bash
nano /opt/imw-guiricema/.env
chmod 600 /opt/imw-guiricema/.env
```

## 9. Cadastrar os secrets no GitHub
No repositório: **Settings → Secrets and variables → Actions → New repository secret**:
- `SSH_HOST` — o IP do VPS
- `SSH_USER` — `deploy`
- `SSH_PRIVATE_KEY` — o conteúdo de `~/.ssh/imw_deploy` (a **privada** do par gerado no passo 1, nunca a pessoal)

## Checklist final deste runbook
- [ ] VPS criado, template com Docker confirmado (`docker --version`, `docker compose version`)
- [ ] Usuário `deploy` criado, no grupo `docker`, login funcionando só por chave
- [ ] Root e senha desabilitados no SSH
- [ ] Firewall da Hostinger + UFW liberando só 22/80/443
- [ ] DNS dos 3 domínios resolvendo pro IP do VPS
- [ ] `/opt/imw-guiricema` criado, `.env` com os secrets reais, `chmod 600`
- [ ] `SSH_HOST`/`SSH_USER`/`SSH_PRIVATE_KEY` cadastrados nos Secrets do GitHub

Com isso marcado, o servidor está pronto — o que falta (Caddy, `docker-compose.prod.yml`, workflow de CD) é implementação de código, não mais configuração manual do painel.

## Fontes consultadas (hPanel, julho/2026)
- [VPS OS and Templates](https://www.hostinger.com/support/vps/vps-os-and-templates/)
- [How to Use the Docker VPS Template at Hostinger](https://www.hostinger.com/support/8306612-how-to-use-the-docker-vps-template-at-hostinger/)
- [How to Generate SSH Keys and Add Them to Hostinger hPanel](https://www.hostinger.com/support/5634532-how-to-generate-ssh-keys-and-add-them-to-hostinger-hpanel/)
- [How to Use a Managed VPS Firewall at Hostinger](https://www.hostinger.com/support/8172641-how-to-use-a-managed-vps-firewall-at-hostinger/)
