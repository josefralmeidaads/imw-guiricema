# Spec: Notificação por e-mail de comentário pendente de moderação

## Objetivo

`specs/comment-moderation-admin.md` deixou explícito como fora de escopo: hoje um comentário nasce
`pending` e ninguém é avisado — o `content_admin` só descobre abrindo a aba de moderação. Este spec
cobre o aviso proativo, via e-mail.

## Decisão: e-mail via SMTP (Hostinger), não WhatsApp

Três opções apresentadas ao usuário: reaproveitar o Twilio já usado em `escalacoes`, e-mail, ou só
um contador visual no admin (sem envio externo). Escolhido **e-mail**, usando a conta de e-mail já
existente no plano de hospedagem Hostinger (não uma conta separada, não um provedor transacional
novo como Resend/SES) — SMTP puro via `nodemailer`. Diferente do WhatsApp de `escalacoes`
(mensagem individual por pessoa escalada, com PDF anexado), aqui o público é só `content_admin`/
`super_admin` (poucos destinatários, sem anexo, texto simples com link).

## Escopo

- Nova capacidade técnica genérica em `shared-kernel/services/email-sender.port.ts`
  (`EmailSenderPort.send({ to, subject, html })`) — mesmo racional do `WhatsAppSenderPort`: não é
  regra de negócio de nenhum módulo, outros módulos podem reaproveitar no futuro sem duplicar a
  integração SMTP.
- Implementação real `NodemailerSmtpAdapter` (`shared-kernel/infrastructure/`), configurada por
  `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` — mesmo padrão de variável de
  ambiente obrigatória do Twilio, nunca hardcoded.
- `UnconfiguredEmailSenderAdapter` — mesmo padrão do `UnconfiguredWhatsAppSenderAdapter`: sem as
  variáveis de SMTP no `.env`, a API sobe normalmente (não trava o boot); só a notificação em si
  falha, isolada, quando de fato disparada.
- Novo port próprio do módulo `engagement` (nunca importa `modules/auth/infrastructure` direto, ver
  `apps/api/CLAUDE.md` e o padrão já usado por `escalacoes/domain/services/user-directory.port.ts`):
  `ContentAdminDirectoryPort.listActiveContentAdminEmails(): Promise<string[]>` — consulta a mesma
  tabela `user` (`role IN ('content_admin', 'super_admin')`, `isActive: true`).
- Regra pura de composição do e-mail (`domain/rules/build-pending-comment-notification-email.ts`) —
  assunto + corpo HTML simples (nome do autor do comentário, trecho do texto, título do post, link
  direto pra aba de moderação no admin). Nenhuma chamada de rede aqui — só monta a string, mesmo
  padrão de `build-whatsapp-message.ts`.
- `CreateCommentUseCase` passa a, depois de persistir o comentário `pending`, buscar os e-mails
  ativos e disparar UM e-mail por destinatário. **Erro isolado**: falha de SMTP (ou zero
  `content_admin` ativo) nunca derruba a criação do comentário — o visitante sempre recebe sucesso
  ao comentar, a notificação é best-effort, logada quando falha.

## Fluxo

1. Visitante comenta um post (`POST /posts/:id/comments`, já existente).
2. `CreateCommentUseCase` cria o comentário (`status: pending`, comportamento 100% preservado).
3. Antes de retornar, busca `ContentAdminDirectoryPort.listActiveContentAdminEmails()`.
4. Lista vazia → não tenta enviar nada (não é erro, só não há quem notificar).
5. Lista não vazia → monta o e-mail (regra pura) e chama `EmailSenderPort.send(...)` uma vez por
   destinatário, em paralelo (`Promise.allSettled`, nunca `Promise.all` — uma falha isolada não pode
   cancelar o envio pros demais destinatários nem propagar erro pro use case).
6. Falha de envio (qualquer destinatário) é só logada (`request.log` via quem chama, ou console no
   use case) — nunca lançada, nunca aparece na resposta HTTP do comentário.

## Conteúdo do e-mail

```
Assunto: Novo comentário aguardando moderação — {título do post}

Olá! {authorName} comentou no post "{título do post}":

"{trecho do comentário, truncado em ~200 caracteres}"

Acesse o painel para aprovar ou rejeitar:
{link pro admin, aba Conteúdo → Moderação}
```

Link: `${ADMIN_URL}/conteudo` — `content-page.tsx` não usa tabs, as 3 seções (Posts, Carousel,
`CommentModerationSection`) ficam empilhadas na mesma rota, então não há um `?tab=` para apontar;
chegar em `/conteudo` já é suficiente. `ADMIN_URL` já existe como conceito de domínio de produção
(`https://admin.imwguiricema.com.br`), mas ainda não é uma env var no backend; adicionar
`ADMIN_URL` como env var do `apps/api` (default `http://localhost:5174` em dev, sem quebrar o fluxo
local).

## Variáveis de ambiente novas

| Variável | Obrigatória? | Uso |
|---|---|---|
| `SMTP_HOST` | Não (`UnconfiguredEmailSenderAdapter` se ausente) | Host SMTP da conta de e-mail Hostinger |
| `SMTP_PORT` | Não (default `587`) | Porta SMTP |
| `SMTP_USER` | Não | Usuário/endereço de e-mail de envio |
| `SMTP_PASSWORD` | Não | Senha da conta de e-mail |
| `SMTP_FROM` | Não (default = `SMTP_USER`) | Endereço exibido como remetente |
| `ADMIN_URL` | Não (default `http://localhost:5174`) | Base pro link de moderação no corpo do e-mail |

Diferente do Twilio (que já é `:?` obrigatório em produção pra funcionalidade crítica), e-mail aqui
é opcional por padrão — a feature é um "bônus" de proatividade, não bloqueia nada se ausente. Fica a
critério do usuário decidir, no provisionamento real do `.env` de produção, se quer configurar antes
do próximo deploy ou depois (ver `infra/RUNBOOK-provisioning.md`).

## Fora de escopo

- Notificação de aprovação/rejeição de volta pro visitante que comentou (visitante é anônimo, sem
  e-mail cadastrado — não dá pra notificar de volta).
- Digest/agrupamento (um e-mail só por dia resumindo N comentários pendentes) — v1 é um e-mail por
  comentário, aceitável pro volume esperado de uma igreja pequena.
- Template HTML rico (logo, cores da marca) — v1 é HTML simples, texto + link.
- Preferência de canal por usuário (alguns por e-mail, outros por WhatsApp) — só e-mail por
  enquanto, mesma decisão de "um canal só" já registrada em `specs/escalacoes-whatsapp-notificacao.md`.

## Critérios de aceite

- [ ] Comentar um post sem nenhum SMTP configurado continua funcionando normalmente (201, comentário
      `pending` criado) — a ausência de config nunca aparece pro visitante.
- [ ] Com SMTP configurado e `content_admin`/`super_admin` ativos cadastrados, cada um recebe um
      e-mail ao surgir um novo comentário `pending`.
- [ ] Usuário com role `content_admin`/`super_admin` mas `isActive: false` nunca recebe e-mail.
- [ ] Falha de envio pra um destinatário nunca impede o envio pros demais, nem faz o `POST
      /posts/:id/comments` retornar erro.
- [ ] E-mail contém nome do autor, trecho do comentário e link funcional pra aba de moderação.
- [ ] Nenhum teste anterior de `create-comment.use-case.spec.ts`/`engagement.routes.spec.ts` quebra —
      comportamento de criação do comentário é 100% preservado.

## Validação (auditoria)

Preenchida após a implementação e teste real de envio (o usuário precisa configurar `SMTP_*` reais
no `.env` de produção — as credenciais da conta de e-mail Hostinger não existem neste ambiente de
desenvolvimento, então o teste de envio real de e-mail fica pendente até lá).
