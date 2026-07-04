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
  Tabs,
  TabsList,
  TabsTrigger,
} from '@imw/ui-kit'
import { FileText, Pencil, Plus, Trash2 } from 'lucide-react'

import type { UsePostsResult } from '../hooks/use-posts'
import { type PostsTab, useContentUiStore } from '../store'
import type { PostDto } from '../types'
import { PostStatusBadge, PostTypeBadge } from './post-badges'
import { PostFormSheet } from './post-form-sheet'

const TABS: { value: PostsTab; label: string }[] = [
  { value: 'all', label: 'Todos os posts' },
  { value: 'event', label: 'Eventos' },
  { value: 'news', label: 'Notícias' },
  { value: 'draft', label: 'Rascunhos' },
]

function formatEventDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
}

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

function filterPosts(posts: PostDto[], tab: PostsTab): PostDto[] {
  if (tab === 'all') return posts
  if (tab === 'draft') return posts.filter((post) => post.status === 'draft')
  return posts.filter((post) => post.type === tab)
}

function PostsTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 4 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          <TableCell>
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-md" />
              <Skeleton className="h-4 w-40" />
            </div>
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-16" />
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
            <Skeleton className="ml-auto h-4 w-14" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

interface PostsSectionProps {
  posts: UsePostsResult
}

/** Seção "Notícias & Eventos" — tabela + tabs client-side + Sheet de formulário + AlertDialog de exclusão. */
export function PostsSection({ posts }: PostsSectionProps) {
  const postsTab = useContentUiStore((state) => state.postsTab)
  const setPostsTab = useContentUiStore((state) => state.setPostsTab)
  const openCreatePost = useContentUiStore((state) => state.openCreatePost)
  const openEditPost = useContentUiStore((state) => state.openEditPost)
  const postToDelete = useContentUiStore((state) => state.postToDelete)
  const requestDeletePost = useContentUiStore(
    (state) => state.requestDeletePost,
  )
  const cancelDeletePost = useContentUiStore((state) => state.cancelDeletePost)

  const filteredPosts = filterPosts(posts.posts, postsTab)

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
          <h2 className="text-lg font-semibold text-ink">
            Notícias &amp; Eventos
          </h2>
          <p className="text-sm text-muted">
            Crie, edite e publique conteúdo exibido no site público.
          </p>
        </div>
        <Button type="button" onClick={openCreatePost}>
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          Novo post
        </Button>
      </div>

      <Tabs
        value={postsTab}
        onValueChange={(value) => setPostsTab(value as PostsTab)}
      >
        <TabsList>
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Card>
        {posts.status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar os posts"
            description="Ocorreu um erro ao buscar os posts e eventos. Tente novamente."
            onRetry={posts.reload}
          />
        ) : posts.status === 'success' && posts.posts.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Nenhum conteúdo publicado ainda"
            description="Crie o primeiro post ou evento para que apareça aqui e no site público."
            action={
              <Button type="button" onClick={openCreatePost}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                Criar primeiro post
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Conteúdo</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Local</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            {posts.status === 'loading' ? (
              <PostsTableSkeleton />
            ) : (
              <TableBody>
                {filteredPosts.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-sm text-muted"
                    >
                      Nenhum item nesta aba.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPosts.map((post) => (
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
                        <PostTypeBadge type={post.type} />
                      </TableCell>
                      <TableCell>
                        <PostStatusBadge status={post.status} />
                      </TableCell>
                      <TableCell className="text-muted">
                        {formatEventDate(post.eventDate)}
                      </TableCell>
                      <TableCell className="text-muted">
                        {post.eventLocation ?? '—'}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditPost(post)}
                            aria-label={`Editar ${post.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-sm border border-border text-ink transition-colors hover:bg-subtle"
                          >
                            <Pencil
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDeletePost(post)}
                            aria-label={`Excluir ${post.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-sm border border-border text-ink transition-colors hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                          >
                            <Trash2
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            )}
          </Table>
        )}
      </Card>

      <PostFormSheet
        createPost={posts.createPost}
        updatePost={posts.updatePost}
        publishPost={posts.publishPost}
      />

      <AlertDialog
        open={postToDelete !== null}
        onOpenChange={(open) => {
          if (!open) cancelDeletePost()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir post?</AlertDialogTitle>
            <AlertDialogDescription>
              {postToDelete
                ? `"${postToDelete.title}" será removido da listagem e do site público. A exclusão pode ser revertida entrando em contato com o suporte técnico.`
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
