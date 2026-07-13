# specs/sidebar-navigation.md — Sidebar e navegação

> Alvo da Fase 3. Componentes: `components/layout/sidebar/{sidebar,sidebar-nav-item,sidebar-nav-group,sidebar-trigger}.tsx`.

## Estado atual
- Colapsável: `w-60` (expandido) ↔ `w-[68px]` (só ícone), transição `transition-[width] 300ms`,
  `motion-reduce:transition-none`. Estado em `useSidebarStore` (Zustand).
- `SidebarNavItem` (`NavLink`): ativo = `bg-subtle text-ink shadow-sm` + barrinha `bg-info` à esquerda;
  hover `translate-x-0.5` (com `motion-reduce`); label some via `w-0 opacity-0` (nunca `display:none`).
  `title` vira tooltip nativo quando colapsado.
- `SidebarNavGroup` (único grupo: "Escalações"): transição de altura via CSS grid `0fr↔1fr`; colapsado
  fica sempre aberto (sem flyout/popover no MVP). `ChevronDown` rotaciona.
- Grupos-alvo do brief (só reorganização visual, **sem mexer em permissão**): Principal / Conteúdo /
  Gestão / Escalações / Administração.

## Alvo
- Agrupar os itens em seções rotuladas (labels pequenos `text-xs uppercase text-muted`) conforme os
  grupos do brief — puramente visual; a condicional de role por item **não muda**.
- Formalizar tokens `sidebar-*` (ver `specs/design-system-audit.md`) — hoje usa `surface`/`subtle`/`info`.
- **Navegação mobile**: variante em Sheet/drawer (`packages/ui-kit/sheet.tsx`) acionada por um botão no
  header em `< md`. A sidebar fixa atual só faz sentido em `≥ md`.
- Item ativo com fundo `bg-subtle` discreto (nunca cor saturada) — já é assim; manter.
- Rodapé com `UserMenu` (avatar + role) — hoje o card de role está no rodapé do sidebar; pode migrar
  para o header ou virar o `UserMenu`.

## Não pode
- Mudar quem vê "Financeiro"/"Usuários"/"Escalações"/"Mídia" (RBAC — `apps/admin/CLAUDE.md`).
- `user_music` continua vendo só Escalações→Mídia (+ Segurança + Visão geral) — nenhum item novo.
- Alterar `w-60`/`w-[68px]` (teste E2E). Se precisar, atualizar o teste no mesmo PR.
- Remover `motion-reduce:*` das transições.

## Checklist
- [x] Grupos visuais aplicados sem alterar a condicional de role de nenhum item.
- [x] Drawer mobile funcional (abre/fecha, trap de foco, fecha ao navegar, `Esc`).
- [x] Colapsado: só ícones, tooltip nativo, grupo Escalações empilhado.
- [x] Larguras testadas preservadas (teste E2E atualizado só no assert de cor do header — ver abaixo).
- [x] `prefers-reduced-motion` respeitado.

---

## Fase 3 — aplicado (2026-07-13)
AppShell + sidebar + header + navegação mobile. Escopo: `components/layout/**` (nenhum outro app/
módulo, nenhuma regra de negócio, nenhum arquivo de `specs/auth-visual-lock.md`).

### Arquivos
Editados: `dashboard-layout.tsx`, `theme-toggle.tsx`, `sidebar/{sidebar,sidebar-nav-item,
sidebar-nav-group,sidebar-trigger}.tsx`, `e2e/financeiro/theme-and-sidebar.spec.ts`.
Novos: `sidebar/{sidebar-context,sidebar-nav,sidebar-user-card,mobile-nav}.tsx`. `packages/ui-kit`
NÃO foi tocado — o drawer reaproveita o `Sheet` existente.

### 1. Migração para os tokens `sidebar-*` (antes literal → depois token, sem diff visual)
Os valores foram calibrados na Fase 2 para bater com o anterior; a troca fecha o "seam" do dark.
- `sidebar.tsx`: `bg-surface dark:bg-zinc-900` → `bg-sidebar-background`; `border-border
  dark:border-zinc-800` → `border-sidebar-border`.
- `sidebar-nav-item.tsx` / `sidebar-nav-group.tsx`: ativo `bg-subtle text-ink … dark:bg-zinc-800
  dark:text-zinc-50` → `bg-subtle text-sidebar-foreground`; hover/inativo idem (dropa os
  `dark:zinc-*`); barrinha de acento `bg-info` → `bg-sidebar-active`. Fundo ativo segue `bg-subtle`
  discreto (não há token `sidebar-subtle`; spec pede manter o discreto).
- `sidebar-trigger.tsx`: `hover:text-ink dark:… dark:hover:bg-zinc-800 …` → `hover:text-sidebar-foreground`.
- `dashboard-layout.tsx`: raiz `bg-bg dark:bg-zinc-950` → `bg-bg`; brand/border/footer → `border-sidebar-border`/
  `text-sidebar-foreground`/`text-muted`; header `bg-surface dark:bg-zinc-900 border-border dark:border-zinc-800`
  → `bg-surface border-border`; botões (logout) dropam os `dark:zinc-*`.
- `theme-toggle.tsx`: dropa `dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:bg-zinc-800`
  (fica só nos tokens). Fecha o último literal de shell do seam da Fase 2.

### 2. Seções rotuladas (puramente visual, RBAC intacto)
`SidebarNav` (novo) centraliza a nav e o RBAC num único lugar, consumido pelo sidebar fixo e pelo
drawer. Seções: **Principal** (Visão geral) · **Conteúdo** (Notícias & Eventos) · **Gestão**
(Financeiro, Usuários) · **Escalações** (grupo Mídia/Louvor) · **Administração** (Segurança). Labels
`text-xs font-semibold uppercase tracking-wider text-muted`, escondidos quando colapsado. **A
condicional de role de cada item é idêntica à anterior** — o rótulo de uma seção só aparece se ao
menos um item dela é visível ao perfil (nenhum item mudou de perfil). A seção Escalações NÃO recebe
label de texto próprio: o cabeçalho do `SidebarNavGroup` ("Escalações" + chevron) já a rotula —
evita o redundante "ESCALAÇÕES / Escalações" empilhado. O grupo colapsável foi preservado (não
achatado), mantendo o comportamento documentado no `apps/admin/CLAUDE.md`.

### 3. Navegação mobile (`< md`)
- `sidebar.tsx` ganhou `hidden md:flex` — o sidebar fixo só aparece a partir de `md` (768px).
- `mobile-nav.tsx` (novo): botão `Menu` (Lucide) no header (`md:hidden`) abre o `Sheet` do
  `@imw/ui-kit`. Radix entrega trap de foco, `Esc` e overlay. Fecha ao navegar (efeito em
  `location.pathname`). Mostra os MESMOS itens do sidebar (mesmo `<SidebarNav />`), sempre expandidos
  via `SidebarCollapsedProvider value={false}` (novo `sidebar-context.tsx`), independentemente do
  estado colapsado do desktop. Drawer ancorado à direita (posição/animação padrão do `Sheet`
  reaproveitado, sem recriar).

### 4. Larguras testadas e ajuste de E2E
- `w-60`/`w-[68px]` **inalteradas** — asserções de largura do `theme-and-sidebar.spec.ts` seguem
  válidas (viewport E2E é maximizado, `≥ md`, então o sidebar fixo aparece normalmente; o drawer fica
  fechado e fora do DOM, `page.locator('aside')` continua casando com um único elemento).
- **Único ajuste no E2E**: o assert de cor do header no dark. O header migrou de `dark:bg-zinc-900`
  (24 24 27, todos < 40) para `bg-surface`, que no dark resolve para slate-900 (15 23 42). O canal B
  passou a 42, então `expect(b).toBeLessThan(40)` viraria falso — atualizado para `< 50` (segue
  claramente escuro; slate é levemente azulado). Nenhuma mudança de largura, nenhum outro assert
  tocado. E2E não foi executado aqui (headed, roda no ambiente do usuário) — só o arquivo foi ajustado.

### Verificação
`typecheck` / `lint` / `test` (122) / `build` verdes. `scripts/export-design-system.py` (apps/admin):
`files_with_unpaired_hardcoded_neutrals` **16 → 15** e `total` **63 → 62** (sidebar-trigger saiu da
lista de risco); `hardcoded_literal_colors_in_config` segue só `gold/parchment/sage/terracotta` — não
piorou. `git status` confirma zero toque em `modules/auth/**` e `apps/site/**`.
