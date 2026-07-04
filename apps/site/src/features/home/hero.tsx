import { Button } from '@imw/ui-kit'
import {
  type CSSProperties,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from 'react'

import { useReducedMotion } from '../../hooks/use-reduced-motion'

interface Particle {
  id: number
  left: string
  bottom: string
  duration: string
  delay: string
}

type SpotlightStyle = CSSProperties & { '--mx'?: string; '--my'?: string }

const EVENTS_SECTION_ID = 'eventos'
const PARTICLE_COUNT = 30

/**
 * Hero acima da dobra — carrega direto (sem lazy), mas todo efeito de
 * movimento (parallax, partículas, janela em arco, shimmer do h1) respeita
 * `prefers-reduced-motion: reduce` (ver src/hooks/use-reduced-motion.ts e
 * as regras `@media` em src/index.css).
 */
export function Hero() {
  const farRef = useRef<HTMLDivElement | null>(null)
  const midRef = useRef<HTMLDivElement | null>(null)
  const [spotlightStyle, setSpotlightStyle] = useState<SpotlightStyle>({})
  const [particles, setParticles] = useState<Particle[]>([])
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (reducedMotion) return undefined

    let ticking = false
    function onScroll() {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const y = window.scrollY
        if (farRef.current)
          farRef.current.style.transform = `translateY(${y * 0.1}px)`
        if (midRef.current)
          midRef.current.style.transform = `translateY(${y * 0.22}px)`
        ticking = false
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [reducedMotion])

  useEffect(() => {
    if (reducedMotion) {
      setParticles([])
      return
    }
    setParticles(
      Array.from({ length: PARTICLE_COUNT }, (_, id) => ({
        id,
        left: `${Math.random() * 100}%`,
        bottom: `${Math.random() * -20}%`,
        duration: `${10 + Math.random() * 14}s`,
        delay: `${Math.random() * 10}s`,
      })),
    )
  }, [reducedMotion])

  function handleMouseMove(event: MouseEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    setSpotlightStyle({
      '--mx': `${event.clientX - rect.left}px`,
      '--my': `${event.clientY - rect.top}px`,
    })
  }

  function scrollToEvents() {
    document
      .getElementById(EVENTS_SECTION_ID)
      ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  return (
    <section
      id="hero"
      className="hero-section relative flex min-h-[100svh] items-center overflow-hidden text-parchment"
      style={{
        background:
          'linear-gradient(180deg, #0E1322 0%, var(--ink) 55%, var(--ink-soft) 100%)',
        perspective: '1200px',
      }}
      onMouseMove={handleMouseMove}
    >
      <div className="hero-spotlight" style={spotlightStyle} />
      <div ref={farRef} className="hero-layer hero-layer-far" />
      <div ref={midRef} className="hero-layer hero-layer-mid" />

      <div className="pointer-events-none absolute inset-0">
        {particles.map((particle) => (
          <span
            key={particle.id}
            className="hero-particle"
            style={{
              left: particle.left,
              bottom: particle.bottom,
              animationDuration: particle.duration,
              animationDelay: particle.delay,
            }}
          />
        ))}
      </div>

      <svg
        className="arch-window"
        viewBox="0 0 200 280"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M10 280 V120 A90 90 0 0 1 190 120 V280 Z"
          stroke="#D9A441"
          strokeWidth={2}
          opacity={0.55}
        />
        <path
          d="M40 280 V130 A60 60 0 0 1 160 130 V280 Z"
          stroke="#6B8F71"
          strokeWidth={1.4}
          opacity={0.45}
        />
        <line
          x1="100"
          y1="40"
          x2="100"
          y2="280"
          stroke="#D9A441"
          strokeWidth={1}
          opacity={0.35}
        />
        <line
          x1="10"
          y1="190"
          x2="190"
          y2="190"
          stroke="#D9A441"
          strokeWidth={1}
          opacity={0.25}
        />
      </svg>

      <div className="relative z-[2] mx-auto max-w-[1180px] px-[6vw]">
        <span className="hero-rise inline-block font-mono text-[0.72rem] uppercase tracking-[0.12em] text-gold">
          Igreja Metodista de Guiricema
        </span>
        <h1 className="hero-h1 my-4 max-w-[12ch] font-display text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[1.05]">
          Comunidade que celebra, serve e cresce em fé
        </h1>
        <p className="hero-rise-p max-w-[46ch] text-[1.05rem] leading-relaxed text-[#D7D9E6]">
          Acompanhe os próximos cultos, eventos da comunidade e as notícias da
          nossa igreja — tudo em um só lugar.
        </p>
        <div className="hero-rise-cta mt-9 flex flex-wrap gap-4">
          <Button type="button" variant="primary" onClick={scrollToEvents}>
            Ver próximos eventos
          </Button>
          {/* Placeholder: não há página/seção "Sobre a igreja" ainda — sem destino funcional por ora. */}
          <Button type="button" variant="ghost">
            Sobre a igreja
          </Button>
        </div>
      </div>
    </section>
  )
}
