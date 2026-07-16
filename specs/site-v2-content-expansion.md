# Spec — Expansão de conteúdo do site v2 (Galeria/Carrossel, Ministérios, Agenda, Mini-widget, Gceu, Destaque, CTA visita)

## Status
Planejado — 2026-07-16. Roadmap de várias frentes, execução em fases
sequenciais numa única branch (`feature/site-v2-content-expansion`), um
commit por fase concluída. Cada fase tem seus próprios critérios de aceite;
uma fase só começa depois da anterior estar commitada e com lint/typecheck/
build verdes.

## Objetivo

O redesign visual do site (`specs/site-mockup-fidelity-redesign.md`) deixou
várias seções com copy/estrutura estática ou cadastro mal nomeado. Esta spec
organiza a virada de "vitrine estática" para "vitrine com conteúdo real
administrável", cobrindo: nomenclatura de Galeria vs Carrossel 3D,
Ministérios com rota própria, reorganização do cadastro de Agenda, um novo
mini-widget de agenda/mídia/mensagens, um módulo completo de "Cartas Gceu"
(upload + envio WhatsApp), destaque editorial em Notícias, e o CTA final
"Planejar visita" com log e aviso ao pastor.

## Decisões já tomadas com o usuário (2026-07-16)

1. **Carrossel "Experiência IMW"**: vai ganhar dado real nesta rodada (não
   fica estático) — decisão explícita do usuário mesmo sabendo do escopo
   maior.
2. **Automação de agenda por palavra-chave no WhatsApp**: entra nesta
   rodada (não fica só cadastro manual) — decisão explícita do usuário.
3. **Nome do card de fotos de evento**: **"Galeria do evento"** (não
   "Mídia"), para não colidir com o submenu Escalações → Mídia (escala de
   projeção/stories), que é um domínio totalmente diferente.
4. **Ordem das fases**: definida por mim (Claude), do menor/mais isolado
   para o maior/mais arriscado — ver seção Fases.

## Estado atual (levantamento antes de qualquer mudança)

- **Galeria vs Carrossel 3D**: existe só UMA entidade cadastrável hoje,
  `CarouselImage` (`apps/api/src/database/entities/carousel-image.entity.ts`,
  schema em `packages/shared/schemas/post.ts`, CRUD em
  `apps/admin/src/modules/content/components/carousel-section.tsx`). Ela
  alimenta só a faixa "Momentos da nossa comunidade"
  (`apps/site/src/features/home/carousel-images-strip.tsx`). O carrossel 3D
  "Experiência IMW" (`cinematic-carousel.tsx`) tem 4 slides **hardcoded**
  no componente (`SLIDES: Slide[]`), sem fonte de dados.
- **Cultos → "Quero participar"**: já funciona (`cultos.tsx`, abre
  `ContactModal` via `useContactModalStore`, com `trackClick('cultos-cta')`).
  **Nenhuma ação necessária aqui** — o usuário não tinha percebido que já
  abre o modal.
- **Ministérios**: os 6 cards em `ministerios.tsx` são conteúdo estático
  (`MINISTRIES: Ministry[]` local ao componente), sem `onClick`/rota. Não
  existe React Router no site hoje (`App.tsx` é SPA de página única com
  âncoras). Não existe entidade/schema de ministério.
- **Agenda**: só uma fonte real, `Post` com `type: 'event'`
  (`apps/api/src/database/entities/post.entity.ts`). CRUD hoje dividido no
  mesmo formulário de Notícias (`post-form-sheet.tsx`), com campos
  `eventDate`/`eventLocation` condicionais — é isso que o usuário chama de
  "embolado". Não existe campo de categoria/tipo de evento.
- **Mini-widget de agenda** (o card menor dentro da seção "Nossa essência"
  com sub-cards Agenda/Galeria do evento/Mensagens/Cartas Gceu): **não
  existe hoje em nenhuma forma** — nem no código, nem em spec anterior, nem
  no mockup histórico. É 100% novo.
- **WhatsApp não-oficial** (`apps/api/src/modules/whatsapp-web/`): maduro
  para *envio* (individual, grupo, número avulso, com PDF/planilha) via
  `WhatsAppWebJsAdapter`/`WhatsAppWebGroupSenderAdapter`. **Não existe**
  nenhum listener de mensagem recebida — só `message_ack` (log de entrega).
  Precisa ser criado do zero para a automação de agenda por palavra-chave.
- **Notícias destaque**: não existe campo `featured`. O card
  "Destaque" em `news-grid.tsx` é hoje só `[featured, ...rest] = data`, ou
  seja, a notícia mais recente por `createdAt DESC` — sem controle
  editorial real.
- **CTA "Planejar visita"**: já abre o `ContactModal` (mesmo modal de
  contato). Não loga em Redis, não avisa ninguém via WhatsApp. Já existe
  infraestrutura de Redis reaproveitável fora de BullMQ
  (`apps/api/src/modules/analytics/infrastructure/redis/redis-click-counter.adapter.ts`
  e vizinhos), padrão a seguir para o novo log.

## Fases

### Fase 1 — Notícias: campo de destaque editorial
- Migration: nova coluna `featured` (boolean, default `false`) em `post`.
- Schema (`packages/shared/schemas/post.ts`): campo `featured` opcional em
  `updatePostSchema` (não em `createPostSchema` — nasce sempre `false`,
  mesmo racional de `status: 'new'` em contact messages).
- Regra de negócio: no máximo uma notícia `featured: true` por vez — ao
  marcar uma, desmarcar a anterior automaticamente (regra de domínio no
  use-case de update, não "checkbox solto").
- Admin: toggle "Destacar" na lista/form de Notícias
  (`posts-section.tsx`/`post-form-sheet.tsx`), com indicação visual de qual
  já está destacada.
- Site: `news-grid.tsx` passa a escolher o destaque por `featured: true`
  (com fallback pro mais recente se nenhuma estiver marcada, pra não
  quebrar o layout).

### Fase 2 — Ministérios: entidade + rota pública
- Nova entidade `Ministry` (`apps/api/src/database/entities/ministry.entity.ts`):
  `id`, `slug` (único), `name`, `shortDescription`, `longDescription`,
  `coverImageUrl` (nullable), `icon` (nome do ícone Lucide, mantém padrão
  do site), `order`, `isActive`.
- Novo módulo `apps/api/src/modules/ministries/` (Clean Architecture
  completa: domain/application/infrastructure/presentation), rotas
  `GET /ministries` (pública), `GET /ministries/:slug` (pública),
  `POST|PATCH|DELETE /admin/ministries` (`content_admin`/`super_admin`).
- Schema novo `packages/shared/schemas/ministry.ts`.
- Admin: nova seção em `/conteudo` pra CRUD de ministérios (reaproveita
  padrão de upload de imagem já usado por Posts/CarouselImage).
- Site: adicionar `react-router-dom` (primeira rota do app — hoje é SPA de
  página única). Rota nova `/ministerios/:slug`, página própria que reusa
  `site-header`/`site-footer` e a paleta/tokens do site (nada de layout
  novo). Home continua em `/`. Os 6 cards de `ministerios.tsx` passam a
  vir de `GET /ministries` e cada card vira `<Link to={\`/ministerios/${slug}\`}>`.

### Fase 3 — Agenda: reorganizar cadastro admin + estender tipos
- Separar visualmente Agenda de Notícias dentro de `/conteudo` (duas
  seções/abas distintas na mesma página, ou sub-rota — decisão de UI na
  hora da implementação), mesmo `Post`/`type: 'event'` por baixo (sem
  duplicar entidade).
- Novo campo `eventCategory` (enum: `culto | encontro | conferencia |
  bazar | escola-biblica | outro`) — estende o cadastro sem criar entidade
  nova, resolve o "confuso" citado (formulário único genérico vira
  formulário de evento com campos específicos de agenda).
- `events-carousel.tsx` no site pode opcionalmente agrupar/filtrar por
  categoria (não obrigatório nesta fase, avaliar quando chegar).

### Fase 4 — Separar Galeria do Carrossel 3D (ambos com dado real)
- Manter `CarouselImage` como está, só renomear a seção admin de
  "Carousel da home" para "Galeria da home" (bate com o que ela realmente
  alimenta).
- Nova entidade `FeaturedSlide` (`apps/api/src/database/entities/
  featured-slide.entity.ts`): `id`, `eyebrow`, `title`, `description`,
  `imageUrl`, `tags` (string[]), `order`, `isActive` — cobre a estrutura
  rica que `cinematic-carousel.tsx` já usa (eyebrow/título/descrição/tags),
  hoje hardcoded em `SLIDES`.
- Novo schema `packages/shared/schemas/featured-slide.ts`, rotas
  `GET /featured-slides` (pública) + admin CRUD (mesmo módulo
  `posts-events` ou módulo próprio — decidir por tamanho na hora).
- Admin: nova seção "Carrossel Experiência IMW" em `/conteudo`.
- Site: `cinematic-carousel.tsx` busca `GET /featured-slides` em vez do
  array `SLIDES` local; mantém 100% do efeito de parallax/tilt 3D já
  existente, só troca a fonte do conteúdo.
- **Regra inegociável (reforçada pelo usuário em 2026-07-16):** o cadastro
  novo só entrega **dado** (eyebrow/título/descrição/tags/imagem) — a
  estilização do carrossel (parallax 3D, partículas, gradients, glow,
  anéis, blur, todas as classes/efeitos de `cinematic-carousel.tsx` e seu
  CSS) é fixa e nunca pode ser sobrescrita por conteúdo cadastrado no
  admin. Nada de permitir cor/gradiente/estilo customizado por slide vindo
  do formulário — só os campos de texto/imagem listados acima. Isso é
  hard-coded no componente, não parametrizável pelo cadastro.

### Fase 5 — Mini-widget "Agenda / Galeria do evento / Mensagens" na seção Nossa essência
Sub-fases, cada uma com seu próprio commit:

**5a — Devocionais aleatórios**
- Nova entidade `Devotional` (`id`, `verseReference`, `verseText`, `message`,
  `isActive`). Admin CRUD simples (lista + form).
- Rota pública `GET /devotionals/random` (escolhe um ativo aleatório no
  banco, `ORDER BY RANDOM() LIMIT 1`).
- Site: card "Mensagens" no mini-widget consome essa rota.

**5b — Módulo Gceu (cartas + envio WhatsApp)**
- Nova entidade `GceuLetter` (`id`, `title`, `fileUrl` (word/pdf
  original), `publishedAt`, `isActive`).
- Novo módulo `apps/api/src/modules/gceu/`, réplica do padrão de
  import/export de planilha já usado em Escalações/Financeiro (mesmo
  mecanismo de upload, sem reinventar).
- Envio WhatsApp: reaproveita `WhatsAppWebJsAdapter`/
  `WhatsAppWebGroupSenderAdapter` já existentes (mesmos 4 modos de
  `notifyScheduleWhatsAppSchema`: individual/número avulso/todos/grupo),
  com formato de anexo `word | pdf` (igual ao `attachmentFormat` de
  Escalações). Template de mensagem: por padrão "Graça e paz meu(minha)
  querido(a), que essa carta possa falar em seu coração..." — mas com
  opção de digitar um template customizado no momento do envio (textarea
  compatível com emoji, sem sanitização que quebre unicode).
- Admin: nova seção "Gceu" no menu (nível de acesso `content_admin`/
  `super_admin`, mesmo padrão de Escalações), com upload de carta +
  interface de envio idêntica à de Escalações → Mídia (grupo/número
  avulso/todos + escolha de template).
- Site: card "Cartas Gceu" no mini-widget → lista as cartas
  publicadas/ativas, cada uma com botão de download direto do `fileUrl`.

**5c — Card "Agenda hoje" + automação por palavra-chave no WhatsApp**
- Extensão de `Post`/`type: 'event'`: nada de campo novo — "agenda de
  hoje" é uma query (`eventDate = CURRENT_DATE`), reaproveita o que já
  existe.
- Cadastro manual: já coberto pela Fase 3 (formulário de Agenda no admin).
- Automação: novo listener em `WhatsAppWebClientService`
  (`client.on('message', ...)`) monitorando um grupo configurado (ID
  fixo via variável de ambiente, mesmo padrão de config de
  `whatsapp-web`), com parser de palavra-chave configurável (ex.:
  "AGENDA:" no início da mensagem) que extrai título/data/local em formato
  estruturado esperado na mensagem e cria o `Post` automaticamente com
  `status: 'draft'` — **nunca publica sozinho**, sempre cai como rascunho
  pra revisão humana no admin antes de ir pro ar (mesma cautela de
  "notificação nunca substitui aprovação humana" já usada em outros
  fluxos do projeto). Log de toda mensagem processada (aceita ou
  rejeitada por não bater o padrão) pra auditoria.
- Site: card "Agenda hoje" no mini-widget consome `GET /posts?type=event&date=today`.

**5d — Card "Galeria do evento"**
- Reaproveita `CarouselImage.linkedPostId` (campo que já existe e hoje não
  é usado por nenhuma tela) — fotos vinculadas a um evento específico.
- Site: card "Galeria do evento" no mini-widget mostra fotos do evento
  mais recente que tiver `linkedPostId` preenchido; rota própria (dentro
  do React Router já introduzido na Fase 2) tipo `/eventos/:id/fotos` se o
  volume justificar uma página dedicada, senão um Dialog/Sheet basta.

### Fase 6 — CTA "Planejar visita": log Redis + aviso ao Pr. Cláudio
- Reaproveitar o padrão de `RedisClickCounterAdapter`
  (`apps/api/src/modules/analytics/infrastructure/redis/`), mas para
  identidade (não é agregação): novo adapter registra `{ visitorId, name,
  email, at }` no Redis com TTL (ex. 90 dias), chave por dia (auditoria de
  quem pediu visita).
- Trigger: dentro de `CreateContactMessageUseCase` (o modal "Planeje sua
  visita" É o `POST /contact`) — depois de gravar a mensagem, além da
  notificação por e-mail já existente, loga no Redis e dispara WhatsApp
  pro Pr. Cláudio Flores via `WhatsAppSenderPort` (canal individual, não
  grupo).
- Número: `+5532999312681` — já bate com `brazilianPhoneE164Schema`
  (`packages/shared/schemas/user.ts`, regex `/^\+55\d{2}9\d{8}$/`),
  validar no composition-root/config, não hardcoded solto no meio do
  use-case.
- Mensagem: saudação por horário do servidor (bom dia/tarde/noite,
  mesmos cortes de horário usados em outros lugares do projeto se
  existir precedente, senão 5h–12h/12h–18h/18h–5h), nome do visitante se
  presente no formulário, texto fixo: "Pr. Cláudio, estou planejando
  fazer uma visita em sua igreja, por gentileza aguardo seu retorno sobre
  essa mensagem!". Best-effort (`Promise.allSettled`, nunca bloqueia a
  resposta ao visitante), mesmo racional do e-mail de notificação.

## Execução

- Branch única `feature/site-v2-content-expansion`, criada a partir de
  `main`.
- Um commit Conventional Commits por fase (ou sub-fase) concluída, push
  imediato — sem esperar todas as fases pra empurrar.
- Cada fase roda lint + typecheck + build dos apps tocados antes do
  commit.
- Merge pra `homolog` → `main` → CI/CD só depois de TODAS as fases
  concluídas e verificadas (ou em pontos de corte que o usuário aprovar
  explicitamente no meio do caminho).
- Progresso e decisões de cada fase são registrados em memory (ver
  `project_site_v2_content_expansion.md`), atualizados fase a fase.

## Critérios de aceite gerais

1. Nenhuma fase quebra lint/typecheck/build dos apps tocados.
2. Nenhum tipo/schema duplicado — tudo novo nasce em `packages/shared/schemas`.
3. Toda automação (WhatsApp keyword, envio Gceu, aviso ao pastor) é
   best-effort e nunca bloqueia o fluxo principal do visitante/admin.
4. Zero regressão nas telas de auth (`specs/auth-visual-lock.md` continua
   valendo — nada nesta spec toca login/cadastro).
5. Todo novo módulo de API segue Clean Architecture (4 camadas), sem
   exceção — mesma régua de `apps/api/CLAUDE.md`.
