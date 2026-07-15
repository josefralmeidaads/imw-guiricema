# Spec: Esqueci minha senha (recuperação por link de e-mail)

## Objetivo

`apps/api/src/modules/auth/CLAUDE.md` documenta explicitamente que não existe nenhum fluxo de troca
da própria senha no sistema — quem esquece a senha fica sem saída (só um `super_admin` trocando
manualmente via `updateUserPasswordSchema`, o que exige já ter acesso ao admin). Este spec cobre o
autoatendimento: usuário pede reset pelo e-mail cadastrado, recebe um link de verificação, define
uma senha nova.

## Decisão: token de uso único em tabela Postgres própria, não Redis

Mesma família de decisão já usada para `refresh_token` (não `webauthn_credential`/Redis): o token
precisa sobreviver a um e-mail que pode ser aberto minutos ou horas depois, então uma tabela
Postgres com `expires_at`/`used` é mais auditável que um TTL de cache. TTL de **30 minutos**
(mais curto que sessão, mais longo que um desafio de WebAuthn — tempo realista pra abrir o e-mail).

## Escopo

- Nova tabela `password_reset_token` (`id`, `user_id`, `token_hash`, `expires_at`, `used`,
  `created_at`) — mesmo racional de nunca guardar o token em texto puro que já existe pro
  `refresh_token` (`sha256` do valor bruto, só o hash persiste).
- `PasswordResetTokenRepository` (domain) + `PasswordResetTokenTypeOrmRepository` (infra), com
  `consumeIfActive` atômico (`UPDATE ... WHERE used = false AND expires_at > now()`), mesmo padrão
  de `revokeIfActive` do `RefreshTokenRepository` — evita corrida de duas requisições consumindo o
  mesmo token.
- `TokenService.generatePasswordResetToken()` — reaproveita a mesma lógica de entropia/hash já usada
  por `generateRefreshToken`/`hashRefreshTokenValue` (`randomBytes(40)` + `sha256`), não duplica a
  decisão de algoritmo em outro lugar.
- `ForgotPasswordUseCase` e `ResetPasswordUseCase` (novos, `modules/auth/application/use-cases/`).
- 2 rotas novas (`POST /auth/forgot-password`, `POST /auth/reset-password`), públicas, com
  **rate limit por rota** (novo padrão neste repo — só existia limite global até aqui).
- Reaproveita 100% da infra de e-mail já existente (`EmailSenderPort`/`NodemailerSmtpAdapter`/
  `UnconfiguredEmailSenderAdapter`, `ADMIN_URL`) — zero mudança nessas peças.
- 2 telas novas no admin (`/esqueci-senha`, `/redefinir-senha`) reaproveitando os componentes `Auth*`
  já existentes — nenhum componente visual novo.
- 1 link novo em `login-page.tsx` (único arquivo da trava visual tocado nesta feature).

## Fluxo

1. Usuário em `/login` clica "Esqueci minha senha" → `/esqueci-senha`.
2. Informa o e-mail → `POST /auth/forgot-password { email }`.
3. `ForgotPasswordUseCase`:
   - Busca o usuário pelo e-mail. Se não existe, **ou** existe mas é conta só-Google
     (`passwordHash === null`, nada pra resetar) → não gera token, não tenta enviar e-mail, loga
     internamente (observabilidade), mas **retorna normalmente** — sem lançar.
   - Se existe com senha local: invalida (`used = true`) qualquer token anterior não usado/não
     expirado do mesmo usuário, gera um novo token, persiste o hash com `expires_at = now() + 30min`.
   - Monta o e-mail (regra pura, sem chamada de rede) e envia **best-effort** — falha de SMTP nunca
     propaga, só é logada (mesmo padrão de `CreateCommentUseCase`).
4. Endpoint sempre responde `200`/`204` idêntico, exista ou não a conta — **sem enumeração de
   e-mail**. O front sempre mostra a mesma mensagem genérica de sucesso.
5. Usuário abre o e-mail, clica no link (`${ADMIN_URL}/redefinir-senha?token=...`) → chega em
   `/redefinir-senha` com o token na URL.
6. Define a senha nova → `POST /auth/reset-password { token, password }`.
7. `ResetPasswordUseCase`:
   - Hash do token recebido → busca por `token_hash`. Se não encontrado, já usado, ou expirado →
     **mesmo erro genérico** para os 3 casos (nunca diferencia "não existe" de "expirado" de
     "já usado", pra não vazar informação sobre tentativas anteriores).
   - Consome o token atomicamente (`consumeIfActive`) **antes** de trocar a senha — se outra
     requisição concorrente já consumiu, recebe o mesmo erro genérico.
   - Hash da nova senha (`PasswordHasher`, já existente) → grava em `user.password_hash`.
   - Revoga todos os `refresh_token` ativos do usuário (`revokeAllForUser`, já existente) — força
     logout em todos os dispositivos, boa prática padrão pra troca de senha.
8. Front redireciona pro `/login` com uma mensagem de sucesso (mesmo padrão visual já usado pro
   redirect pós-cadastro).

## Conteúdo do e-mail

```
Assunto: Redefinição de senha — IMW Guiricema

Olá, {nome}!

Recebemos um pedido para redefinir sua senha. Se foi você, clique no link abaixo (válido por 30
minutos):

{link}

Se você não pediu isso, pode ignorar este e-mail — sua senha continua a mesma.
```

## Variáveis de ambiente novas

Nenhuma. `SMTP_*` e `ADMIN_URL` já existem desde `specs/comment-moderation-notification.md`
(2026-07-14) — só **documentar** essa lacuna preexistente em `apps/api/.env.example`, que hoje não
lista essas 6 variáveis apesar de o `composition-root.ts` já as ler.

## Fora de escopo

- Recuperação de conta só-Google (sem senha local pra resetar) — resposta externa idêntica, mas
  nenhum e-mail é enviado (não há o que resetar).
- Notificação por WhatsApp do reset (canal já usado em `escalacoes`) — só e-mail, mesma decisão de
  "um canal só" já registrada em specs anteriores.
- Política de complexidade de senha além do `.min(8)` já usado em `registerUserSchema`/
  `updateUserPasswordSchema` — reaproveita a regra existente, não inventa uma nova.
- Notificação por e-mail avisando "sua senha foi alterada" após o reset — v1 é só o fluxo de reset
  em si.

## Critérios de aceite

- [ ] `POST /auth/forgot-password` responde a mesma coisa para e-mail existente e inexistente.
- [ ] E-mail existente com senha local recebe o link de reset; e-mail inexistente ou conta só-Google
      não recebe nada, mas a resposta HTTP é idêntica nos 3 casos.
- [ ] Token expira em 30 minutos; usar um token expirado retorna erro genérico.
- [ ] Usar um token já consumido retorna o mesmo erro genérico (não reaproveitável).
- [ ] Pedir um novo reset invalida qualquer token anterior não usado do mesmo usuário.
- [ ] Duas requisições concorrentes com o mesmo token: só uma tem sucesso, a outra recebe o erro
      genérico (sem corrida).
- [ ] Reset bem-sucedido troca a senha e revoga todos os refresh tokens do usuário (sessões antigas
      param de funcionar).
- [ ] `login-page.tsx` ganha só o link "Esqueci minha senha" — trava visual (`review-auth-visual-lock`)
      confirma diff de pixel vazio fora dessa região, e `apps/site` sem diff.
- [ ] Rate limit por rota impede abuso (`/auth/forgot-password` mais restritivo que `/auth/reset-password`).
- [ ] Nenhum teste existente de auth quebra — comportamento de login/registro/refresh 100% preservado.

## Validação (auditoria)

Preenchida após implementação, testes automatizados e teste manual do fluxo completo em dev (porta
alternativa) — e depois do deploy, teste real de e-mail chegando em produção (SMTP já configurado
desde a feature de notificação de comentário).
