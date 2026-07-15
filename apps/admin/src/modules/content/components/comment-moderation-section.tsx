import type { PostCommentStatus } from '@imw/shared'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorFallback,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@imw/ui-kit'
import { Check, MessageSquare, X } from 'lucide-react'
import { useState } from 'react'

import { useCommentModeration } from '../hooks/use-comment-moderation'
import type { UsePostsResult } from '../hooks/use-posts'
import type { AdminCommentDto } from '../types'
import { CommentStatusBadge } from './post-badges'

const STATUS_OPTIONS: { value: PostCommentStatus; label: string }[] = [
  { value: 'pending', label: 'Pendentes' },
  { value: 'approved', label: 'Aprovados' },
  { value: 'rejected', label: 'Rejeitados' },
]

/** Mesma forma de botão de ícone usada em `posts-section.tsx`/
 * `carousel-section.tsx` (Fase 5), agora via `Button` (Fase 2). "Aprovar" não
 * tem variante de sucesso pronta no `Button` — usa `outline` como base e
 * sobrepõe só o hover verde via `className` (ver ButtonProps, `Button`
 * mescla classes com `tailwind-merge`). "Rejeitar" já é o `destructive`
 * padrão. */
const ICON_BUTTON_CLASS = 'h-7 w-7 rounded-md shadow-sm hover:shadow-md'
const ICON_BUTTON_SUCCESS_CLASS = `${ICON_BUTTON_CLASS} hover:border-success/40 hover:bg-success/10 hover:text-success`

/** Primeiros ~80 caracteres do comentário + reticências (ver specs/comment-moderation-admin.md, "Padrão de UI"). */
export function truncateContent(content: string, maxLength = 80): string {
  if (content.length <= maxLength) return content
  return `${content.slice(0, maxLength).trimEnd()}…`
}

/**
 * Casa o `postId` com a lista de posts já carregada em `content-page.tsx`
 * (evita uma segunda call de rede só pra mostrar o título) — se o post não
 * for encontrado (ex.: post excluído depois do comentário), cai para o id
 * truncado em vez de quebrar a linha.
 */
export function resolvePostLabel(
  posts: UsePostsResult['posts'],
  postId: string,
): string {
  const post = posts.find((item) => item.id === postId)
  if (post) return post.title
  return postId.length > 8 ? `${postId.slice(0, 8)}…` : postId
}

/**
 * "Aprovar" nunca precisa de confirmação (reversível trocando de aba depois).
 * A ação some quando já reflete o status atual — não faz sentido "aprovar" um
 * comentário que já está aprovado —, mas o botão OPOSTO continua disponível
 * em qualquer aba, para corrigir uma moderação enganada sem precisar mexer no
 * texto do visitante (fora de escopo, ver spec).
 */
export function getAvailableModerationActions(
  status: PostCommentStatus,
): Array<'approve' | 'reject'> {
  if (status === 'pending') return ['approve', 'reject']
  if (status === 'approved') return ['reject']
  return ['approve']
}

export function emptyStateCopyForStatus(statusFilter: PostCommentStatus): {
  title: string
  description: string
} {
  switch (statusFilter) {
    case 'pending':
      return {
        title: 'Nenhum comentário pendente',
        description:
          'A fila de moderação está em dia — não há comentários aguardando aprovação.',
      }
    case 'approved':
      return {
        title: 'Nenhum comentário aprovado ainda',
        description:
          'Comentários aprovados aparecem aqui e ficam visíveis no site público.',
      }
    case 'rejected':
      return {
        title: 'Nenhum comentário rejeitado',
        description:
          'Comentários rejeitados pela moderação aparecem aqui, para histórico e auditoria.',
      }
  }
}

function formatCommentDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

function CommentModerationTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 4 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          <TableCell>
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-56" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-28" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-16" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto h-4 w-14" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

interface CommentModerationSectionProps {
  posts: UsePostsResult
}

/** Seção "Comentários" — fila de moderação de comentários públicos de posts/eventos (ver specs/comment-moderation-admin.md). */
export function CommentModerationSection({
  posts,
}: CommentModerationSectionProps) {
  // Filtro local a este componente (não afeta o resto da página) — mesmo
  // espírito das tabs client-side de `posts-section.tsx`, mas aqui o filtro
  // dirige uma nova busca no backend (`status` é query param, não filtro
  // client-side sobre um array já carregado).
  const [statusFilter, setStatusFilter] = useState<PostCommentStatus>('pending')
  const moderation = useCommentModeration(statusFilter)
  const [commentToReject, setCommentToReject] =
    useState<AdminCommentDto | null>(null)

  const handleApprove = (comment: AdminCommentDto): void => {
    void moderation.moderateComment(comment, 'approved')
  }

  const handleConfirmReject = async (): Promise<void> => {
    if (!commentToReject) return
    try {
      await moderation.moderateComment(commentToReject, 'rejected')
    } finally {
      setCommentToReject(null)
    }
  }

  const emptyCopy = emptyStateCopyForStatus(statusFilter)

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">Comentários</h2>
            {moderation.pendingCount > 0 ? (
              <Badge variant="warning">
                {moderation.pendingCount} pendente
                {moderation.pendingCount > 1 ? 's' : ''}
              </Badge>
            ) : null}
          </div>
          <p className="text-sm text-muted">
            Modere comentários públicos enviados em posts e eventos.
          </p>
        </div>

        <Select
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value as PostCommentStatus)}
        >
          <SelectTrigger className="w-44" aria-label="Filtrar por status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        {moderation.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar os comentários"
            description="Ocorreu um erro ao buscar a fila de moderação. Tente novamente."
            onRetry={moderation.reload}
          />
        ) : moderation.status === 'success' &&
          moderation.comments.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title={emptyCopy.title}
            description={emptyCopy.description}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Autor</TableHead>
                <TableHead>Comentário</TableHead>
                <TableHead>Post</TableHead>
                <TableHead>Enviado em</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            {moderation.status === 'loading' ? (
              <CommentModerationTableSkeleton />
            ) : (
              <TableBody>
                {moderation.comments.map((comment) => {
                  const actions = getAvailableModerationActions(comment.status)
                  return (
                    <TableRow key={comment.id}>
                      <TableCell className="font-medium text-ink">
                        {comment.authorName}
                      </TableCell>
                      <TableCell className="text-muted">
                        {truncateContent(comment.content)}
                      </TableCell>
                      <TableCell className="text-muted">
                        {resolvePostLabel(posts.posts, comment.postId)}
                      </TableCell>
                      <TableCell className="text-muted">
                        {formatCommentDate(comment.createdAt)}
                      </TableCell>
                      <TableCell>
                        <CommentStatusBadge status={comment.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1.5">
                          {actions.includes('approve') ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => handleApprove(comment)}
                              aria-label={`Aprovar comentário de ${comment.authorName}`}
                              className={ICON_BUTTON_SUCCESS_CLASS}
                            >
                              <Check
                                size={18}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </Button>
                          ) : null}
                          {actions.includes('reject') ? (
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              onClick={() => setCommentToReject(comment)}
                              aria-label={`Rejeitar comentário de ${comment.authorName}`}
                              className={ICON_BUTTON_CLASS}
                            >
                              <X
                                size={18}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            )}
          </Table>
        )}
      </Card>

      <AlertDialog
        open={commentToReject !== null}
        onOpenChange={(open) => {
          if (!open) setCommentToReject(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rejeitar comentário?</AlertDialogTitle>
            <AlertDialogDescription>
              {commentToReject
                ? `O comentário de "${commentToReject.authorName}" deixará de ficar visível para o visitante que comentou. Você pode reverter depois, trocando o filtro para "Rejeitados" e aprovando novamente.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmReject()}>
              Rejeitar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
