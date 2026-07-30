import type { MinistryIcon } from '@imw/shared'
import {
  Baby,
  BookOpen,
  Church,
  Globe,
  HandHeart,
  HeartHandshake,
  type LucideIcon,
  Music,
  Sparkles,
  Star,
  Users,
} from 'lucide-react'

/** Espelha `ministryIconSchema` (packages/shared/schemas/ministry.ts) — lista
 * fechada, resolvida tanto aqui (Select do formulário) quanto no site
 * (apps/site/src/lib/ministry-icons.ts). */
export const MINISTRY_ICON_OPTIONS: { value: MinistryIcon; label: string }[] = [
  { value: 'baby', label: 'Bebê (Crianças)' },
  { value: 'users', label: 'Pessoas (Jovens)' },
  { value: 'heart-handshake', label: 'Aperto de mão com coração (Famílias)' },
  { value: 'music', label: 'Música (Louvor)' },
  { value: 'globe', label: 'Globo (Missões)' },
  { value: 'hand-heart', label: 'Mão com coração (Voluntariado)' },
  { value: 'book-open', label: 'Livro aberto' },
  { value: 'church', label: 'Igreja' },
  { value: 'sparkles', label: 'Brilho' },
  { value: 'star', label: 'Estrela' },
]

export const MINISTRY_ICON_COMPONENTS: Record<MinistryIcon, LucideIcon> = {
  baby: Baby,
  users: Users,
  'heart-handshake': HeartHandshake,
  music: Music,
  globe: Globe,
  'hand-heart': HandHeart,
  'book-open': BookOpen,
  church: Church,
  sparkles: Sparkles,
  star: Star,
}
