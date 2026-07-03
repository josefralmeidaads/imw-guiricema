import type { PostStatus, PostType } from '@imw/shared'
import { Badge } from '@imw/ui-kit'

const STATUS_LABEL: Record<PostStatus, string> = {
  published: 'Publicado',
  draft: 'Rascunho',
}

const STATUS_VARIANT: Record<PostStatus, 'success' | 'neutral'> = {
  published: 'success',
  draft: 'neutral',
}

/** Verde = publicado, cinza neutro = rascunho (ver skill content-crud-conventions). */
export function PostStatusBadge({ status }: { status: PostStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABEL[status]}</Badge>
}

const TYPE_LABEL: Record<PostType, string> = {
  event: 'Evento',
  news: 'Notícia',
}

const TYPE_VARIANT: Record<PostType, 'info' | 'warning'> = {
  event: 'info',
  news: 'warning',
}

/** Azul = evento, âmbar = notícia (ver skill content-crud-conventions). */
export function PostTypeBadge({ type }: { type: PostType }) {
  return <Badge variant={TYPE_VARIANT[type]}>{TYPE_LABEL[type]}</Badge>
}
