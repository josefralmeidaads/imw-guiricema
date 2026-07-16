import type { PostEventCategory } from '@imw/shared'
import { EmptyState, ErrorFallback, Skeleton } from '@imw/ui-kit'
import { ArrowRight, CalendarX, MapPin } from 'lucide-react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useMemo } from 'react'

import { Reveal } from '../../components/reveal'
import { useApiResource } from '../../hooks/use-api-resource'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { trackClick } from '../../lib/analytics'
import { apiClient } from '../../lib/api-client'
import { formatEventDateParts } from '../../lib/format-date'
import { usePostModalStore } from '../../store/post-modal.store'
import type { PostResponse } from '../../types/api'

// Espelha EVENT_CATEGORY_OPTIONS em
// apps/admin/src/modules/content/components/post-form-sheet.tsx — só rótulo
// de exibição, sem ícone (a categoria não carrega identidade visual própria
// aqui, é um tag neutro ao lado do local).
const EVENT_CATEGORY_LABEL: Record<PostEventCategory, string> = {
  culto: 'Culto',
  encontro: 'Encontro',
  conferencia: 'Conferência',
  bazar: 'Bazar',
  'escola-biblica': 'Escola bíblica',
  outro: 'Outro',
}

/**
 * `<article>` não é nativamente focável/acionável por teclado — cada linha
 * abre o modal de curtir/comentar no clique (ver
 * specs/post-engagement-site-ui.md), então precisa de `role="button"` +
 * `tabIndex` + Enter/Espaço equivalendo ao clique.
 */
function handleRowKeyDown(
  event: ReactKeyboardEvent<HTMLElement>,
  onActivate: () => void,
) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    onActivate()
  }
}

async function fetchEvents(): Promise<PostResponse[]> {
  const { data } = await apiClient.get<PostResponse[]>('/posts', {
    params: { type: 'event' },
  })
  return data
}

function EventRow({ post, delayMs }: { post: PostResponse; delayMs: number }) {
  const tiltRef = useTiltCard<HTMLDivElement>()
  const openPost = usePostModalStore((state) => state.openPost)

  function handleActivate() {
    trackClick('event-card')
    openPost(post.id)
  }

  return (
    <Reveal delayMs={delayMs}>
      <article
        ref={tiltRef}
        className="event glass tilt-card"
        role="button"
        tabIndex={0}
        onClick={handleActivate}
        onKeyDown={(event) => handleRowKeyDown(event, handleActivate)}
      >
        <div className="date text-ink">
          {post.eventDate ? (
            <>
              {formatEventDateParts(post.eventDate).day}
              <small>{formatEventDateParts(post.eventDate).month}</small>
            </>
          ) : (
            <small>A definir</small>
          )}
        </div>
        <div>
          <h3 className="text-ink">{post.title}</h3>
          <p>{post.description}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {post.eventCategory ? (
            <span className="tag">
              {EVENT_CATEGORY_LABEL[post.eventCategory]}
            </span>
          ) : null}
          {post.eventLocation ? (
            <span className="tag inline-flex items-center gap-1.5">
              <MapPin
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {post.eventLocation}
            </span>
          ) : null}
        </div>
      </article>
    </Reveal>
  )
}

/**
 * Agenda — lista de linhas "glass" (ver `.event` em src/index.css),
 * substituindo o coverflow 3D anterior pela linguagem visual do mockup.
 * Dados reais via `/posts?type=event` (preservados, só o visual mudou) —
 * ordenados por data mais próxima primeiro, eventos sem data no final.
 */
export default function EventsCarousel() {
  const { status, data, refetch } = useApiResource(fetchEvents, [])

  const sorted = useMemo(() => {
    return [...data].sort((a, b) => {
      const at = a.eventDate
        ? new Date(a.eventDate).getTime()
        : Number.POSITIVE_INFINITY
      const bt = b.eventDate
        ? new Date(b.eventDate).getTime()
        : Number.POSITIVE_INFINITY
      return at - bt
    })
  }, [data])

  return (
    <section className="section" id="eventos">
      <div className="container">
        <Reveal>
          <span className="eyebrow">Agenda</span>
          <h2 className="section-title text-ink">
            Momentos para celebrar, aprender e servir.
          </h2>
        </Reveal>

        {status === 'loading' && (
          <div className="mt-12 flex flex-col gap-[18px]">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton
                key={index}
                className="h-[110px] w-full rounded-[24px]"
              />
            ))}
          </div>
        )}

        {status === 'error' && (
          <ErrorFallback
            onRetry={refetch}
            title="Não foi possível carregar os eventos"
          />
        )}

        {status === 'empty' && (
          <div className="fallback-card mt-12">
            <EmptyState
              icon={CalendarX}
              title="Nenhum evento publicado"
              description="Quando novos encontros forem cadastrados, eles aparecerão aqui automaticamente."
              action={
                <a href="#cultos" className="fallback-action">
                  Conheça nossos cultos
                  <ArrowRight
                    className="h-4 w-4"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </a>
              }
            />
          </div>
        )}

        {status === 'success' && (
          <div className="events">
            {sorted.map((post, index) => (
              <EventRow key={post.id} post={post} delayMs={index * 70} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
