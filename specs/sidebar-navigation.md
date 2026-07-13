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
- [ ] Grupos visuais aplicados sem alterar a condicional de role de nenhum item.
- [ ] Drawer mobile funcional (abre/fecha, trap de foco, fecha ao navegar, `Esc`).
- [ ] Colapsado: só ícones, tooltip nativo, grupo Escalações empilhado.
- [ ] Larguras testadas preservadas (ou teste E2E atualizado junto).
- [ ] `prefers-reduced-motion` respeitado.
