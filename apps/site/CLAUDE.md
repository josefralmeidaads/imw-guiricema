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
- Paleta: azul crepúsculo `#1B2540` (fundo escuro), dourado vela `#D9A441` (acento/assinatura), pergaminho `#F7F1E3` (fundo claro), terracota `#B5562F` (CTA secundário), verde musgo `#6B8F71`.
- Tipografia: Fraunces (display, uso comedido) + Inter (corpo) + Space Mono (datas/eyebrows).
- Elemento-assinatura: janela em arco estilo vitral, usada como motivo recorrente (hero com parallax 3D, divisor entre seções).
