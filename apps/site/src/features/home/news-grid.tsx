import { EmptyState, ErrorFallback, Skeleton } from '@imw/ui-kit'
import { Church, Newspaper } from 'lucide-react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'

import { Reveal } from '../../components/reveal'
import { useApiResource } from '../../hooks/use-api-resource'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { trackClick } from '../../lib/analytics'
import { apiClient } from '../../lib/api-client'
import { usePostModalStore } from '../../store/post-modal.store'
import type { PostResponse } from '../../types/api'

/**
 * `<article>` não é nativamente focável/acionável por teclado — cada card
 * abre o modal de curtir/comentar no clique (ver
 * specs/post-engagement-site-ui.md), então precisa de `role="button"` +
 * `tabIndex` + Enter/Espaço equivalendo ao clique.
 */
function handleCardKeyDown(
  event: ReactKeyboardEvent<HTMLElement>,
  onActivate: () => void,
) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    onActivate()
  }
}

async function fetchNews(): Promise<PostResponse[]> {
  const { data } = await apiClient.get<PostResponse[]>('/posts', {
    params: { type: 'news' },
  })
  return data
}

/**
 * Placeholder visual quando o post não tem `coverImageUrl` — recalibrado
 * pra paleta azul/dourado do mockup (o motivo de arco/vitral da direção
 * editorial anterior foi retirado nesta reconstrução).
 */
function NewsPlaceholder({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[radial-gradient(circle_at_20%_15%,rgba(124,183,255,.28),transparent_50%),radial-gradient(circle_at_85%_85%,rgba(247,201,107,.22),transparent_45%),linear-gradient(160deg,#0b1326,#050914)]"
      aria-hidden="true"
    >
      <Church
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-gold/50 ${compact ? 'h-8 w-8' : 'h-12 w-12'}`}
        strokeWidth={1.5}
      />
    </div>
  )
}

interface FeaturedNewsCardProps {
  post: PostResponse
}

function FeaturedNewsCard({ post }: FeaturedNewsCardProps) {
  const openPost = usePostModalStore((state) => state.openPost)
  const tiltRef = useTiltCard<HTMLDivElement>()

  function handleActivate() {
    trackClick('news-card-featured')
    openPost(post.id)
  }

  return (
    <Reveal>
      <article
        ref={tiltRef}
        className="glass tilt-card group grid overflow-hidden rounded-[28px] md:grid-cols-2"
        role="button"
        tabIndex={0}
        onClick={handleActivate}
        onKeyDown={(event) => handleCardKeyDown(event, handleActivate)}
      >
        <div className="relative h-64 overflow-hidden md:h-full">
          {post.coverImageUrl ? (
            <img
              src={post.coverImageUrl}
              alt={post.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          ) : (
            <NewsPlaceholder />
          )}
        </div>
        <div className="flex flex-col justify-center gap-3 px-7 py-8 sm:px-9 sm:py-10">
          <span className="eyebrow">Destaque</span>
          <h3 className="text-[1.55rem] font-semibold leading-tight tracking-[-0.02em] text-ink">
            {post.title}
          </h3>
          <p className="text-[0.95rem] leading-relaxed text-muted">
            {post.description}
          </p>
        </div>
      </article>
    </Reveal>
  )
}

interface NewsCardProps {
  post: PostResponse
  delayMs: number
}

function NewsCard({ post, delayMs }: NewsCardProps) {
  const tiltRef = useTiltCard<HTMLDivElement>()
  const openPost = usePostModalStore((state) => state.openPost)

  function handleActivate() {
    trackClick('news-card')
    openPost(post.id)
  }

  return (
    <Reveal delayMs={delayMs}>
      <article
        ref={tiltRef}
        className="glass tilt-card overflow-hidden rounded-2xl p-4"
        role="button"
        tabIndex={0}
        onClick={handleActivate}
        onKeyDown={(event) => handleCardKeyDown(event, handleActivate)}
      >
        <div className="h-40 w-full overflow-hidden rounded-xl">
          {post.coverImageUrl ? (
            <img
              src={post.coverImageUrl}
              alt={post.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <NewsPlaceholder compact />
          )}
        </div>
        <h3 className="mb-1.5 mt-3.5 text-[1.05rem] font-semibold tracking-[-0.01em] text-ink">
          {post.title}
        </h3>
        <p className="text-[0.86rem] leading-relaxed text-muted">
          {post.description}
        </p>
      </article>
    </Reveal>
  )
}

/**
 * Notícias — primeira matéria em destaque maior, demais em grid de 3
 * colunas no desktop / 1 no mobile, reskin pra paleta glass/gold/blue do
 * mockup (seção não existe no mockup, preservada por ter dado real — ver
 * specs/site-mockup-fidelity-redesign.md).
 */
/**
 * Destaque é editorial (`Post.featured`, ver specs/site-v2-content-expansion.md,
 * Fase 1) — cai pra notícia mais recente só se nenhuma estiver marcada, pra
 * nunca ficar sem card grande mesmo antes de a equipe escolher um destaque.
 */
function splitFeatured(
  posts: PostResponse[],
): [PostResponse | undefined, PostResponse[]] {
  const curated = posts.find((post) => post.featured)
  if (!curated) {
    const [mostRecent, ...rest] = posts
    return [mostRecent, rest]
  }
  return [curated, posts.filter((post) => post.id !== curated.id)]
}

export default function NewsGrid() {
  const { status, data, refetch } = useApiResource(fetchNews, [])
  const [featured, rest] = splitFeatured(data)

  return (
    <section className="section" id="noticias">
      <div className="container">
        <Reveal className="max-w-[60ch]">
          <span className="eyebrow">Notícias</span>
          <h2 className="section-title text-ink">Últimas da comunidade</h2>
          <p className="section-copy">
            Novidades, avisos e histórias da vida da igreja em Guiricema.
          </p>
        </Reveal>

        {status === 'loading' && (
          <div className="mt-12 flex flex-col gap-8">
            <Skeleton className="h-72 w-full rounded-[28px]" />
            <div className="grid grid-cols-3 gap-6 max-[760px]:grid-cols-1">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex flex-col gap-3">
                  <Skeleton className="h-40 w-full rounded-xl" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ))}
            </div>
          </div>
        )}

        {status === 'error' && (
          <ErrorFallback
            onRetry={refetch}
            title="Não foi possível carregar as notícias"
          />
        )}

        {status === 'empty' && (
          <div className="fallback-card mt-12">
            <EmptyState
              icon={Newspaper}
              title="Nenhuma notícia publicada ainda"
              description="Assim que a igreja publicar novidades, elas aparecem aqui."
            />
          </div>
        )}

        {status === 'success' && featured && (
          <div className="mt-12 flex flex-col gap-8">
            <FeaturedNewsCard post={featured} />
            {rest.length > 0 ? (
              <div className="grid grid-cols-3 gap-6 max-[760px]:grid-cols-1">
                {rest.map((post, index) => (
                  <NewsCard key={post.id} post={post} delayMs={index * 100} />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  )
}
