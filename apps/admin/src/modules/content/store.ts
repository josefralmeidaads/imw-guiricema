import { create } from 'zustand'

import type { CarouselImageDto, MinistryDto, PostDto } from './types'

/**
 * Estado de UI local do módulo de conteúdo — Sheet aberto/fechado, item em
 * edição, aba ativa, alvo de exclusão pendente de confirmação. Nada aqui é
 * dado de servidor (isso vive nos hooks `use-posts`/`use-carousel-images`);
 * é só o "estado de tela" que o CLAUDE.md do admin manda colocar em Zustand
 * em vez de mais um Context (ver apps/admin/CLAUDE.md, "Gerenciamento de
 * estado").
 */
export type PostsTab = 'all' | 'event' | 'news' | 'draft'

interface PostSheetState {
  open: boolean
  /** `null` = criando um post novo; preenchido = editando este post. */
  post: PostDto | null
}

interface CarouselSheetState {
  open: boolean
  item: CarouselImageDto | null
}

interface MinistrySheetState {
  open: boolean
  ministry: MinistryDto | null
}

interface ContentUiState {
  postsTab: PostsTab
  setPostsTab: (tab: PostsTab) => void

  postSheet: PostSheetState
  openCreatePost: () => void
  openEditPost: (post: PostDto) => void
  closePostSheet: () => void

  postToDelete: PostDto | null
  requestDeletePost: (post: PostDto) => void
  cancelDeletePost: () => void

  carouselSheet: CarouselSheetState
  openCreateCarouselImage: () => void
  openEditCarouselImage: (item: CarouselImageDto) => void
  closeCarouselSheet: () => void

  carouselItemToDelete: CarouselImageDto | null
  requestDeleteCarouselImage: (item: CarouselImageDto) => void
  cancelDeleteCarouselImage: () => void

  ministrySheet: MinistrySheetState
  openCreateMinistry: () => void
  openEditMinistry: (ministry: MinistryDto) => void
  closeMinistrySheet: () => void

  ministryToDelete: MinistryDto | null
  requestDeleteMinistry: (ministry: MinistryDto) => void
  cancelDeleteMinistry: () => void
}

export const useContentUiStore = create<ContentUiState>((set) => ({
  postsTab: 'all',
  setPostsTab: (tab) => set({ postsTab: tab }),

  postSheet: { open: false, post: null },
  openCreatePost: () => set({ postSheet: { open: true, post: null } }),
  openEditPost: (post) => set({ postSheet: { open: true, post } }),
  closePostSheet: () =>
    set((state) => ({ postSheet: { ...state.postSheet, open: false } })),

  postToDelete: null,
  requestDeletePost: (post) => set({ postToDelete: post }),
  cancelDeletePost: () => set({ postToDelete: null }),

  carouselSheet: { open: false, item: null },
  openCreateCarouselImage: () =>
    set({ carouselSheet: { open: true, item: null } }),
  openEditCarouselImage: (item) => set({ carouselSheet: { open: true, item } }),
  closeCarouselSheet: () =>
    set((state) => ({
      carouselSheet: { ...state.carouselSheet, open: false },
    })),

  carouselItemToDelete: null,
  requestDeleteCarouselImage: (item) => set({ carouselItemToDelete: item }),
  cancelDeleteCarouselImage: () => set({ carouselItemToDelete: null }),

  ministrySheet: { open: false, ministry: null },
  openCreateMinistry: () =>
    set({ ministrySheet: { open: true, ministry: null } }),
  openEditMinistry: (ministry) =>
    set({ ministrySheet: { open: true, ministry } }),
  closeMinistrySheet: () =>
    set((state) => ({
      ministrySheet: { ...state.ministrySheet, open: false },
    })),

  ministryToDelete: null,
  requestDeleteMinistry: (ministry) => set({ ministryToDelete: ministry }),
  cancelDeleteMinistry: () => set({ ministryToDelete: null }),
}))
