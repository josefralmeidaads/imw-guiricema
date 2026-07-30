import type { PostType } from '@imw/shared'
import { create } from 'zustand'

import type {
  CarouselImageDto,
  DevotionalDto,
  FeaturedSlideDto,
  GceuLetterDto,
  MinistryDto,
  PostDto,
} from './types'

/**
 * Estado de UI local do módulo de conteúdo — Sheet aberto/fechado, item em
 * edição, alvo de exclusão pendente de confirmação. Nada aqui é dado de
 * servidor (isso vive nos hooks `use-posts`/`use-carousel-images`); é só o
 * "estado de tela" que o CLAUDE.md do admin manda colocar em Zustand em vez
 * de mais um Context (ver apps/admin/CLAUDE.md, "Gerenciamento de estado").
 *
 * `postSheet` é compartilhado por `NoticiasSection` (type: 'news') e
 * `AgendaSection` (type: 'event') — ver specs/site-v2-content-expansion.md,
 * Fase 3: as duas seções antes eram uma tabela única com um seletor "Tipo de
 * conteúdo" dentro do formulário (o que o usuário chamou de "embolado");
 * agora cada seção já sabe seu próprio tipo, `openCreatePost(type)` fixa
 * qual delas está criando, `openEditPost` deriva o tipo do próprio post.
 */
interface PostSheetState {
  open: boolean
  /** `null` = criando um post novo; preenchido = editando este post. */
  post: PostDto | null
  type: PostType
}

interface CarouselSheetState {
  open: boolean
  item: CarouselImageDto | null
}

interface MinistrySheetState {
  open: boolean
  ministry: MinistryDto | null
}

interface FeaturedSlideSheetState {
  open: boolean
  slide: FeaturedSlideDto | null
}

interface DevotionalSheetState {
  open: boolean
  devotional: DevotionalDto | null
}

interface GceuLetterSheetState {
  open: boolean
  letter: GceuLetterDto | null
}

interface ContentUiState {
  postSheet: PostSheetState
  openCreatePost: (type: PostType) => void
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

  featuredSlideSheet: FeaturedSlideSheetState
  openCreateFeaturedSlide: () => void
  openEditFeaturedSlide: (slide: FeaturedSlideDto) => void
  closeFeaturedSlideSheet: () => void

  featuredSlideToDelete: FeaturedSlideDto | null
  requestDeleteFeaturedSlide: (slide: FeaturedSlideDto) => void
  cancelDeleteFeaturedSlide: () => void

  devotionalSheet: DevotionalSheetState
  openCreateDevotional: () => void
  openEditDevotional: (devotional: DevotionalDto) => void
  closeDevotionalSheet: () => void

  devotionalToDelete: DevotionalDto | null
  requestDeleteDevotional: (devotional: DevotionalDto) => void
  cancelDeleteDevotional: () => void

  gceuLetterSheet: GceuLetterSheetState
  openCreateGceuLetter: () => void
  openEditGceuLetter: (letter: GceuLetterDto) => void
  closeGceuLetterSheet: () => void

  gceuLetterToDelete: GceuLetterDto | null
  requestDeleteGceuLetter: (letter: GceuLetterDto) => void
  cancelDeleteGceuLetter: () => void
}

export const useContentUiStore = create<ContentUiState>((set) => ({
  postSheet: { open: false, post: null, type: 'news' },
  openCreatePost: (type) =>
    set({ postSheet: { open: true, post: null, type } }),
  openEditPost: (post) =>
    set({ postSheet: { open: true, post, type: post.type } }),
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

  featuredSlideSheet: { open: false, slide: null },
  openCreateFeaturedSlide: () =>
    set({ featuredSlideSheet: { open: true, slide: null } }),
  openEditFeaturedSlide: (slide) =>
    set({ featuredSlideSheet: { open: true, slide } }),
  closeFeaturedSlideSheet: () =>
    set((state) => ({
      featuredSlideSheet: { ...state.featuredSlideSheet, open: false },
    })),

  featuredSlideToDelete: null,
  requestDeleteFeaturedSlide: (slide) => set({ featuredSlideToDelete: slide }),
  cancelDeleteFeaturedSlide: () => set({ featuredSlideToDelete: null }),

  devotionalSheet: { open: false, devotional: null },
  openCreateDevotional: () =>
    set({ devotionalSheet: { open: true, devotional: null } }),
  openEditDevotional: (devotional) =>
    set({ devotionalSheet: { open: true, devotional } }),
  closeDevotionalSheet: () =>
    set((state) => ({
      devotionalSheet: { ...state.devotionalSheet, open: false },
    })),

  devotionalToDelete: null,
  requestDeleteDevotional: (devotional) =>
    set({ devotionalToDelete: devotional }),
  cancelDeleteDevotional: () => set({ devotionalToDelete: null }),

  gceuLetterSheet: { open: false, letter: null },
  openCreateGceuLetter: () =>
    set({ gceuLetterSheet: { open: true, letter: null } }),
  openEditGceuLetter: (letter) =>
    set({ gceuLetterSheet: { open: true, letter } }),
  closeGceuLetterSheet: () =>
    set((state) => ({
      gceuLetterSheet: { ...state.gceuLetterSheet, open: false },
    })),

  gceuLetterToDelete: null,
  requestDeleteGceuLetter: (letter) => set({ gceuLetterToDelete: letter }),
  cancelDeleteGceuLetter: () => set({ gceuLetterToDelete: null }),
}))
