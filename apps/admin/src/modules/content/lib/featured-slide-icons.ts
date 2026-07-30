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
 * — lista fechada, resolvida tanto aqui (Select do formulário) quanto no site
 * (apps/site/src/lib/featured-slide-icons.ts). `clapperboard` é o default,
 * mantém o comportamento visual anterior a este campo existir. */
export const FEATURED_SLIDE_ICON_OPTIONS: {
  value: FeaturedSlideIcon
  label: string
}[] = [
  { value: 'clapperboard', label: 'Claquete (mídia)' },
  { value: 'music', label: 'Música' },
  { value: 'camera', label: 'Câmera' },
  { value: 'heart', label: 'Coração' },
  { value: 'users', label: 'Pessoas' },
  { value: 'book-open', label: 'Livro aberto' },
  { value: 'sparkles', label: 'Brilho' },
  { value: 'star', label: 'Estrela' },
  { value: 'mic', label: 'Microfone' },
  { value: 'church', label: 'Igreja' },
]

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
