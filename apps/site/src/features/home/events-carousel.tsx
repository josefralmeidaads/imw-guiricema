import { EmptyState, ErrorFallback, Skeleton } from '@imw/ui-kit'
import { CalendarX, ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { Reveal } from '../../components/reveal'
import { useApiResource } from '../../hooks/use-api-resource'
import { useReducedMotion } from '../../hooks/use-reduced-motion'
import { apiClient } from '../../lib/api-client'
import { formatEventDate } from '../../lib/format-date'
import type { PostResponse } from '../../types/api'

async function fetchEvents(): Promise<PostResponse[]> {
  const { data } = await apiClient.get<PostResponse[]>('/posts', {
    params: { type: 'event' },
  })
  return data
}

/**
 * Coverflow 3D — cards giram/escalam/perdem opacidade conforme a distância
 * do centro do viewport do carousel (mesma lógica de `updateCoverflow` do
 * mockup). Adaptado para funcionar com 0, 1 ou N eventos: com 0 o estado
 * `empty` cobre a seção inteira; com 1 ou poucos, a fórmula de distância já
 * degrada bem sozinha (card único fica sempre "central", sem rotação).
 * Rotação é desligada por completo quando `prefers-reduced-motion: reduce`.
 */
export default function EventsCarousel() {
  const { status, data, refetch } = useApiResource(fetchEvents, [])
  const reducedMotion = useReducedMotion()
  const carouselRef = useRef<HTMLDivElement | null>(null)
  const cardRefs = useRef<Array<HTMLElement | null>>([])

  useEffect(() => {
    const carousel = carouselRef.current
    if (!carousel) return undefined

    function updateCoverflow() {
      if (!carousel) return
      const cards = cardRefs.current.filter(
        (el): el is HTMLElement => el !== null,
      )
      if (cards.length === 0) return

      if (reducedMotion) {
        cards.forEach((card) => {
          card.style.transform = ''
          card.style.opacity = ''
          card.style.zIndex = ''
        })
        return
      }

      const center = carousel.scrollLeft + carousel.clientWidth / 2
      cards.forEach((card) => {
        const cardCenter = card.offsetLeft + card.offsetWidth / 2
        const dist = (cardCenter - center) / carousel.clientWidth
        const rotate = Math.max(-26, Math.min(26, dist * 46))
        const scale = Math.max(0.84, 1 - Math.abs(dist) * 0.26)
        const opacity = Math.max(0.45, 1 - Math.abs(dist) * 0.55)
        card.style.transform = `rotateY(${-rotate}deg) scale(${scale})`
        card.style.opacity = String(opacity)
        card.style.zIndex = String(Math.round(100 - Math.abs(dist) * 10))
      })
    }

    let ticking = false
    function onScroll() {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        updateCoverflow()
        ticking = false
      })
    }

    updateCoverflow()
    carousel.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', updateCoverflow)
    return () => {
      carousel.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', updateCoverflow)
    }
  }, [data, reducedMotion])

  function scrollCarousel(direction: 1 | -1) {
    carouselRef.current?.scrollBy({
      left: direction * 300,
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }

  return (
    <section
      id="eventos"
      className="mx-auto max-w-[1180px] px-[6vw] py-[5.5rem]"
    >
      <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.12em] text-gold">
            Agenda
          </span>
          <h2 className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-medium text-ink">
            Próximos eventos
          </h2>
        </div>
      </Reveal>

      {status === 'loading' && (
        <div className="flex gap-6 overflow-hidden px-[10vw] py-8 max-[760px]:px-[4vw]">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton
              key={index}
              className="h-72 w-[280px] flex-shrink-0 rounded-md"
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
        <EmptyState
          icon={CalendarX}
          title="Nenhum evento agendado no momento"
          description="Volte em breve para conferir a próxima programação da igreja."
        />
      )}

      {status === 'success' && (
        <Reveal className="relative">
          <div
            ref={carouselRef}
            className="carousel-track flex gap-6 overflow-x-auto px-[22vw] py-9 max-[760px]:px-[8vw]"
            style={{ scrollSnapType: 'x mandatory', perspective: '1600px' }}
          >
            {data.map((post, index) => (
              <article
                key={post.id}
                ref={(el) => {
                  cardRefs.current[index] = el
                }}
                className="event-card relative flex-shrink-0 basis-[280px] overflow-hidden rounded-md border border-ink/10 bg-white shadow-sm"
                style={{ scrollSnapAlign: 'center' }}
              >
                <div
                  className="event-cover relative h-[150px] overflow-hidden bg-gradient-to-br from-sage to-ink-soft bg-cover bg-center"
                  style={
                    post.coverImageUrl
                      ? { backgroundImage: `url(${post.coverImageUrl})` }
                      : undefined
                  }
                >
                  {post.eventDate ? (
                    <span className="absolute -bottom-[0.9rem] left-[0.9rem] rounded-sm bg-terracotta px-[0.65rem] py-[0.45rem] text-center font-mono text-[0.78rem] text-white">
                      {formatEventDate(post.eventDate)}
                    </span>
                  ) : null}
                </div>
                <div className="px-[1.1rem] pb-[1.3rem] pt-[1.6rem]">
                  <h3 className="mb-1.5 font-display text-[1.1rem] font-medium text-ink">
                    {post.title}
                  </h3>
                  <p className="text-[0.88rem] leading-relaxed text-[#5B6072]">
                    {post.description}
                  </p>
                  {post.eventLocation ? (
                    <span className="mt-3 flex items-center gap-1 font-mono text-[0.74rem] text-sage">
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
            ))}
          </div>
          <div className="mt-1 flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Evento anterior"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-ink/20 transition-colors hover:bg-ink hover:text-parchment"
            >
              <ChevronLeft
                className="h-4 w-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Próximo evento"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-ink/20 transition-colors hover:bg-ink hover:text-parchment"
            >
              <ChevronRight
                className="h-4 w-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          </div>
        </Reveal>
      )}
    </section>
  )
}
