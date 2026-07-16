# Relatório final — Redesign do site público (IMW Guiricema)

Data: 2026-07-16. Branch: `feat/redesign-site-publico-imw` (a partir de `origin/main`, commit `7e9a20b`).

## 1. Auditoria encontrada

Ver `docs/redesign/AUDIT.md`. Resumo: stack React/Vite/Tailwind/`@imw/ui-kit`
confirmada, sem Embla/shadcn CLI instalados. Dados reais disponíveis: eventos,
notícias, galeria, curtidas/comentários, dois horários de culto conhecidos.
Dados institucionais **inexistentes** no projeto: endereço, telefone, e-mail,
redes sociais reais, entidade de ministérios, entidade de sermões, endpoint de
contato — todos levantados e decididos explicitamente com o usuário antes de
implementar (nunca inventados).

## 2. Backup criado

Tag local `backup-pre-redesign-20260716-0603`, apontando para o commit
original `7e9a20b`. Ver `docs/redesign/ROLLBACK.md` para instruções completas.

## 3. Branch e tag

- Branch: `feat/redesign-site-publico-imw`.
- Tag: `backup-pre-redesign-20260716-0603`.
- **Nada commitado, nada em push, nada em deploy.**

## 4. Arquivos alterados

### `apps/site` — reconstrução completa da home pública
Novos: `components/{site-header,site-footer,contact-modal}.tsx`,
`store/contact-modal.store.ts`, `hooks/use-tilt-card.ts`, `lib/button-styles.ts`,
`features/home/{cinematic-carousel,cultos,sobre,ministerios,cta-panel,fallback-showcase}.tsx`.
Reescritos: `App.tsx`, `index.css`, `tailwind.config.js`, `index.html`,
`hero.tsx`, `events-carousel.tsx`, `news-grid.tsx`, `carousel-images-strip.tsx`,
`new-content-banner.tsx`, `post-engagement-modal.tsx`.
Removidos: `marquee.tsx`, `arch-divider.tsx` (não fazem parte da nova estrutura).

### `apps/api` — novo módulo de contato + consolidação
Novos: `modules/contact/**` (domain/application/infrastructure/presentation
completos), `database/entities/contact-message.entity.ts`, migration
`1700000000017-CreateContactMessageTable`, `shared-kernel/services/
content-admin-directory.port.ts` + `shared-kernel/infrastructure/
content-admin-directory.typeorm-adapter.ts` (consolidados).
Modificados: `database/data-source.ts`, `shared-kernel/composition-root.ts`,
`modules/engagement/application/use-cases/create-comment.use-case.ts`,
`test-utils/fakes/engagement.fakes.ts`.
Removidos: `modules/engagement/domain/services/content-admin-directory.port.ts`
+ seu adapter (duplicados, consolidados em `shared-kernel`).

### `apps/admin` — inbox mínima de mensagens de contato
Novos: `modules/content/components/contact-messages-section.tsx`,
`modules/content/hooks/use-contact-messages.ts`.
Modificados: `modules/content/{api.ts,content-page.tsx,components/post-badges.tsx}`,
`e2e/helpers/auth.ts` (credencial de `superAdmin` corrigida a pedido do
usuário para a conta real local).

### `packages/shared`
Novo: `schemas/contact.ts`. Modificado: `types/index.ts` (barrel).

### `specs/`
Novos: `site-mockup-fidelity-redesign.md`, `site-contact-form.md`.
Marcados como supersedidos (mantidos por histórico): `home-premium-redesign.md`,
`site-redesign-dark-cinematic.md`.

## 5. Componentes criados

Ver `docs/redesign/COMPONENT-MAP.md` para a lista completa com descrição de
cada um.

## 6. Funcionalidades preservadas

- Rotas/navegação single-page, âncoras por seção.
- `/posts?type=event`, `/posts?type=news`, `/carousel-images` — contratos
  intactos, só o visual das seções mudou.
- Curtir/comentar em posts (modal, Zustand store, endpoints) — intacto.
- Analytics (page view, time-on-page, cliques rastreados) — intacto.
- Aviso de conteúdo novo (`NewContentBanner`) — intacto, só reskin.
- Login/cadastro (`apps/admin`) — **não tocados**.
- RBAC do admin — confirmado intacto pelos 10 testes E2E (menu por perfil,
  tema, sidebar).

## 7. Efeitos implementados

Cabeçalho fixo com blur ao rolar e menu mobile (`Sheet`); hero com canvas de
partículas, orbe com anéis rotativos e "energia" reativa ao mouse (glow que
segue o cursor via CSS custom properties, sem re-render React); tilt 3D no
hover de todos os cards "glass" (`useTiltCard`, transform aplicado direto via
ref, nunca `useState`); carrossel cinematográfico com autoplay, teclado, swipe,
parallax de profundidade no mousemove, pausa em hover/foco/aba oculta;
scroll-reveal (`IntersectionObserver`) em toda seção. Tudo desligado sob
`prefers-reduced-motion: reduce`.

## 8. Fallbacks e empty states

Dois sistemas, não um só (decisão explícita do usuário):
1. **Empty states reais** — Eventos/Galeria/Notícias mostram `EmptyState`/
   `ErrorFallback` de verdade (`@imw/ui-kit`) quando não há dado/há erro,
   estilizados como vidro com o ícone Lucide correspondente.
2. **Vitrine "Fallbacks de produção"** (`fallback-showcase.tsx`) — seção
   própria e permanente, idêntica ao mockup, mostrando os 3 cards de exemplo
   (agenda vazia, imagem indisponível, sem sermões) independente do estado
   real das outras seções.

## 9. Testes executados

Ver `docs/redesign/TEST-PLAN.md` para a tabela completa. Resumo: 474 testes
de API + 173 testes unitários de admin + 10 testes E2E de admin (headed,
Edge) + lint/typecheck/build limpos em `apps/api`, `apps/admin`, `apps/site`
e `packages/shared` + migration aplicada de verdade contra Postgres local +
verificação visual real via `pnpm dev` (porta 5173, já rodando) com
screenshots Playwright desktop/mobile.

## 10. Resultados

Todos os testes acima passaram. Nenhuma regressão encontrada nos testes
existentes (comentários, RBAC, tema/sidebar do admin). Um bug crítico
(carrossel cinematográfico invisível) foi encontrado em revisão de código e
confirmado corrigido por verificação visual ao vivo antes da entrega.

## 11. Limitações conhecidas

- `apps/site` continua sem suíte de testes automatizada própria (gap
  pré-existente, não introduzido nem resolvido aqui — precisa de spec
  dedicado).
- O overlay de `Dialog`/`Sheet` de `@imw/ui-kit` (`bg-ink/40`) foi corrigido
  visualmente via CSS escopado ao site (não editando o pacote compartilhado)
  — funciona, mas é um contorno, não uma correção na origem.
- Botão de fechar do modal de contato não fica no pixel exato do mockup
  (`right:20px;top:18px`) porque o `Dialog` do ui-kit não expõe slot pra
  reposicionar seu próprio botão de fechar — cosmético, não funcional
  (continua acessível por teclado/leitor de tela).
- Redes sociais no rodapé (Instagram/YouTube/WhatsApp) continuam como
  placeholder visível (`href="#"`) — decisão explícita do usuário até que os
  links reais sejam fornecidos.
- Inbox de mensagens de contato no admin ainda não tem paginação/filtro
  (volume esperado baixo) — ajuste futuro se o volume crescer.

## 12. Instruções para executar

```bash
pnpm --filter @imw/site dev      # já estava rodando em :5173 durante a tarefa
pnpm --filter @imw/api dev       # já estava rodando em :3000
pnpm --filter @imw/admin dev     # já estava rodando em :5174 (inbox de contato em /conteudo)
```

## 13. Instruções para revisar

`git diff` na branch `feat/redesign-site-publico-imw` (nada commitado ainda).
Specs de referência: `specs/site-mockup-fidelity-redesign.md` (site) e
`specs/site-contact-form.md` (formulário de contato).

## 14. Instruções de rollback

Ver `docs/redesign/ROLLBACK.md`.
