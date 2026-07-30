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
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react'

import type { UsePostsResult } from '../hooks/use-posts'
import { useContentUiStore } from '../store'
import { PostEventCategoryBadge, PostStatusBadge } from './post-badges'

const ICON_BUTTON_CLASS = 'h-7 w-7 rounded-md shadow-sm hover:shadow-md'

function formatEventDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

function AgendaThumbnail({ url }: { url: string | null }) {
  if (url) {
    return (
      <img
        src={url}
        alt=""
        className="h-10 w-10 flex-shrink-0 rounded-md object-cover"
      />
    )
  }
  return (
    <div
      className="h-10 w-10 flex-shrink-0 rounded-md bg-gradient-to-br from-info/70 to-ink/40"
      aria-hidden="true"
    />
  )
}

function AgendaTableSkeleton() {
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
            <Skeleton className="h-4 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-24" />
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

interface AgendaSectionProps {
  posts: UsePostsResult
}

/**
 * Seção "Agenda" — só `type: 'event'`, separada de Notícias (ver
 * specs/site-v2-content-expansion.md, Fase 3). Ganhou uma coluna própria de
 * Categoria (culto/encontro/conferência/bazar/escola-bíblica/outro) — antes
 * o cadastro de evento vivia dentro da mesma tabela/formulário de notícia,
 * sem nenhuma classificação além de "é um evento".
 */
export function AgendaSection({ posts }: AgendaSectionProps) {
  const openCreatePost = useContentUiStore((state) => state.openCreatePost)
  const openEditPost = useContentUiStore((state) => state.openEditPost)
  const postToDelete = useContentUiStore((state) => state.postToDelete)
  const requestDeletePost = useContentUiStore(
    (state) => state.requestDeletePost,
  )
  const cancelDeletePost = useContentUiStore((state) => state.cancelDeletePost)

  const events = posts.posts
    .filter((post) => post.type === 'event')
    .sort((a, b) => {
      if (!a.eventDate) return 1
      if (!b.eventDate) return -1
      return new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime()
    })

  const handleConfirmDelete = async (): Promise<void> => {
    if (!postToDelete) return
    try {
      await posts.deletePost(postToDelete)
    } finally {
      cancelDeletePost()
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Agenda</h2>
          <p className="text-sm text-muted">
            Cadastre os eventos exibidos na agenda do site público.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => openCreatePost('event')}
          className="h-10 rounded-lg px-4 py-0 shadow-sm"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          Novo evento
        </Button>
      </div>

      <Card>
        {posts.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar a agenda"
            description="Ocorreu um erro ao buscar os eventos. Tente novamente."
            onRetry={posts.reload}
          />
        ) : posts.status === 'success' && events.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="Nenhum evento cadastrado ainda"
            description="Crie o primeiro evento para que apareça na agenda do site público."
            action={
              <Button type="button" onClick={() => openCreatePost('event')}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                Criar primeiro evento
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Evento</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Local</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                {posts.status === 'loading' ? (
                  <AgendaTableSkeleton />
                ) : (
                  <TableBody>
                    {events.map((post) => (
                      <TableRow key={post.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <AgendaThumbnail url={post.coverImageUrl} />
                            <span className="font-medium text-ink">
                              {post.title}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {post.eventCategory ? (
                            <PostEventCategoryBadge
                              category={post.eventCategory}
                            />
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell className="text-muted">
                          {formatEventDate(post.eventDate)}
                        </TableCell>
                        <TableCell className="text-muted">
                          {post.eventLocation ?? '—'}
                        </TableCell>
                        <TableCell>
                          <PostStatusBadge status={post.status} />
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
                : events.map((post) => (
                    <div
                      key={post.id}
                      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <AgendaThumbnail url={post.coverImageUrl} />
                        <span className="min-w-0 flex-1 truncate font-medium text-ink">
                          {post.title}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {post.eventCategory ? (
                          <PostEventCategoryBadge
                            category={post.eventCategory}
                          />
                        ) : null}
                        <PostStatusBadge status={post.status} />
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                        <div className="flex flex-col">
                          <span className="text-xs text-muted">Data</span>
                          <span className="text-ink">
                            {formatEventDate(post.eventDate)}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs text-muted">Local</span>
                          <span className="text-ink">
                            {post.eventLocation ?? '—'}
                          </span>
                        </div>
                      </div>
                      <div className="flex justify-end gap-1.5 border-t border-border pt-2">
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
                  ))}
            </div>
          </>
        )}
      </Card>

      <AlertDialog
        open={postToDelete !== null && postToDelete.type === 'event'}
        onOpenChange={(open) => {
          if (!open) cancelDeletePost()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir evento?</AlertDialogTitle>
            <AlertDialogDescription>
              {postToDelete
                ? `"${postToDelete.title}" será removido da agenda e do site público. A exclusão pode ser revertida entrando em contato com o suporte técnico.`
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
