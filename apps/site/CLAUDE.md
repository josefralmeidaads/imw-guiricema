# apps/site — Vitrine pública

## Stack
React 18 + TypeScript + Vite + Tailwind CSS + PostCSS + `@imw/ui-kit` (Dialog, Sheet, Button, Card, Badge, EmptyState, ErrorFallback, Skeleton). Animação/parallax/3D/tilt/canvas: CSS transforms + `IntersectionObserver`/`requestAnimationFrame` nativos, sem dependência de animação externa (sem Framer Motion, sem Embla).

## Convenções
- Sem autenticação — nunca importar lógica de `apps/admin/src/modules/auth` aqui.
- Performance é prioridade: lazy-load de seções abaixo da dobra (`React.lazy` + `Suspense`) — cabeçalho e hero carregam direto.
- Consumir API via tipos de `packages/shared/types` — nunca tipar manualmente respostas da API.
- Mobile-first: todo efeito 3D/parallax/canvas precisa de fallback sóbrio em `prefers-reduced-motion: reduce`.
- Carousel e listagem de eventos/notícias consomem a mesma entidade `Post` (`type: 'news' | 'event'`) — não criar componentes duplicados para cada tipo, parametrizar por `type`.

## Direção visual (não é genérico — é uma escolha deliberada)

> **Atualizado em 2026-07-16** — redesign de fidelidade estrita a um mockup
> HTML fornecido pelo usuário, ver `specs/site-mockup-fidelity-redesign.md`.
> Supersede duas direções anteriores registradas em `specs/home-premium-
> redesign.md` (editorial clara) e `specs/site-redesign-dark-cinematic.md`
> (Fase 1 autoral, descartada). `docs/preview-site-imw.html`, se ainda
> existir no repo, é referência histórica — **não** é mais o alvo visual.

O site público tem identidade dark premium, espiritual e cinematográfica:
presença, acolhimento, reverência, esperança, profundidade — sem parecer
landing page SaaS genérica.

**Paleta** (valores em `apps/site/tailwind.config.js`, fonte da verdade é o
mockup fornecido, não uma paleta "sugerida" genérica):

```css
--bg: #050914;
--bg-soft: #0a1021;
--surface: rgba(255,255,255,.07);
--surface-strong: rgba(255,255,255,.11);
--text: #f7f4ec;    /* token compartilhado `ink` — ver nota abaixo */
--muted: #b6bfd3;
--gold: #f7c96b;
--blue: #7cb7ff;
--line: rgba(255,255,255,.13);  /* token compartilhado `border` */
```

> **Nota sobre tokens compartilhados:** `ink`/`gold`/`terracotta`/`parchment`/
> `sage`/`surface`/`border`/`muted`/`subtle` são nomes de token que
> `packages/ui-kit` consome — cada app resolve seus próprios valores (ver
> `packages/ui-kit/CLAUDE.md`). `apps/site` não tem toggle de tema; resolve
> esses nomes com valores fixos calibrados sobre a paleta dark acima. O
> `Button` do ui-kit (`variant="primary"` = `bg-gold text-ink`) precisa de
> override local (`!text-parchment`, ver `src/lib/button-styles.ts`) porque
> `parchment` foi recalibrado pra um tom quase-preto — mesmo texto escuro
> que o próprio mockup usa sobre o dourado (`#16110a`). `darkMode: 'class'`
> está setado no `tailwind.config.js` pra impedir que os `dark:` pontuais do
> ui-kit reajam ao `prefers-color-scheme` do visitante (o site não tem
> toggle, o tema é sempre este).

Tipografia: Inter (única fonte, inclusive títulos grandes — sem serifada
dedicada). `font-mono` (Space Mono) só em eyebrows/datas.

**Elementos visuais:**
- cabeçalho fixo translúcido, blur ao rolar;
- hero com canvas de partículas, orbe com anéis rotativos, "energia" reativa
  ao mouse (glow que segue o cursor via CSS custom properties);
- carrossel cinematográfico 3D ("Experiência IMW") com depth parallax;
- tilt 3D no hover de todos os cards "glass" (`useTiltCard`);
- vidro translúcido + glow dourado/azul nos cards;
- vitrine "Fallbacks de produção" — seção própria e permanente mostrando os
  estados vazios/erro do site, **além** dos empty states reais de
  Eventos/Galeria/Notícias (dois sistemas distintos, não um substituindo o
  outro).

**Proibido:** landing page SaaS genérica, neon agressivo, cards genéricos sem
personalidade, animações que ignorem `prefers-reduced-motion`.

**Conteúdo institucional sem dado real:** ministérios (6 categorias) e a
copy do card "Encontro de oração" são conteúdo estático aprovado
explicitamente pelo usuário (não inventado pela IA) — ver
`specs/site-mockup-fidelity-redesign.md`, "Decisões sobre conteúdo real".
Links sociais no rodapé ficam como placeholder visível até haver URLs reais.

## Padrão de pastas
- `features/home/` — seções da home (`hero.tsx`, `cinematic-carousel.tsx`,
  `cultos.tsx`, `sobre.tsx`, `ministerios.tsx`, `events-carousel.tsx`,
  `news-grid.tsx`, `carousel-images-strip.tsx`, `fallback-showcase.tsx`,
  `cta-panel.tsx`). Agrupamento por página, sem `store.ts` próprio por
  feature — estado compartilhado entre seções distantes (ex.: modal de
  contato acionado pelo header/hero/cultos/footer) vive em `src/store/`.
- `components/` — peças cross-cutting: `site-header.tsx`, `site-footer.tsx`,
  `contact-modal.tsx`, `new-content-banner.tsx`, `post-engagement-modal.tsx`,
  `reveal.tsx`.
- `store/` — Zustand para estado de UI compartilhado entre pontos distantes
  da página: `post-modal.store.ts` (modal de curtir/comentar) e
  `contact-modal.store.ts` (modal "Planeje sua visita").
- `hooks/` — `use-reveal` (scroll reveal), `use-reduced-motion`, `use-tilt-
  card` (tilt 3D via ref, nunca `useState` por frame de mousemove),
  `use-api-resource` (leitura pública assíncrona, cobre os 4 estados
  obrigatórios), `use-content-freshness`.
- `lib/` — `api-client.ts` (instância única do Axios), `format-date.ts`,
  `button-styles.ts` (overrides de contraste sobre o `Button` do ui-kit).

## Cliente HTTP (Axios)
`src/lib/api-client.ts` — instância única (`apiClient`), **sem autenticação**
(só consome rotas públicas: `/posts`, `/carousel-images`, `/posts/:id/
engagement`, `/posts/:id/comments`, `/contact`). Nunca importar `apps/admin/
src/modules/auth` ou replicar lógica de token aqui.

## Formulário de contato
`POST /contact` (ver `specs/site-contact-form.md`) — grava mensagem real no
banco (não finge sucesso), notifica a equipe por e-mail (best-effort), e a
equipe revisa em `apps/admin` (`/conteudo`, seção "Mensagens de contato").
Schema único em `packages/shared/schemas/contact.ts`.

## Acessibilidade / motion
Toda animação nova (parallax, tilt 3D, canvas, carrossel, energia reativa)
precisa respeitar `prefers-reduced-motion: reduce`. Efeitos resolvidos em CSS
puro usam a media query diretamente (ver `src/index.css`); efeitos que só
existem via JS (mousemove/scroll/canvas rAF) usam o hook `useReducedMotion`
para desligar o cálculo, não só a transição visual.

## Testes
Sem Vitest/Playwright configurado neste app hoje (diferente de `apps/admin`,
que tem os dois) — lacuna conhecida, não uma decisão registrada em spec. Ao
introduzir a primeira suíte aqui, escrever o spec correspondente em
`specs/` antes, seguindo o mesmo padrão de `specs/admin-theme-toggle-sidebar.md`.
Verificação hoje é `lint`/`typecheck`/`build` + inspeção visual real via
`pnpm dev`.
