import type { FeaturedSlideIcon } from '@imw/shared'
import {
  BookOpen,
  Camera,
  Church,
  Clapperboard,
  Heart,
  type LucideIcon,
  Mic,
  Music,
  Sparkles,
  Star,
  Users,
} from 'lucide-react'

/** Espelha `featuredSlideIconSchema` (packages/shared/schemas/featured-slide.ts)
 * e o mesmo mapa em apps/admin/src/modules/content/lib/featured-slide-icons.ts —
 * lista fechada, cada ícone cadastrado no admin resolve pra um componente
 * Lucide real aqui (ver apps/site/CLAUDE.md, regra de ícones). Usado pelo
 * fallback de `SlideMedia` (features/home/cinematic-carousel.tsx) quando um
 * slide ainda não tem `imageUrl`. */
export const FEATURED_SLIDE_ICON_COMPONENTS: Record<
  FeaturedSlideIcon,
  LucideIcon
> = {
  clapperboard: Clapperboard,
  music: Music,
  camera: Camera,
  heart: Heart,
  users: Users,
  'book-open': BookOpen,
  sparkles: Sparkles,
  star: Star,
  mic: Mic,
  church: Church,
}
