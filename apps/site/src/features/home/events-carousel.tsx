import { EmptyState, ErrorFallback, Skeleton } from '@imw/ui-kit'
import {
  CalendarCheck,
  CalendarX,
  ChevronLeft,
  ChevronRight,
  MapPin,
} from 'lucide-react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useEffect, useMemo, useRef } from 'react'

import { Reveal } from '../../components/reveal'
import { useApiResource } from '../../hooks/use-api-resource'
import { useReducedMotion } from '../../hooks/use-reduced-motion'
import { trackClick } from '../../lib/analytics'
import { apiClient } from '../../lib/api-client'
import { formatEventDate, formatEventDateParts } from '../../lib/format-date'
import { usePostModalStore } from '../../store/post-modal.store'
import type { PostResponse } from '../../types/api'

/**
 * `<article>`/`<div>` de card não são nativamente focáveis/acionáveis por
 * teclado — cada card abre o modal de curtir/comentar no clique (ver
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
  const openPost = usePostModalStore((state) => state.openPost)
  const carouselRef = useRef<HTMLDivElement | null>(null)
  const cardRefs = useRef<Array<HTMLElement | null>>([])

  // Destaque do "próximo evento": a API devolve eventos ordenados por
  // createdAt (não por data), então a escolha de qual é o próximo é lógica
  // de apresentação pura, aplicada sobre os dados já carregados — não altera
  // contrato nem faz chamada extra. Prioriza o evento futuro mais próximo;
  // se nenhum tiver data futura (ou data nula), cai no primeiro da lista.
  const { featured, rest } = useMemo(() => {
    if (data.length === 0) {
      return {
        featured: null as PostResponse | null,
        rest: [] as PostResponse[],
      }
    }
    // Comparação em UTC (não hora local) pelo mesmo motivo de
    // `formatEventDate`: `eventDate` é uma data "pura" (sem hora
    // significativa), então usar o fuso local do navegador para decidir
    // "já passou?" poderia empurrar o evento de hoje para ontem/amanhã.
    const now = new Date()
    const startOfTodayUtc = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
    )
    const sorted = [...data].sort((a, b) => {
      const at = a.eventDate
        ? new Date(a.eventDate).getTime()
        : Number.POSITIVE_INFINITY
      const bt = b.eventDate
        ? new Date(b.eventDate).getTime()
        : Number.POSITIVE_INFINITY
      return at - bt
    })
    const nextUpcoming = sorted.find(
      (post) =>
        post.eventDate && new Date(post.eventDate).getTime() >= startOfTodayUtc,
    )
    const chosen = nextUpcoming ?? sorted[0]
    return {
      featured: chosen ?? null,
      rest: data.filter((post) => post.id !== chosen?.id),
    }
  }, [data])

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
  }, [rest, reducedMotion])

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
        <div className="flex flex-col gap-9">
          <Skeleton className="h-64 w-full rounded-xl md:h-80" />
          <div className="flex gap-6 overflow-hidden px-[10vw] max-[760px]:px-[4vw]">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton
                key={index}
                className="h-72 w-[280px] flex-shrink-0 rounded-md"
              />
            ))}
          </div>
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

      {status === 'success' && featured && (
        <Reveal className="mb-12">
          <div
            className="grid overflow-hidden rounded-xl border border-gold/25 bg-ink shadow-[0_28px_60px_-30px_rgba(27,37,64,0.6)] md:grid-cols-[1.1fr_1fr]"
            role="button"
            tabIndex={0}
            onClick={() => {
              trackClick('event-card-featured')
              openPost(featured.id)
            }}
            onKeyDown={(event) =>
              handleCardKeyDown(event, () => {
                trackClick('event-card-featured')
                openPost(featured.id)
              })
            }
          >
            <div
              className="relative h-56 overflow-hidden bg-gradient-to-br from-ink-soft to-ink bg-cover bg-center md:h-full"
              style={
                featured.coverImageUrl
                  ? { backgroundImage: `url(${featured.coverImageUrl})` }
                  : undefined
              }
            >
              <div
                className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/15 to-transparent md:bg-gradient-to-r"
                aria-hidden="true"
              />
              <span className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 font-mono text-[0.68rem] uppercase tracking-[0.1em] text-ink">
                <CalendarCheck
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Próximo evento
              </span>
            </div>
            <div className="flex flex-col justify-center gap-4 px-7 py-8 sm:px-9 sm:py-10">
              {featured.eventDate ? (
                <div className="flex items-baseline gap-3 text-gold">
                  <span className="font-mono text-[2.75rem] font-bold leading-none">
                    {formatEventDateParts(featured.eventDate).day}
                  </span>
                  <span className="font-mono text-sm uppercase tracking-[0.14em]">
                    {formatEventDateParts(featured.eventDate).month}
                  </span>
                </div>
              ) : null}
              <h3 className="font-display text-[1.7rem] font-medium leading-tight text-parchment">
                {featured.title}
              </h3>
              <p className="text-[0.95rem] leading-relaxed text-[#C7CADA]">
                {featured.description}
              </p>
              {featured.eventLocation ? (
                <span className="flex items-center gap-1.5 font-mono text-[0.78rem] text-sage">
                  <MapPin
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {featured.eventLocation}
                </span>
              ) : null}
            </div>
          </div>
        </Reveal>
      )}

      {status === 'success' && rest.length > 0 && (
        <Reveal className="relative">
          <span className="mb-5 block font-mono text-xs uppercase tracking-[0.12em] text-sage">
            Mais eventos
          </span>
          <div
            ref={carouselRef}
            className="carousel-track flex gap-6 overflow-x-auto px-[22vw] py-9 max-[760px]:px-[8vw]"
            style={{ scrollSnapType: 'x mandatory', perspective: '1600px' }}
          >
            {rest.map((post, index) => (
              <article
                key={post.id}
                ref={(el) => {
                  cardRefs.current[index] = el
                }}
                className="event-card relative flex-shrink-0 basis-[280px] overflow-hidden rounded-md border border-ink/10 bg-white shadow-sm"
                style={{ scrollSnapAlign: 'center' }}
                role="button"
                tabIndex={0}
                onClick={() => {
                  trackClick('event-card')
                  openPost(post.id)
                }}
                onKeyDown={(event) =>
                  handleCardKeyDown(event, () => {
                    trackClick('event-card')
                    openPost(post.id)
                  })
                }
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
              className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-ink/20 transition-colors hover:bg-ink hover:text-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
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
              aria-label="Próximo item do carrossel"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-ink/20 transition-colors hover:bg-ink hover:text-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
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
