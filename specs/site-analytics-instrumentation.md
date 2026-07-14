# Spec: Instrumentação real de analytics em `apps/site`

## Objetivo

O backend de analytics existe desde `specs/analytics-backend.md`, e foi estendido em
`specs/analytics-engagement-tracking.md`, mas `apps/site` **nunca chamou nenhum dos dois
endpoints** — zero dado real até hoje. Este spec cobre só a instrumentação do lado do site: quando
e como cada chamada é disparada. Depende de `specs/visitor-identity.md` (header `X-Visitor-Id` via
interceptor).

## Pageview

- `src/hooks/use-page-view-tracking.ts`: dispara `POST /analytics/track` uma vez no mount de
  `App.tsx`, com `path: '/'` fixo — o site é uma landing page única sem roteamento, não existe
  path variável para rastrear ainda. Tracking por seção (scroll/IntersectionObserver) fica
  explicitamente fora de escopo desta rodada.

## Tempo em página

- `src/hooks/use-time-on-page-beacon.ts`: escuta `visibilitychange` (visibilidade `hidden`) e
  `beforeunload`, calcula os segundos decorridos desde o mount, e dispara via
  `navigator.sendBeacon('/analytics/track', payload)`.
- **Gotcha que muda o contrato**: `sendBeacon` não aceita headers customizados — é a única chamada
  do site que não passa pelo interceptor Axios do Bloco A. `trackVisitSchema` (`packages/shared`)
  ganha um campo opcional `visitorId` no **corpo**, usado só quando o header não está disponível.
  O backend prioriza o header (`request.visitorId`) e cai para o campo do corpo só se o header
  vier ausente. Isso é uma exceção pontual e documentada — não é para virar o padrão das outras
  chamadas, que continuam usando só o header.

## Cliques

- `src/lib/analytics.ts`: `trackClick(label: string)` — fire-and-forget (sem `await` no handler de
  clique, `catch` silencioso; tracking nunca pode quebrar a UX do visitante).
- Chamado a partir do mesmo `onClick` que abre o modal de post
  (`specs/post-engagement-site-ui.md`) em `news-grid.tsx`/`events-carousel.tsx`, e dos CTAs
  principais do `hero`/`marquee`. Label é um identificador estável por elemento (ex.
  `'news-card'`, `'event-card'`, `'hero-cta'`), não o título dinâmico do post.

## Fora de escopo (este spec)

- Tracking por seção/scroll.
- Qualquer mudança no backend (já coberta em `specs/analytics-engagement-tracking.md`).

## Critérios de aceite

- [ ] Abrir o site dispara exatamente um `POST /analytics/track` (pageview) no mount.
- [ ] Trocar de aba ou fechar o site dispara um beacon com `timeSeconds` aproximadamente igual ao
      tempo real de permanência.
- [ ] Clicar num card de notícia/evento ou num CTA do hero dispara `trackClick` com o label certo,
      sem atrasar a abertura do modal/ação principal.
- [ ] Falha de rede no tracking (offline, API fora do ar) nunca gera erro visível ao visitante nem
      trava nenhuma interação da UI.

Verificação manual (dev server rodado pelo próprio usuário): abrir o site, navegar, clicar em
cards/CTAs, e confirmar no `GET /analytics/summary`/`GET /analytics/top-clicks` (via admin ou
diretamente) que os números batem com o que foi feito.
