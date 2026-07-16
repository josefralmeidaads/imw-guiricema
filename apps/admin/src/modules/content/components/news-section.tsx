import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  EmptyState,
  ErrorFallback,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@imw/ui-kit'
import { FileText, Pencil, Plus, Star, Trash2 } from 'lucide-react'

import type { UsePostsResult } from '../hooks/use-posts'
import { useContentUiStore } from '../store'
import type { PostDto } from '../types'
import { PostStatusBadge } from './post-badges'

const ICON_BUTTON_CLASS = 'h-7 w-7 rounded-md shadow-sm hover:shadow-md'

function ContentThumbnail({ url, alt }: { url: string | null; alt: string }) {
  if (url) {
    return (
      <img
        src={url}
        alt={alt}
        className="h-10 w-10 flex-shrink-0 rounded-md object-cover"
      />
    )
  }
  return (
    <div
      className="h-10 w-10 flex-shrink-0 rounded-md bg-gradient-to-br from-warning/70 to-danger/50"
      aria-hidden="true"
    />
  )
}

interface FeaturedToggleButtonProps {
  post: PostDto
  onToggle: (post: PostDto) => void
}

/** No máximo uma notícia destacada por vez: ligar o Star aqui desliga
 * qualquer outra automaticamente (regra aplicada no backend,
 * UpdatePostUseCase) — ver specs/site-v2-content-expansion.md, Fase 1. */
function FeaturedToggleButton({ post, onToggle }: FeaturedToggleButtonProps) {
  return (
    <Button
      type="button"
      variant={post.featured ? 'primary' : 'outline'}
      size="icon"
      onClick={() => onToggle(post)}
      aria-label={
        post.featured
          ? `Remover destaque de ${post.title}`
          : `Destacar ${post.title}`
      }
      aria-pressed={post.featured}
      className={ICON_BUTTON_CLASS}
    >
      <Star
        size={18}
        strokeWidth={1.75}
        fill={post.featured ? 'currentColor' : 'none'}
        aria-hidden="true"
      />
    </Button>
  )
}

function NewsTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 3 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          <TableCell>
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-md" />
              <Skeleton className="h-4 w-40" />
            </div>
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-8 w-8 rounded-md" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto h-4 w-14" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

interface NoticiasSectionProps {
  posts: UsePostsResult
}

/**
 * Seção "Notícias" — só `type: 'news'`, separada da Agenda (ver
 * specs/site-v2-content-expansion.md, Fase 3). Antes era uma tabela única
 * com notícia e evento misturados por um seletor "Tipo de conteúdo" dentro
 * do formulário; agora cada seção já sabe seu tipo e o formulário
 * (`PostFormSheet`, compartilhado com `AgendaSection`) nem mostra esse
 * seletor.
 */
export function NoticiasSection({ posts }: NoticiasSectionProps) {
  const openCreatePost = useContentUiStore((state) => state.openCreatePost)
  const openEditPost = useContentUiStore((state) => state.openEditPost)
  const postToDelete = useContentUiStore((state) => state.postToDelete)
  const requestDeletePost = useContentUiStore(
    (state) => state.requestDeletePost,
  )
  const cancelDeletePost = useContentUiStore((state) => state.cancelDeletePost)

  const news = posts.posts.filter((post) => post.type === 'news')

  const handleConfirmDelete = async (): Promise<void> => {
    if (!postToDelete) return
    try {
      await posts.deletePost(postToDelete)
    } finally {
      cancelDeletePost()
    }
  }

  const handleToggleFeatured = (post: PostDto): void => {
    void posts.updatePost(post.id, { featured: !post.featured })
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Notícias</h2>
          <p className="text-sm text-muted">
            Crie, edite e publique notícias exibidas no site público.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => openCreatePost('news')}
          className="h-10 rounded-lg px-4 py-0 shadow-sm"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          Nova notícia
        </Button>
      </div>

      <Card>
        {posts.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar as notícias"
            description="Ocorreu um erro ao buscar as notícias. Tente novamente."
            onRetry={posts.reload}
          />
        ) : posts.status === 'success' && news.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Nenhuma notícia publicada ainda"
            description="Crie a primeira notícia para que apareça aqui e no site público."
            action={
              <Button type="button" onClick={() => openCreatePost('news')}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                Criar primeira notícia
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Notícia</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Destaque</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                {posts.status === 'loading' ? (
                  <NewsTableSkeleton />
                ) : (
                  <TableBody>
                    {news.map((post) => (
                      <TableRow key={post.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <ContentThumbnail url={post.coverImageUrl} alt="" />
                            <span className="font-medium text-ink">
                              {post.title}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <PostStatusBadge status={post.status} />
                        </TableCell>
                        <TableCell>
                          <FeaturedToggleButton
                            post={post}
                            onToggle={handleToggleFeatured}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => openEditPost(post)}
                              aria-label={`Editar ${post.title}`}
                              className={ICON_BUTTON_CLASS}
                            >
                              <Pencil
                                size={18}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              onClick={() => requestDeletePost(post)}
                              aria-label={`Excluir ${post.title}`}
                              className={ICON_BUTTON_CLASS}
                            >
                              <Trash2
                                size={18}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                )}
              </Table>
            </div>

            <div className="flex flex-col gap-3 p-4 md:hidden">
              {posts.status === 'loading'
                ? Array.from({ length: 3 }).map((_, index) => (
                    // eslint-disable-next-line react/no-array-index-key -- cards de skeleton não têm identidade própria
                    <div
                      key={index}
                      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-10 w-10 rounded-md" />
                        <Skeleton className="h-4 w-40" />
                      </div>
                    </div>
                  ))
                : news.map((post) => (
                    <div
                      key={post.id}
                      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <ContentThumbnail url={post.coverImageUrl} alt="" />
                        <span className="min-w-0 flex-1 truncate font-medium text-ink">
                          {post.title}
                        </span>
                      </div>
                      <PostStatusBadge status={post.status} />
                      <div className="flex items-center justify-between border-t border-border pt-2">
                        <FeaturedToggleButton
                          post={post}
                          onToggle={handleToggleFeatured}
                        />
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => openEditPost(post)}
                            aria-label={`Editar ${post.title}`}
                            className={ICON_BUTTON_CLASS}
                          >
                            <Pencil
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            onClick={() => requestDeletePost(post)}
                            aria-label={`Excluir ${post.title}`}
                            className={ICON_BUTTON_CLASS}
                          >
                            <Trash2
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
            </div>
          </>
        )}
      </Card>

      <AlertDialog
        open={postToDelete !== null && postToDelete.type === 'news'}
        onOpenChange={(open) => {
          if (!open) cancelDeletePost()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir notícia?</AlertDialogTitle>
            <AlertDialogDescription>
              {postToDelete
                ? `"${postToDelete.title}" será removida da listagem e do site público. A exclusão pode ser revertida entrando em contato com o suporte técnico.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmDelete()}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
