import { create } from 'zustand'

const THEME_STORAGE_KEY = 'imw-admin-theme'

export type Theme = 'light' | 'dark'

interface ThemeState {
  theme: Theme
  toggleTheme: () => void
}

/**
 * Lê o tema salvo em localStorage — fallback `'light'` se não houver nada
 * salvo. Nunca usa `prefers-color-scheme` como fallback: o objetivo desta
 * spec é justamente o oposto de depender do SO (ver
 * specs/admin-theme-toggle-sidebar.md). O `<script>` inline em index.html já
 * aplicou a classe `dark` no `<html>` antes do React montar, usando a MESMA
 * chave — este `create()` só precisa espelhar esse valor no estado.
 */
function readInitialTheme(): Theme {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
  return stored === 'dark' ? 'dark' : 'light'
}

function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  window.localStorage.setItem(THEME_STORAGE_KEY, theme)
}

/**
 * Estado de tema dark/light do shell do admin — Zustand porque é estado de
 * UI compartilhado por componentes distantes (toggle no header, mas
 * qualquer tela pode ler `theme` no futuro), seguindo o mesmo padrão de
 * `modules/content/store.ts` (ver apps/admin/CLAUDE.md, "Gerenciamento de
 * estado").
 */
export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: readInitialTheme(),
  toggleTheme: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    set({ theme: next })
  },
}))
