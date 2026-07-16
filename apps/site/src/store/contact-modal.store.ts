import { create } from 'zustand'

interface ContactModalState {
  isOpen: boolean
  open: () => void
  close: () => void
}

/**
 * Estado "modal de contato aberto/fechado" — o CTA "Planeje sua visita"
 * aparece em vários pontos distantes da página (header, hero, cultos,
 * sobre, cta-panel, footer), todos precisam abrir o MESMO modal renderizado
 * uma única vez em `App.tsx` (mesma régua de `usePostModalStore`, ver
 * CLAUDE.md raiz "Gerenciamento de estado").
 */
export const useContactModalStore = create<ContactModalState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}))
