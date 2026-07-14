import { Button } from '@imw/ui-kit'
import { ArrowRight, ChevronDown, Clock3 } from 'lucide-react'
import {
  type CSSProperties,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from 'react'

import { useReducedMotion } from '../../hooks/use-reduced-motion'
import { trackClick } from '../../lib/analytics'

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
    trackClick('hero-cta')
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
      <div className="hero-texture" aria-hidden="true" />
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

      {/*
        Janela em arco tratada como vitral real: 6 gomos radiais preenchidos
        (dourado/verde-musgo/terracota, espelhados a partir do centro) em vez
        de só um contorno — motivo-assinatura mais integrado ao hero (ver
        apps/site/CLAUDE.md). Coordenadas derivadas do mesmo arco gótico
        original (centro 100,120 raio 90) para manter o traçado idêntico.
      */}
      <svg
        className="arch-window"
        viewBox="0 0 200 280"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M100,120 L10,120 A90 90 0 0 1 22.06,75 Z"
          fill="#D9A441"
          opacity={0.18}
        />
        <path
          d="M100,120 L22.06,75 A90 90 0 0 1 55,42.06 Z"
          fill="#6B8F71"
          opacity={0.14}
        />
        <path
          d="M100,120 L55,42.06 A90 90 0 0 1 100,30 Z"
          fill="#B5562F"
          opacity={0.2}
        />
        <path
          d="M100,120 L100,30 A90 90 0 0 1 145,42.06 Z"
          fill="#B5562F"
          opacity={0.2}
        />
        <path
          d="M100,120 L145,42.06 A90 90 0 0 1 177.94,75 Z"
          fill="#6B8F71"
          opacity={0.14}
        />
        <path
          d="M100,120 L177.94,75 A90 90 0 0 1 190,120 Z"
          fill="#D9A441"
          opacity={0.18}
        />

        <path
          d="M40 280 V130 A60 60 0 0 1 160 130 V280 Z"
          stroke="#6B8F71"
          strokeWidth={1.4}
          opacity={0.4}
        />
        <path
          d="M10 280 V120 A90 90 0 0 1 190 120 V280 Z"
          stroke="#D9A441"
          strokeWidth={2}
          opacity={0.6}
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
          x1="55"
          y1="42.06"
          x2="55"
          y2="280"
          stroke="#D9A441"
          strokeWidth={1}
          opacity={0.22}
        />
        <line
          x1="145"
          y1="42.06"
          x2="145"
          y2="280"
          stroke="#D9A441"
          strokeWidth={1}
          opacity={0.22}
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
        <h1 className="hero-h1 my-5 max-w-[17ch] font-display text-[clamp(2.6rem,6vw,4.9rem)] font-semibold leading-[1.06]">
          Fé que une. Esperança que transforma.
        </h1>
        <p className="hero-rise-p max-w-[46ch] text-[1.05rem] leading-relaxed text-[#D7D9E6]">
          Uma família de fé em Guiricema — cultos, estudos bíblicos e ação
          comunitária que caminham juntos, semana após semana.
        </p>
        <div className="hero-rise-cta mt-9 flex flex-wrap items-center gap-4">
          <Button
            type="button"
            variant="primary"
            className="gap-2.5 px-8 py-4 text-base"
            onClick={scrollToEvents}
          >
            Ver próximos eventos
            <ArrowRight
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Button>
          {/* Placeholder: não há página/seção "Sobre a igreja" ainda — sem destino funcional por ora. */}
          <Button type="button" variant="ghost" className="px-8 py-4 text-base">
            Sobre a igreja
          </Button>
        </div>
        <div className="hero-rise-cta mt-7 inline-flex items-center gap-2 rounded-full border border-gold/30 px-4 py-2 font-mono text-[0.7rem] uppercase tracking-[0.1em] text-gold/90">
          <Clock3
            className="h-3.5 w-3.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          Cultos aos domingos · 19h
        </div>
      </div>

      {/*
        Centralização (left-1/2 + -translate-x-1/2) fica no <button>, estática
        — a animação de "quicar" vive só no <span> interno, num elemento à
        parte, para a keyframe (que define `transform: translateY(...)`) não
        sobrescrever o transform de centralização do botão a cada frame.
      */}
      <button
        type="button"
        onClick={scrollToEvents}
        aria-label="Rolar para conhecer a agenda da igreja"
        className="absolute bottom-7 left-1/2 z-[2] -translate-x-1/2 text-parchment/70 transition-colors hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
      >
        <span className="hero-scroll-cue flex flex-col items-center gap-1">
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.14em]">
            Role para descobrir
          </span>
          <ChevronDown
            className="h-4 w-4"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </span>
      </button>
    </section>
  )
}
