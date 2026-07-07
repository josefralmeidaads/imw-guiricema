import { create } from 'zustand'

const SIDEBAR_STORAGE_KEY = 'imw-admin-sidebar-collapsed'

interface SidebarState {
  collapsed: boolean
  toggleCollapsed: () => void
}

function readInitialCollapsed(): boolean {
  return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
}

/**
 * Estado de colapso do sidebar do shell admin — Zustand, não Context:
 * `AuthContext` é o único Context real do app (ver apps/admin/CLAUDE.md,
 * "Estado global" — "qualquer outra necessidade de estado compartilhado vai
 * para Zustand ou Redux, não para mais um Context"), mesmo padrão de
 * `theme.store.ts`. Persistido em localStorage para sobreviver a reload.
 */
export const useSidebarStore = create<SidebarState>((set, get) => ({
  collapsed: readInitialCollapsed(),
  toggleCollapsed: () => {
    const next = !get().collapsed
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0')
    set({ collapsed: next })
  },
}))
