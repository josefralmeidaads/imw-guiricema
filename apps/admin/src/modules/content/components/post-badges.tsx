import type {
  ContactMessageStatus,
  PostCommentStatus,
  PostStatus,
  PostType,
} from '@imw/shared'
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

const COMMENT_STATUS_LABEL: Record<PostCommentStatus, string> = {
  pending: 'Pendente',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
}

const COMMENT_STATUS_VARIANT: Record<
  PostCommentStatus,
  'warning' | 'success' | 'neutral'
> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'neutral',
}

/** Âmbar = pendente, verde = aprovado, cinza neutro = rejeitado (ver specs/comment-moderation-admin.md). */
export function CommentStatusBadge({ status }: { status: PostCommentStatus }) {
  return (
    <Badge variant={COMMENT_STATUS_VARIANT[status]}>
      {COMMENT_STATUS_LABEL[status]}
    </Badge>
  )
}

const CONTACT_MESSAGE_STATUS_LABEL: Record<ContactMessageStatus, string> = {
  new: 'Nova',
  read: 'Lida',
}

const CONTACT_MESSAGE_STATUS_VARIANT: Record<
  ContactMessageStatus,
  'warning' | 'neutral'
> = {
  new: 'warning',
  read: 'neutral',
}

/** Âmbar = nova, cinza neutro = lida (ver specs/site-contact-form.md). */
export function ContactMessageStatusBadge({
  status,
}: {
  status: ContactMessageStatus
}) {
  return (
    <Badge variant={CONTACT_MESSAGE_STATUS_VARIANT[status]}>
      {CONTACT_MESSAGE_STATUS_LABEL[status]}
    </Badge>
  )
}
