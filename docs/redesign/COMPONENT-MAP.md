# Mapa de componentes — Redesign do site público

## Novos (`apps/site/src`)
- `components/site-header.tsx` — cabeçalho fixo, blur ao rolar, menu mobile (`Sheet`).
- `components/site-footer.tsx` — rodapé 4 colunas.
- `components/contact-modal.tsx` — formulário "Planeje sua visita", `POST /contact`.
- `store/contact-modal.store.ts` — estado global do modal (Zustand).
- `hooks/use-tilt-card.ts` — tilt 3D no hover (porta do `tiltCards.forEach` do mockup).
- `lib/button-styles.ts` — classes de override sobre o `Button` do ui-kit (forma pílula + contraste).
- `features/home/cinematic-carousel.tsx` — carrossel "Experiência IMW" (autoplay, teclado, swipe, depth parallax).
- `features/home/cultos.tsx`, `sobre.tsx`, `ministerios.tsx`, `cta-panel.tsx` — seções estáticas do mockup.
- `features/home/fallback-showcase.tsx` — vitrine "Fallbacks de produção" (3 cards).

## Reescritos (visual apenas, contrato/dados preservados)
- `hero.tsx` — canvas de partículas, orbe, energia reativa ao mouse.
- `events-carousel.tsx` — linhas "glass" com dado real (`/posts?type=event`).
- `news-grid.tsx`, `carousel-images-strip.tsx` — reskin pra paleta nova.
- `new-content-banner.tsx`, `post-engagement-modal.tsx` — reskin pontual.
- `App.tsx`, `index.css`, `tailwind.config.js`, `index.html`.

## Removidos (não fazem parte do mockup)
- `marquee.tsx`, `arch-divider.tsx`.

## Backend (`apps/api`)
- `modules/contact/` — módulo completo (domain/application/infrastructure/presentation), espelhando `modules/engagement`.
- `shared-kernel/services/content-admin-directory.port.ts` + `shared-kernel/infrastructure/content-admin-directory.typeorm-adapter.ts` — consolidado (era duplicado entre `contact` e `engagement`, ver `docs/redesign/FINAL-REPORT.md`).
- `database/entities/contact-message.entity.ts` + migration `1700000000017-CreateContactMessageTable`.

## Admin (`apps/admin`)
- `modules/content/components/contact-messages-section.tsx` + `hooks/use-contact-messages.ts` — inbox mínima, montada em `content-page.tsx` abaixo da moderação de comentários.

## Contrato compartilhado
- `packages/shared/schemas/contact.ts` — único schema Zod consumido por site/api/admin.
