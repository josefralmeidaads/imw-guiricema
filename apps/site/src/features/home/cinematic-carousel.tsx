import type { FeaturedSlideIcon } from '@imw/shared'
import { EmptyState, ErrorFallback, Skeleton } from '@imw/ui-kit'
import { ChevronLeft, ChevronRight, Clapperboard } from 'lucide-react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  TouchEvent as ReactTouchEvent,
} from 'react'
import { useEffect, useRef, useState } from 'react'

import { Reveal } from '../../components/reveal'
import { useApiResource } from '../../hooks/use-api-resource'
import { useReducedMotion } from '../../hooks/use-reduced-motion'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { apiClient } from '../../lib/api-client'
import { FEATURED_SLIDE_ICON_COMPONENTS } from '../../lib/featured-slide-icons'
import type { FeaturedSlideResponse } from '../../types/api'

async function fetchFeaturedSlides(): Promise<FeaturedSlideResponse[]> {
  const { data } =
    await apiClient.get<FeaturedSlideResponse[]>('/featured-slides')
  return data
}

const AUTOPLAY_DELAY_MS = 6000
const SWIPE_THRESHOLD_PX = 45

/**
 * Mídia do slide — imagem real cadastrada no admin (ver
 * specs/site-v2-content-expansion.md, Fase 4), com o mesmo fallback de
 * gradiente + ícone genérico usado por `NewsPlaceholder`/`SlideMedia`
 * anterior quando ainda não há imagem cadastrada.
 */
function SlideMedia({
  imageUrl,
  alt,
  icon,
}: {
  imageUrl: string | null
  alt: string
  icon: FeaturedSlideIcon
}) {
  if (imageUrl) {
    return (
      <div className="carousel-slide-media relative" aria-hidden="true">
        <img src={imageUrl} alt={alt} className="h-full w-full object-cover" />
      </div>
    )
  }
  const Icon = FEATURED_SLIDE_ICON_COMPONENTS[icon]
  return (
    <div
      className="carousel-slide-media relative flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(124,183,255,.35),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(247,201,107,.28),transparent_50%),linear-gradient(160deg,#0b1326,#050914)]"
      aria-hidden="true"
    >
      <Icon className="h-28 w-28 text-white/10" strokeWidth={1} />
    </div>
  )
}

function CarouselSkeleton() {
  return (
    <Reveal delayMs={80}>
      <Skeleton className="carousel-shell h-[480px] w-full rounded-[28px]" />
    </Reveal>
  )
}

/**
 * Carrossel cinematográfico 3D ("Experiência IMW") — porta
 * `#cinematicCarousel` do mockup: autoplay de 6s, setas, dots com barra de
 * progresso, teclado (setas esquerda/direita com foco no carrossel), swipe
 * em touch e parallax de profundidade no mousemove (stage + orb, via
 * `ref.style.transform` direto, nunca `useState` por frame). Pausa em
 * hover/foco/aba oculta; `prefers-reduced-motion: reduce` desliga autoplay e
 * todo o parallax, mantendo só a troca de slide por clique/teclado.
 *
 * Conteúdo real via `GET /featured-slides` (ver
 * specs/site-v2-content-expansion.md, Fase 4) — o cadastro admin só entrega
 * dado (eyebrow/título/descrição/imagem/tags); toda a estilização acima
 * (parallax, partículas, gradients, glow, anéis) é fixa neste componente e
 * nunca é parametrizável pelo cadastro.
 */
export function CinematicCarousel() {
  const reducedMotion = useReducedMotion()
  const tiltRef = useTiltCard<HTMLDivElement>()
  const {
    status,
    data: slides,
    refetch,
  } = useApiResource(fetchFeaturedSlides, [])

  const shellRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const depthRef = useRef<HTMLDivElement | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const pausedByUserRef = useRef(false)
  const touchStartXRef = useRef(0)
  const indexRef = useRef(0)

  const [activeIndex, setActiveIndex] = useState(0)

  function setSlide(nextIndex: number) {
    if (slides.length === 0) return
    const resolved = (nextIndex + slides.length) % slides.length
    indexRef.current = resolved
    setActiveIndex(resolved)
  }

  function next() {
    setSlide(indexRef.current + 1)
  }
  function prev() {
    setSlide(indexRef.current - 1)
  }

  function startAutoplay() {
    if (reducedMotion || slides.length <= 1) return
    stopAutoplay()
    timerRef.current = setInterval(next, AUTOPLAY_DELAY_MS)
    shellRef.current?.classList.remove('paused')
  }
  function stopAutoplay() {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
    shellRef.current?.classList.add('paused')
  }
  function restartAutoplay() {
    if (!pausedByUserRef.current) startAutoplay()
  }

  useEffect(() => {
    if (reducedMotion || slides.length <= 1) {
      stopAutoplay()
      return undefined
    }
    startAutoplay()

    function onVisibilityChange() {
      if (document.hidden) stopAutoplay()
      else restartAutoplay()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      stopAutoplay()
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, slides.length])

  function handleMouseEnter() {
    pausedByUserRef.current = true
    stopAutoplay()
  }
  function handleMouseLeave() {
    pausedByUserRef.current = false
    if (stageRef.current) stageRef.current.style.transform = ''
    if (depthRef.current) depthRef.current.style.transform = ''
    startAutoplay()
  }
  function handleFocusIn() {
    pausedByUserRef.current = true
    stopAutoplay()
  }
  function handleFocusOut() {
    pausedByUserRef.current = false
    startAutoplay()
  }

  function handleMouseMove(event: ReactMouseEvent<HTMLDivElement>) {
    if (reducedMotion) return
    const shell = shellRef.current
    if (!shell || !stageRef.current || !depthRef.current) return
    const rect = shell.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - 0.5
    const y = (event.clientY - rect.top) / rect.height - 0.5
    stageRef.current.style.transform = `rotateY(${x * 2.8}deg) rotateX(${-y * 2}deg) scale(1.012)`
    depthRef.current.style.transform = `translate3d(${x * 40}px, ${y * 32}px, 80px) rotate(${x * 5}deg)`
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowRight') {
      next()
      restartAutoplay()
    } else if (event.key === 'ArrowLeft') {
      prev()
      restartAutoplay()
    }
  }

  function handleTouchStart(event: ReactTouchEvent<HTMLDivElement>) {
    touchStartXRef.current = event.changedTouches[0]?.clientX ?? 0
    stopAutoplay()
  }
  function handleTouchEnd(event: ReactTouchEvent<HTMLDivElement>) {
    const endX = event.changedTouches[0]?.clientX ?? 0
    const delta = endX - touchStartXRef.current
    if (Math.abs(delta) > SWIPE_THRESHOLD_PX) {
      if (delta < 0) next()
      else prev()
    }
    startAutoplay()
  }

  return (
    <section className="section carousel-section" id="experiencia">
      <div className="container">
        <Reveal>
          <span className="eyebrow">Experiência IMW</span>
          <h2 className="section-title text-ink">
            Uma história de fé apresentada com profundidade e movimento.
          </h2>
          <p className="section-copy">
            Passe o mouse sobre o carrossel para perceber o efeito de
            perspectiva. Use as setas, os indicadores ou deslize no celular.
          </p>
        </Reveal>

        {status === 'loading' && <CarouselSkeleton />}

        {status === 'error' && (
          <div className="mt-8">
            <ErrorFallback
              onRetry={refetch}
              title="Não foi possível carregar o carrossel"
            />
          </div>
        )}

        {status === 'empty' && (
          <div className="fallback-card mt-8">
            <EmptyState
              icon={Clapperboard}
              title="Nenhum slide cadastrado ainda"
              description="Assim que a igreja cadastrar o conteúdo do carrossel, ele aparece aqui."
            />
          </div>
        )}

        {status === 'success' && (
          <Reveal delayMs={80}>
            <div
              ref={(node) => {
                shellRef.current = node
                tiltRef(node)
              }}
              className="carousel-shell tilt-card"
              id="cinematicCarousel"
              aria-roledescription="carrossel"
              aria-label="Destaques da comunidade"
              tabIndex={0}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              onMouseMove={handleMouseMove}
              onFocus={handleFocusIn}
              onBlur={handleFocusOut}
              onKeyDown={handleKeyDown}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <div ref={stageRef} className="carousel-stage">
                {slides.map((slide, index) => (
                  <article
                    key={slide.id}
                    className={`carousel-slide ${index === activeIndex ? 'active' : ''}`}
                    aria-hidden={index !== activeIndex}
                  >
                    <SlideMedia
                      imageUrl={slide.imageUrl}
                      alt={slide.title}
                      icon={slide.icon}
                    />
                    <div className="carousel-copy">
                      <span className="slide-kicker">{slide.eyebrow}</span>
                      <h3 className="text-ink">{slide.title}</h3>
                      <p>{slide.description}</p>
                      <div className="slide-meta">
                        {slide.tags.map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              <div
                ref={depthRef}
                className="carousel-depth"
                aria-hidden="true"
              />
              <div className="carousel-grid" aria-hidden="true" />
              <div className="carousel-hint">Arraste • explore • selecione</div>

              <div className="carousel-controls">
                <div className="carousel-arrows">
                  <button
                    type="button"
                    className="carousel-arrow"
                    aria-label="Imagem anterior"
                    onClick={() => {
                      prev()
                      restartAutoplay()
                    }}
                  >
                    <ChevronLeft
                      className="h-5 w-5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    type="button"
                    className="carousel-arrow"
                    aria-label="Próxima imagem"
                    onClick={() => {
                      next()
                      restartAutoplay()
                    }}
                  >
                    <ChevronRight
                      className="h-5 w-5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <div className="carousel-dots" aria-label="Selecionar imagem">
                  {slides.map((slide, index) => (
                    <button
                      key={slide.id}
                      type="button"
                      className={`carousel-dot ${index === activeIndex ? 'active' : ''}`}
                      aria-label={`Selecionar imagem ${index + 1}`}
                      onClick={() => {
                        setSlide(index)
                        restartAutoplay()
                      }}
                    />
                  ))}
                </div>

                <div className="carousel-count">
                  <strong>{String(activeIndex + 1).padStart(2, '0')}</strong> /{' '}
                  {String(slides.length).padStart(2, '0')}
                </div>
              </div>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  )
}
