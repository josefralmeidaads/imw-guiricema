import { create } from 'zustand'

interface PostModalState {
  openPostId: string | null
  openPost: (postId: string) => void
  closeModal: () => void
}

/**
 * Estado "qual post está aberto no modal de curtir/comentar" — ver
 * specs/post-engagement-site-ui.md. O clique nasce nos cards
 * (`news-grid.tsx`/`events-carousel.tsx`), o modal renderiza uma única vez
 * no nível de `App.tsx` — componentes distantes o bastante para justificar
 * Zustand em vez de prop drilling (mesma régua do CLAUDE.md raiz,
 * "Gerenciamento de estado (front)"). Único store do site hoje: `apps/site`
 * não tinha nenhuma dependência de state management antes deste spec.
 */
export const usePostModalStore = create<PostModalState>((set) => ({
  openPostId: null,
  openPost: (postId) => set({ openPostId: postId }),
  closeModal: () => set({ openPostId: null }),
}))
