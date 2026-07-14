# specs/admin-layout.md — AppShell / layout principal

> Alvo de redesign da Fase 3. Estado atual em `specs/admin-architecture.md`. Nunca tocar auth
> (`specs/auth-visual-lock.md`).

## Estado atual (`components/layout/dashboard-layout.tsx`)
Shell = flex horizontal: `<Sidebar>` (fixo, colapsável) + coluna com `<header>` (título +
`ThemeToggle` + nome + Sair) + `<main class="flex-1 p-6"><Outlet/></main>`. Título vem de
`PAGE_TITLES` (mapa rota→string). Itens de nav condicionais por role.

## Problemas a resolver
1. **`dark:bg-zinc-*` literais** lado a lado com tokens — converter para tokens puros (`bg-bg`,
   `bg-surface`, `border-border`) sem diff visual.
2. **Header pobre**: só título string + nome + Sair. Falta `PageHeader` com breadcrumb, ações
   contextuais por página e um `UserMenu` (avatar + role + logout + link Segurança).
3. **Sem navegação mobile** — sidebar não tem variante Sheet/drawer; em telas estreitas ela ocupa
   espaço fixo. Ver `specs/responsiveness.md`.
4. **Título acoplado a `PAGE_TITLES`** — no redesign, cada página deve declarar seu próprio
   `PageHeader` (título + descrição + ações), em vez de um mapa central.

## Alvo
- `AppShell` (formaliza o layout): landmarks `<aside>`/`<header>`/`<main>` (já existe base), skip-link
  para o conteúdo, `<main>` como `role="main"`.
- `AdminHeader` extraído: breadcrumb (`Breadcrumbs`), slot de `PageActions`, `UserMenu`, `ThemeToggle`.
- `PageContainer` + `PageHeader` reutilizáveis por página (título/descrição/ações primárias vs.
  secundárias bem distintas — ver hierarquia de botões em `specs/dashboard-components.md`).
- Preservar: composição sidebar+main, `Outlet`, condicional de nav por role, larguras testadas.

## Não pode
- Alterar quem vê qual item de menu (RBAC — ver `apps/admin/CLAUDE.md`).
- Remover/renomear rotas ou o `RoleGuard`.
- Mudar `w-60`/`w-[68px]` (teste E2E `e2e/financeiro/theme-and-sidebar.spec.ts` depende).
- Tocar telas de auth.

## Checklist de conclusão
- [ ] Tokens puros (nenhum `dark:zinc-*` novo); `scripts/export-design-system.py` limpo.
- [ ] Header com breadcrumb + ações + UserMenu; título por página, não por mapa central.
- [ ] Landmarks + skip-link; foco visível na navegação por teclado.
- [ ] Sidebar colapsa e some corretamente em mobile (ver `specs/sidebar-navigation.md`).
- [ ] Screenshots do shell (claro/escuro, expandido/colapsado) revisados; auth intacto.
