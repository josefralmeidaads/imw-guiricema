import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@imw/ui-kit'
import { Menu } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { SidebarCollapsedProvider } from './sidebar-context'
import { SidebarNav } from './sidebar-nav'
import { SidebarUserCard } from './sidebar-user-card'

/**
 * Navegação mobile (Fase 3 do redesign). Abaixo de `md` (768px) o sidebar fixo
 * some (`sidebar.tsx` usa `hidden md:flex`) e a navegação passa por este drawer,
 * acionado por um botão no header. Reaproveita o `Sheet` de `@imw/ui-kit` (NÃO
 * recria) — Radix já entrega trap de foco, `Esc` e overlay.
 *
 * O drawer envolve a nav num `SidebarCollapsedProvider value={false}` para
 * mostrar SEMPRE os itens completos (com label), independentemente de o usuário
 * ter deixado o sidebar de desktop colapsado. Fecha sozinho ao navegar (efeito
 * em `location.pathname`) — o clique num item leva à rota e recolhe o drawer.
 *
 * Os itens são exatamente os mesmos do sidebar fixo (mesmo `<SidebarNav />`),
 * então o RBAC por perfil é idêntico — nada aparece no mobile que não
 * apareceria no desktop.
 */
export function MobileNav() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Abrir menu de navegação"
          className="flex items-center justify-center rounded-lg p-2 text-muted transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:hidden"
        >
          <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </SheetTrigger>

      <SheetContent className="w-72 max-w-[85vw] gap-4 border-l-0 border-r bg-sidebar-background p-4">
        <SheetHeader>
          <SheetTitle className="text-base text-sidebar-foreground">
            IMW Guiricema
          </SheetTitle>
          <SheetDescription>Painel administrativo</SheetDescription>
        </SheetHeader>

        <SidebarCollapsedProvider value={false}>
          <SidebarNav />
          <SidebarUserCard />
        </SidebarCollapsedProvider>
      </SheetContent>
    </Sheet>
  )
}
