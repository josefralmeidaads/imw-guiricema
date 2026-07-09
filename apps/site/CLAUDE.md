# apps/site — Vitrine pública

## Stack
React 18 + TypeScript + Vite + Tailwind CSS + PostCSS + Shadcn (componentes usados aqui: Card, Button, Badge). Animação/parallax/3D: CSS transforms + IntersectionObserver nativos (ver preview de referência `preview-site-imw.html` gerado no planejamento do projeto — é o alvo visual a implementar).

## Convenções
- Sem autenticação — nunca importar lógica de `apps/admin/src/modules/auth` aqui.
- Performance é prioridade: lazy-load de seções com parallax/3D abaixo da dobra (`React.lazy` + `Suspense`).
- Consumir API via tipos de `packages/shared/types` — nunca tipar manualmente respostas da API.
- Mobile-first: todo efeito 3D/parallax precisa de fallback sóbrio em `prefers-reduced-motion: reduce`.
- Carousel e listagem de eventos/notícias consomem a mesma entidade `Post` (`type: 'news' | 'event'`) — não criar componentes duplicados para cada tipo, parametrizar por `type`.

## Direção visual (não é genérico — é uma escolha deliberada)

O site público deve ter aparência institucional, acolhedora e premium: comunidade cristã, igreja local, acolhimento, elegância editorial, simplicidade refinada, modernidade com sobriedade.

**Paleta** (valores em `apps/site/tailwind.config.js`): azul crepúsculo `#1B2540` (fundo escuro), dourado vela `#D9A441` (acento/assinatura), pergaminho `#F7F1E3` (fundo claro), terracota `#B5562F` (CTA secundário), verde musgo `#6B8F71`.

**Tipografia:** títulos em Fraunces (display, uso comedido), corpo em Inter, detalhes/datas em Space Mono (eyebrows, datas de eventos).

**Elementos visuais:**
- arco/vitral — elemento-assinatura, motivo recorrente (hero com parallax 3D, `ArchDivider` entre seções, ver `features/home/arch-divider.tsx`);
- textura sutil;
- cards editoriais;
- datas bem destacadas (Space Mono);
- imagens com overlay legível;
- tipografia elegante, hierarquia clara entre seções.

**Proibido:** não transformar o site em landing page genérica SaaS. Evitar neon, excesso de glassmorphism, gradientes agressivos, sombras exageradas, animações pesadas, visual corporativo frio, cards genéricos sem personalidade.

**Permitido melhorar:** hero, galeria/carrossel, cards de eventos, cards de notícias, espaçamentos, responsividade, microinterações, acessibilidade, placeholders visuais quando não houver imagem.

## Padrão de pastas
- `features/<nome>/` — seções de página específicas de uma tela (ex.: `features/home/hero.tsx`,
  `marquee.tsx`, `events-carousel.tsx`). Não é um módulo de domínio como em `apps/admin` — é
  agrupamento por página, sem `store.ts` próprio (o site não tem estado de domínio compartilhado).
- `hooks/` — hooks reutilizáveis entre features: `use-reveal` (scroll reveal), `use-reduced-motion`
  (espelha `prefers-reduced-motion` para efeitos que só dá pra desligar via JS), `use-api-resource`
  (leitura pública assíncrona, cobre os 4 estados obrigatórios sem Zustand/Redux — não há estado de
  domínio compartilhado o suficiente para justificar isso aqui) e `use-content-freshness`.
- `lib/` — `api-client.ts` (instância única do Axios) e `format-date.ts`.

## Cliente HTTP (Axios)
`src/lib/api-client.ts` — instância única (`apiClient`), **sem autenticação** (só consome rotas
públicas de leitura: `/posts`, `/carousel-images`). Nunca importar `apps/admin/src/modules/auth` ou
replicar lógica de token aqui — se uma tela do site precisar de dado autenticado, isso é sinal de
que ela não deveria estar em `apps/site`.

## Acessibilidade / motion
Toda animação nova (parallax, tilt 3D, coverflow, reveal por scroll) precisa respeitar
`prefers-reduced-motion: reduce`. Efeitos resolvidos em CSS puro usam a media query diretamente
(ver `src/index.css`); efeitos que só existem via JS (listener de `mousemove`/`scroll`) usam o hook
`useReducedMotion` (`src/hooks/use-reduced-motion.ts`) para desligar o cálculo, não só a transição
visual — desligar só o CSS e deixar o listener de JS rodando é meio-termo que não conta como
atendido.

## Testes
Sem Vitest/Playwright configurado neste app hoje (diferente de `apps/admin`, que tem os dois) — é
uma lacuna conhecida, não uma decisão registrada em spec. Ao introduzir a primeira suíte aqui,
escrever o spec correspondente em `specs/` antes, seguindo o mesmo padrão de
`specs/admin-theme-toggle-sidebar.md`.
