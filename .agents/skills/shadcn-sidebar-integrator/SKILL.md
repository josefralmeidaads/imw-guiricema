---
name: shadcn-sidebar-integrator
description: Use quando precisar substituir ou migrar o menu Aside customizado para o componente Sidebar do shadcn/ui, mantendo o padrão visual do projeto (dark bg, primary color, fontes, ícones) e com opção de regressão.
---

# shadcn-sidebar-integrator

## Finalidade

Migrar o menu lateral (Aside) de implementação customizada para a arquitetura **shadcn/ui Sidebar**, preservando:
- Visual: bg `#252525`, cor primária `hsl(7, 68%, 65%)`, fonte Montserrat
- Navegação: todas as permissões, rotas e estados ativos
- Reversibilidade: código original intacto para regressão rápida

---

## Quando usar

- O usuário pede refatoração/atualização do menu lateral Aside
- O usuário quer usar o componente Sidebar do shadcn/ui
- É necessário manter compatibilidade com o menu antigo via regressão

---

## Arquitetura

### Componentes envolvidos

| Arquivo | Papel |
|---|---|
| `src/components/Aside/index.tsx` | Menu original — **NÃO MODIFICAR** |
| `src/components/Aside/AsideShadcn.tsx` | Novo menu shadcn — criado nesta skill |
| `src/layout/index.tsx` | Integra `SidebarProvider` no desktop |
| `src/components/ui/sidebar.tsx` | Primitivos shadcn (não modificar) |

### Fluxo de integração

1. O `SidebarProvider` envolve apenas o bloco desktop no Layout
2. `AsideShadcn` é filho direto do `SidebarProvider` — usa `useSidebar()` internamente
3. O conteúdo principal é irmão do `AsideShadcn` dentro do `SidebarProvider` (flex row)
4. O spacer div do `Sidebar` empurra automaticamente o conteúdo

---

## Posicionamento abaixo do Header

O Header fixo tem `h-20` (5rem). Para o sidebar não sobrepor o header, passe no `<Sidebar>`:

```tsx
<Sidebar
  collapsible="icon"
  className="!top-20 !h-[calc(100svh-5rem)] border-r border-zinc-700/40"
>
```

- `!top-20` substitui `inset-y-0` (top: 0) → sidebar começa em 5rem
- `!h-[calc(100svh-5rem)]` corrige a altura para não ultrapassar o viewport

---

## CSS Variables do SidebarProvider

```tsx
style={{
  '--sidebar-width': '13.15rem',
  '--sidebar-width-icon': '5rem',
  '--sidebar-background': '0 0% 14.5%',   // #252525
  '--sidebar-foreground': '0 0% 76%',      // zinc-300
  '--sidebar-accent': '0 0% 18.5%',        // zinc-800
  '--sidebar-accent-foreground': '7 68% 65%', // primary
  '--sidebar-border': '0 0% 22%',
  '--sidebar-primary': '7 68% 65%',
  '--sidebar-primary-foreground': '0 0% 98%',
  '--sidebar-ring': '7 68% 65%',
} as React.CSSProperties}
```

---

## Padrão de item de menu

```tsx
// Classes base para SidebarMenuButton
const itemClass = (active: boolean) => cn(
  'h-auto flex-col items-center justify-center gap-0.5 rounded-md py-2 px-1',
  'text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100',
  'group-data-[collapsible=icon]:!h-auto group-data-[collapsible=icon]:!w-full group-data-[collapsible=icon]:!p-2',
  active && 'text-primary hover:text-primary',
)

// Ícone
const iconClass = (active: boolean) => cn(
  'mb-0.5 h-6 w-6 shrink-0',
  active ? 'text-primary' : 'text-zinc-300',
  'group-data-[collapsible=icon]:mb-0',
)

// Texto (hidden em icon mode)
<span className="text-center font-montserrat text-[0.9rem] font-medium leading-tight group-data-[collapsible=icon]:hidden">
  Label
</span>
```

---

## Grupo colapsável (Operações em Andamento)

```tsx
// Chevron — esconder em icon mode
<ChevronDown
  className={cn(
    'ml-auto h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-200',
    'group-data-[collapsible=icon]:hidden',
    isOpen && open ? 'rotate-180' : 'rotate-0',
  )}
/>

// Wrapper com animação CSS grid-rows
<div className={cn(
  'grid transition-all duration-300 ease-in-out',
  'group-data-[collapsible=icon]:hidden',
  open && isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
)}>
  <div className="overflow-hidden">
    <SidebarMenuSub className="mx-2 border-l border-zinc-700/50 px-2 py-1">
      {/* sub-itens */}
    </SidebarMenuSub>
  </div>
</div>
```

---

## Como reverter ao menu antigo

Em `src/layout/index.tsx`:

1. Troque `import AsideShadcn from '@/components/Aside/AsideShadcn'` por `import Aside from '@/components/Aside'`
2. Remova `import { SidebarProvider } from '@/components/ui/sidebar'`
3. Substitua o bloco `<SidebarProvider>…</SidebarProvider>` pelo bloco comentado "MENU ANTIGO" no arquivo

---

## Checklist pós-migração

- [ ] `npm run build` sem erros TypeScript
- [ ] Menu expande/colapsa ao clicar no botão PanelLeft
- [ ] Tooltip aparece nos ícones quando colapsado
- [ ] Navegação funciona em todos os itens
- [ ] Sub-items de "Operações em Andamento" expandem corretamente
- [ ] Estado ativo (primary color) reflete a rota atual
- [ ] "Home Equity" + "FinMob" (centralizado) preservados no sub-item
- [ ] Menu não sobrepõe o Header
