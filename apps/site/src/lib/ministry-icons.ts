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

/** Espelha `ministryIconSchema` (packages/shared/schemas/ministry.ts) e o
 * mesmo mapa em apps/admin/src/modules/content/lib/ministry-icons.ts —
 * lista fechada, cada ícone cadastrado no admin resolve pra um componente
 * Lucide real aqui (ver apps/site/CLAUDE.md, regra de ícones). */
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
