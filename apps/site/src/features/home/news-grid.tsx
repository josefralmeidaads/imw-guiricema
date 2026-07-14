import { EmptyState, ErrorFallback, Skeleton } from '@imw/ui-kit'
import { Church, Newspaper } from 'lucide-react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from 'react'

import { Reveal } from '../../components/reveal'
import { useApiResource } from '../../hooks/use-api-resource'
import { useReducedMotion } from '../../hooks/use-reduced-motion'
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
 * Placeholder visual quando o post não tem `coverImageUrl` — evoca o motivo
 * de arco/vitral do hero (ver apps/site/CLAUDE.md) em vez de um bloco de
 * gradiente vazio, para não parecer "imagem quebrada".
 */
function NewsPlaceholder({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="relative h-full w-full overflow-hidden bg-gradient-to-br from-ink via-ink-soft to-terracotta"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full opacity-25"
        fill="none"
      >
        <path
          d="M20 200 V90 A80 80 0 0 1 180 90 V200"
          stroke="#D9A441"
          strokeWidth={2}
        />
        <path
          d="M50 200 V100 A50 50 0 0 1 150 100 V200"
          stroke="#F7F1E3"
          strokeWidth={1.2}
          opacity={0.6}
        />
      </svg>
      <Church
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-gold/70 ${compact ? 'h-8 w-8' : 'h-12 w-12'}`}
        strokeWidth={1.75}
      />
    </div>
  )
}

interface FeaturedNewsCardProps {
  post: PostResponse
}

/** Primeira notícia da lista — card maior, editorial, sem tilt 3D (fica reservado aos cards secundários). */
function FeaturedNewsCard({ post }: FeaturedNewsCardProps) {
  const openPost = usePostModalStore((state) => state.openPost)

  function handleActivate() {
    trackClick('news-card-featured')
    openPost(post.id)
  }

  return (
    <Reveal>
      <article
        className="group grid overflow-hidden rounded-xl border border-ink/10 bg-white shadow-[0_24px_54px_-28px_rgba(27,37,64,0.5)] md:grid-cols-2"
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
          <span className="font-mono text-xs uppercase tracking-[0.12em] text-terracotta">
            Destaque
          </span>
          <h3 className="font-display text-[1.55rem] font-medium leading-tight text-ink">
            {post.title}
          </h3>
          <p className="text-[0.95rem] leading-relaxed text-[#5B6072]">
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
  const reducedMotion = useReducedMotion()
  const openPost = usePostModalStore((state) => state.openPost)

  function handleMouseMove(event: ReactMouseEvent<HTMLElement>) {
    if (reducedMotion) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - 0.5
    const y = (event.clientY - rect.top) / rect.height - 0.5
    event.currentTarget.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateY(-4px) scale(1.03)`
  }

  function handleMouseLeave(event: ReactMouseEvent<HTMLElement>) {
    event.currentTarget.style.transform = ''
  }

  function handleActivate() {
    trackClick('news-card')
    openPost(post.id)
  }

  return (
    <Reveal delayMs={delayMs}>
      <article
        className="news-card overflow-hidden rounded-lg border border-ink/10 bg-white p-4 shadow-[0_14px_30px_-22px_rgba(27,37,64,0.4)] transition-shadow duration-300 hover:shadow-[0_18px_36px_-18px_rgba(27,37,64,0.5)]"
        style={{ transformStyle: 'preserve-3d' }}
        role="button"
        tabIndex={0}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleActivate}
        onKeyDown={(event) => handleCardKeyDown(event, handleActivate)}
      >
        <div className="h-40 w-full overflow-hidden rounded-md">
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
        <h3 className="mb-1.5 mt-3.5 font-display text-[1.05rem] font-medium text-ink">
          {post.title}
        </h3>
        <p className="text-[0.86rem] leading-relaxed text-[#5B6072]">
          {post.description}
        </p>
      </article>
    </Reveal>
  )
}

/**
 * Grid editorial de notícias — primeira matéria em destaque maior (imagem +
 * texto lado a lado), demais em grid de 3 colunas no desktop / 1 no mobile.
 * Tilt 3D por card via mousemove só nos cards secundários (não coverflow —
 * esse fica reservado à agenda de eventos), desligado quando
 * `prefers-reduced-motion: reduce`.
 */
export default function NewsGrid() {
  const { status, data, refetch } = useApiResource(fetchNews, [])
  const [featured, ...rest] = data

  return (
    <section id="noticias" className="bg-white px-[6vw] py-[5.5rem]">
      <div className="mx-auto max-w-[1180px]">
        <Reveal className="mb-10 max-w-[60ch]">
          <span className="font-mono text-xs uppercase tracking-[0.12em] text-gold">
            Notícias
          </span>
          <h2 className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-medium text-ink">
            Últimas da comunidade
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5B6072]">
            Novidades, avisos e histórias da vida da igreja em Guiricema.
          </p>
        </Reveal>

        {status === 'loading' && (
          <div className="flex flex-col gap-8">
            <Skeleton className="h-72 w-full rounded-xl" />
            <div className="grid grid-cols-3 gap-6 max-[760px]:grid-cols-1">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex flex-col gap-3">
                  <Skeleton className="h-40 w-full rounded-md" />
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
          <EmptyState
            icon={Newspaper}
            title="Nenhuma notícia publicada ainda"
            description="Assim que a igreja publicar novidades, elas aparecem aqui."
          />
        )}

        {status === 'success' && featured && (
          <div className="flex flex-col gap-8">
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
