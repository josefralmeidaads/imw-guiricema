import { createContext, type ReactNode, useContext } from 'react'

import { useSidebarStore } from '../../../store/sidebar.store'

/**
 * Override do estado de colapso para subárvores do sidebar (Fase 3 do redesign).
 * O sidebar fixo (`≥ md`) reflete o `useSidebarStore` — colapsa/expande. Já o
 * drawer mobile (`< md`, ver `mobile-nav.tsx`) deve mostrar SEMPRE os itens
 * completos (com label), independentemente de o usuário ter deixado o sidebar
 * de desktop colapsado. Em vez de passar uma prop por todos os
 * `SidebarNavItem`/`SidebarNavGroup`, o drawer envolve a nav num
 * `SidebarCollapsedProvider value={false}` e os componentes consultam
 * `useSidebarCollapsed()` — que usa o override quando presente e cai no store
 * caso contrário (comportamento do desktop, inalterado).
 */
const SidebarCollapsedContext = createContext<boolean | null>(null)

export function SidebarCollapsedProvider({
  value,
  children,
}: {
  value: boolean
  children: ReactNode
}) {
  return (
    <SidebarCollapsedContext.Provider value={value}>
      {children}
    </SidebarCollapsedContext.Provider>
  )
}

export function useSidebarCollapsed(): boolean {
  const override = useContext(SidebarCollapsedContext)
  const storeCollapsed = useSidebarStore((state) => state.collapsed)
  return override ?? storeCollapsed
}
