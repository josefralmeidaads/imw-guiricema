import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorFallback,
  Input,
  Skeleton,
  Textarea,
} from '@imw/ui-kit'
import axios from 'axios'
import {
  CalendarCheck,
  Church,
  Heart,
  MapPin,
  MessageCircle,
} from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'

import { apiClient } from '../lib/api-client'
import { formatEventDateParts } from '../lib/format-date'
import { usePostModalStore } from '../store/post-modal.store'
import type {
  PostCommentResponse,
  PostEngagementResponse,
  PostResponse,
  ToggleLikeResponse,
} from '../types/api'

type LoadStatus = 'loading' | 'error' | 'success'
type SubmitStatus = 'idle' | 'submitting' | 'success' | 'error'

/**
 * Placeholder visual quando o post não tem `coverImageUrl` — mesmo motivo de
 * arco/vitral usado em `news-grid.tsx`/`events-carousel.tsx` (evita bloco
 * vazio parecendo imagem quebrada), versão compacta para caber no modal.
 */
function CoverPlaceholder() {
  return (
    <div
      className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_20%_15%,rgba(124,183,255,.28),transparent_50%),radial-gradient(circle_at_85%_85%,rgba(247,201,107,.22),transparent_45%),linear-gradient(160deg,#0b1326,#050914)]"
      aria-hidden="true"
    >
      <Church className="h-10 w-10 text-gold/70" strokeWidth={1.75} />
    </div>
  )
}

function formatCommentDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

/**
 * Modal de curtir/comentar, aberto ao clicar num card de notícia/evento (ver
 * specs/post-engagement-site-ui.md). Renderizado uma única vez em `App.tsx`
 * — consome `openPostId` do Zustand store em vez de receber o post via
 * prop, porque o clique nasce em componentes distantes
 * (`news-grid.tsx`/`events-carousel.tsx`).
 */
export function PostEngagementModal() {
  const openPostId = usePostModalStore((state) => state.openPostId)
  const closeModal = usePostModalStore((state) => state.closeModal)

  // Guarda o post "atual" no momento de cada fetch — se o visitante abrir
  // outro card antes de uma resposta anterior chegar, a resposta tardia é
  // descartada em vez de sobrescrever o conteúdo do post já trocado.
  const currentPostIdRef = useRef<string | null>(null)

  const [postStatus, setPostStatus] = useState<LoadStatus>('loading')
  const [post, setPost] = useState<PostResponse | null>(null)

  const [engagementStatus, setEngagementStatus] =
    useState<LoadStatus>('loading')
  const [likeCount, setLikeCount] = useState(0)
  const [likedByVisitor, setLikedByVisitor] = useState(false)
  const [likeActionError, setLikeActionError] = useState<string | null>(null)
  const [isTogglingLike, setIsTogglingLike] = useState(false)

  const [commentsStatus, setCommentsStatus] = useState<LoadStatus>('loading')
  const [comments, setComments] = useState<PostCommentResponse[]>([])
  const [commentCount, setCommentCount] = useState(0)

  const [authorName, setAuthorName] = useState('')
  const [content, setContent] = useState('')
  const [submitStatus, setSubmitStatus] = useState<SubmitStatus>('idle')
  const [submitMessage, setSubmitMessage] = useState<string | null>(null)

  const fetchPost = useCallback((postId: string) => {
    setPostStatus('loading')
    apiClient
      .get<PostResponse>(`/posts/${postId}`)
      .then(({ data }) => {
        if (currentPostIdRef.current !== postId) return
        setPost(data)
        setPostStatus('success')
      })
      .catch(() => {
        if (currentPostIdRef.current !== postId) return
        setPostStatus('error')
      })
  }, [])

  const fetchEngagement = useCallback((postId: string) => {
    setEngagementStatus('loading')
    apiClient
      .get<PostEngagementResponse>(`/posts/${postId}/engagement`)
      .then(({ data }) => {
        if (currentPostIdRef.current !== postId) return
        setLikeCount(data.likeCount)
        setLikedByVisitor(data.likedByVisitor)
        setCommentCount(data.commentCount)
        setEngagementStatus('success')
      })
      .catch(() => {
        if (currentPostIdRef.current !== postId) return
        setEngagementStatus('error')
      })
  }, [])

  const fetchComments = useCallback((postId: string) => {
    setCommentsStatus('loading')
    apiClient
      .get<PostCommentResponse[]>(`/posts/${postId}/comments`)
      .then(({ data }) => {
        if (currentPostIdRef.current !== postId) return
        setComments(data)
        setCommentsStatus('success')
      })
      .catch(() => {
        if (currentPostIdRef.current !== postId) return
        setCommentsStatus('error')
      })
  }, [])

  useEffect(() => {
    if (!openPostId) return

    currentPostIdRef.current = openPostId
    setPost(null)
    setLikeActionError(null)
    setAuthorName('')
    setContent('')
    setSubmitStatus('idle')
    setSubmitMessage(null)

    // Disparadas em paralelo (não em sequência) — post/curtida/comentários
    // são leituras independentes, uma falhar não deve travar as outras (ver
    // specs/post-engagement-site-ui.md, "Estados obrigatórios").
    fetchPost(openPostId)
    fetchEngagement(openPostId)
    fetchComments(openPostId)
  }, [openPostId, fetchPost, fetchEngagement, fetchComments])

  async function handleToggleLike() {
    if (!openPostId || isTogglingLike) return
    const previousLiked = likedByVisitor
    const previousCount = likeCount
    const nextLiked = !previousLiked

    // Otimista: atualiza a UI antes da resposta do servidor, reverte no catch.
    setLikedByVisitor(nextLiked)
    setLikeCount(previousCount + (nextLiked ? 1 : -1))
    setLikeActionError(null)
    setIsTogglingLike(true)

    try {
      const { data } = await apiClient.post<ToggleLikeResponse>(
        `/posts/${openPostId}/like`,
      )
      setLikedByVisitor(data.liked)
      if (data.liked !== nextLiked) {
        setLikeCount((count) => count + (data.liked ? 1 : -1))
      }
    } catch {
      setLikedByVisitor(previousLiked)
      setLikeCount(previousCount)
      setLikeActionError(
        'Não foi possível registrar sua curtida agora. Tente novamente.',
      )
    } finally {
      setIsTogglingLike(false)
    }
  }

  async function handleSubmitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!openPostId) return

    const trimmedName = authorName.trim()
    const trimmedContent = content.trim()
    if (!trimmedName || !trimmedContent) return

    setSubmitStatus('submitting')
    setSubmitMessage(null)

    try {
      // Cria sempre como 'pending' no backend — nunca inserido na lista
      // visível abaixo (ver specs/post-engagement.md).
      await apiClient.post(`/posts/${openPostId}/comments`, {
        authorName: trimmedName,
        content: trimmedContent,
      })
      setSubmitStatus('success')
      setSubmitMessage(
        'Comentário enviado! Ele aparecerá na lista assim que for aprovado pela moderação.',
      )
      setAuthorName('')
      setContent('')
    } catch (error) {
      setSubmitStatus('error')
      if (axios.isAxiosError(error) && error.response?.status === 429) {
        setSubmitMessage(
          'Muitos comentários enviados, tente novamente em alguns minutos.',
        )
      } else {
        setSubmitMessage(
          'Não foi possível enviar seu comentário agora. Tente novamente em instantes.',
        )
      }
    }
  }

  const isEvent = post?.type === 'event'

  return (
    <Dialog
      open={openPostId !== null}
      onOpenChange={(open) => {
        if (!open) closeModal()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {post
              ? post.title
              : postStatus === 'error'
                ? 'Não foi possível carregar'
                : 'Carregando…'}
          </DialogTitle>
        </DialogHeader>

        {postStatus === 'loading' && (
          <div className="mt-4 flex flex-col gap-3">
            <Skeleton className="h-48 w-full rounded-md" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        )}

        {postStatus === 'error' && (
          <ErrorFallback
            className="mt-2"
            title="Não foi possível carregar este post"
            description="Ocorreu um erro ao buscar o conteúdo. Tente novamente."
            onRetry={() => openPostId && fetchPost(openPostId)}
          />
        )}

        {postStatus === 'success' && post && (
          <>
            <div className="mt-4 h-48 w-full overflow-hidden rounded-md">
              {post.coverImageUrl ? (
                <img
                  src={post.coverImageUrl}
                  alt={post.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <CoverPlaceholder />
              )}
            </div>

            {isEvent && post.eventDate ? (
              <div className="mt-4 flex flex-wrap items-center gap-4 font-mono text-sm text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarCheck
                    className="h-4 w-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {formatEventDateParts(post.eventDate).day}{' '}
                  {formatEventDateParts(post.eventDate).month}
                </span>
                {post.eventLocation ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin
                      className="h-4 w-4"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    {post.eventLocation}
                  </span>
                ) : null}
              </div>
            ) : null}

            <DialogDescription className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink">
              {post.description}
            </DialogDescription>

            <div className="mt-6 flex items-center gap-3 border-t border-border pt-4">
              {engagementStatus === 'loading' && (
                <Skeleton className="h-9 w-32" />
              )}

              {engagementStatus === 'error' && (
                <p className="text-sm text-muted">
                  Não foi possível carregar as curtidas.{' '}
                  <button
                    type="button"
                    className="text-terracotta underline"
                    onClick={() => openPostId && fetchEngagement(openPostId)}
                  >
                    Tentar novamente
                  </button>
                </p>
              )}

              {engagementStatus === 'success' && (
                <div className="flex flex-col gap-1.5">
                  <Button
                    type="button"
                    variant={likedByVisitor ? 'primary' : 'secondary'}
                    // `variant="primary"` do Button de `@imw/ui-kit` é
                    // `bg-gold text-ink` — nesta paleta `ink` foi recalibrado
                    // pra claro (ver tailwind.config.js), então sem esse
                    // override o texto fica quase invisível sobre o dourado
                    // (mesma classe de bug do botão "Planejar visita",
                    // resolvida ali via PILL_PRIMARY em button-styles.ts;
                    // aqui não dá pra usar PILL_PRIMARY porque ele também
                    // força o formato pílula grande, que não cabe neste
                    // toggle compacto — só o par de cor precisa do fix).
                    // `variant="secondary"` (bg-terracotta text-parchment) já
                    // tem esse par certo por padrão, então o override é
                    // redundante e inofensivo nesse estado.
                    className="px-4 py-2 text-sm !text-parchment"
                    onClick={handleToggleLike}
                    disabled={isTogglingLike}
                  >
                    <Heart
                      className="h-4 w-4"
                      strokeWidth={1.75}
                      fill={likedByVisitor ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                    {likedByVisitor ? 'Curtido' : 'Curtir'} · {likeCount}
                  </Button>
                  {likeActionError ? (
                    <p className="text-xs text-terracotta">{likeActionError}</p>
                  ) : null}
                </div>
              )}
            </div>

            <div className="mt-6">
              <h4 className="mb-3 flex items-center gap-1.5 font-display text-sm font-semibold text-ink">
                <MessageCircle
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Comentários{commentCount > 0 ? ` (${commentCount})` : ''}
              </h4>

              {commentsStatus === 'loading' && (
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                </div>
              )}

              {commentsStatus === 'error' && (
                <ErrorFallback
                  title="Não foi possível carregar os comentários"
                  onRetry={() => openPostId && fetchComments(openPostId)}
                />
              )}

              {commentsStatus === 'success' && comments.length === 0 && (
                <EmptyState
                  icon={MessageCircle}
                  title="Nenhum comentário ainda"
                  description="Seja a primeira pessoa a comentar neste post."
                />
              )}

              {commentsStatus === 'success' && comments.length > 0 && (
                <ul className="flex flex-col gap-4">
                  {comments.map((comment) => (
                    <li
                      key={comment.id}
                      className="border-b border-border pb-3 last:border-b-0"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">
                          {comment.authorName}
                        </span>
                        <span className="font-mono text-xs text-muted">
                          {formatCommentDate(comment.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-ink">
                        {comment.content}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <form
              onSubmit={(event) => void handleSubmitComment(event)}
              className="mt-6 flex flex-col gap-3 border-t border-border pt-5"
            >
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium uppercase tracking-wide text-muted">
                  Seu nome
                </span>
                <Input
                  value={authorName}
                  onChange={(event) => setAuthorName(event.target.value)}
                  maxLength={120}
                  placeholder="Como podemos te chamar?"
                  required
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium uppercase tracking-wide text-muted">
                  Comentário
                </span>
                <Textarea
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  maxLength={2000}
                  placeholder="Compartilhe uma palavra..."
                  required
                />
              </label>

              {submitMessage ? (
                <p
                  className={
                    submitStatus === 'success'
                      ? 'text-sm text-sage'
                      : 'text-sm text-terracotta'
                  }
                  role="status"
                >
                  {submitMessage}
                </p>
              ) : null}

              <Button
                type="submit"
                variant="secondary"
                className="self-start px-4 py-2 text-sm"
                disabled={submitStatus === 'submitting'}
              >
                {submitStatus === 'submitting'
                  ? 'Enviando...'
                  : 'Enviar comentário'}
              </Button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
