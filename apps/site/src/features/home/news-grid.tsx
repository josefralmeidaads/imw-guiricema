import { EmptyState, ErrorFallback, Skeleton } from '@imw/ui-kit'
import { Newspaper } from 'lucide-react'
import type { MouseEvent as ReactMouseEvent } from 'react'

import { Reveal } from '../../components/reveal'
import { useApiResource } from '../../hooks/use-api-resource'
import { useReducedMotion } from '../../hooks/use-reduced-motion'
import { apiClient } from '../../lib/api-client'
import type { PostResponse } from '../../types/api'

async function fetchNews(): Promise<PostResponse[]> {
  const { data } = await apiClient.get<PostResponse[]>('/posts', {
    params: { type: 'news' },
  })
  return data
}

interface NewsCardProps {
  post: PostResponse
  delayMs: number
}

function NewsCard({ post, delayMs }: NewsCardProps) {
  const reducedMotion = useReducedMotion()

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

  return (
    <Reveal delayMs={delayMs}>
      <article
        className="news-card"
        style={{ transformStyle: 'preserve-3d' }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {post.coverImageUrl ? (
          <img
            src={post.coverImageUrl}
            alt={post.title}
            loading="lazy"
            className="h-40 w-full rounded-sm object-cover"
          />
        ) : (
          <div className="news-thumb relative h-40 overflow-hidden rounded-sm bg-gradient-to-br from-gold to-terracotta opacity-90" />
        )}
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
 * Grid de notícias — 3 colunas no desktop, 1 no mobile. Tilt 3D por card via
 * mousemove (não coverflow — esse fica reservado à agenda de eventos),
 * desligado quando `prefers-reduced-motion: reduce`.
 */
export default function NewsGrid() {
  const { status, data, refetch } = useApiResource(fetchNews, [])

  return (
    <section id="noticias" className="bg-white px-[6vw] py-[5.5rem]">
      <div className="mx-auto max-w-[1180px]">
        <Reveal className="mb-10">
          <span className="font-mono text-xs uppercase tracking-[0.12em] text-gold">
            Notícias
          </span>
          <h2 className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-medium text-ink">
            Últimas da comunidade
          </h2>
        </Reveal>

        {status === 'loading' && (
          <div className="grid grid-cols-3 gap-6 max-[760px]:grid-cols-1">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex flex-col gap-3">
                <Skeleton className="h-40 w-full rounded-sm" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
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

        {status === 'success' && (
          <div className="grid grid-cols-3 gap-6 max-[760px]:grid-cols-1">
            {data.map((post, index) => (
              <NewsCard key={post.id} post={post} delayMs={index * 100} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
