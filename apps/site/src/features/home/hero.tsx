import { Button } from '@imw/ui-kit'
import { ArrowRight } from 'lucide-react'
import { type MouseEvent, useEffect, useRef } from 'react'

import { useReducedMotion } from '../../hooks/use-reduced-motion'
import { trackClick } from '../../lib/analytics'
import { PILL_PRIMARY, PILL_SECONDARY } from '../../lib/button-styles'
import { useContactModalStore } from '../../store/contact-modal.store'

interface Particle {
  x: number
  y: number
  r: number
  v: number
  a: number
}

const MAX_PARTICLES = 70
const CULTOS_SECTION_ID = 'cultos'

/**
 * Hero acima da dobra — porta do mockup (ver mockup-reference.html):
 * partículas em `<canvas>`, orb com dois anéis, camadas de "energia"
 * reativas ao mouse e o headline com gradiente de texto. Todo o cálculo por
 * frame (partículas, energia) atualiza o DOM diretamente via refs
 * (`ref.style.setProperty`/canvas), nunca `useState` — exatamente como o
 * mockup evita re-render a cada `mousemove`/`requestAnimationFrame` (ver
 * instruções da tarefa). Desligado por completo sob
 * `prefers-reduced-motion: reduce`.
 */
export function Hero() {
  const heroRef = useRef<HTMLElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const reducedMotion = useReducedMotion()
  const openContactModal = useContactModalStore((state) => state.open)

  // ---- Partículas subindo (canvas) ----
  useEffect(() => {
    if (reducedMotion) return undefined
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return undefined

    let particles: Particle[] = []
    let width = 0
    let height = 0
    let dpr = 1
    let rafId = 0

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas!.clientWidth
      height = canvas!.clientHeight
      canvas!.width = width * dpr
      canvas!.height = height * dpr
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.min(MAX_PARTICLES, Math.floor(width / 18))
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.7 + 0.35,
        v: Math.random() * 0.22 + 0.06,
        a: Math.random() * 0.55 + 0.15,
      }))
    }

    function draw() {
      ctx!.clearRect(0, 0, width, height)
      for (const particle of particles) {
        particle.y -= particle.v
        if (particle.y < -5) {
          particle.y = height + 5
          particle.x = Math.random() * width
        }
        ctx!.beginPath()
        ctx!.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2)
        ctx!.fillStyle = `rgba(220,232,255,${particle.a})`
        ctx!.fill()
      }
      rafId = requestAnimationFrame(draw)
    }

    function onVisibilityChange() {
      if (document.hidden) {
        cancelAnimationFrame(rafId)
      } else {
        rafId = requestAnimationFrame(draw)
      }
    }

    resize()
    rafId = requestAnimationFrame(draw)
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [reducedMotion])

  // ---- Energia reativa ao mouse (aura/anéis/fogo em torno do cursor) ----
  function updateHeroEnergy(clientX: number, clientY: number) {
    const hero = heroRef.current
    if (!hero || reducedMotion) return
    const rect = hero.getBoundingClientRect()
    const x = Math.min(Math.max(clientX - rect.left, 0), rect.width)
    const y = Math.min(Math.max(clientY - rect.top, 0), rect.height)
    const px = (x / rect.width) * 100
    const py = (y / rect.height) * 100
    hero.style.setProperty('--mx', `${px}%`)
    hero.style.setProperty('--my', `${py}%`)
    hero.style.setProperty(
      '--glow-opacity',
      `${0.12 + (1 - y / rect.height) * 0.16}`,
    )
  }

  function handleMouseMove(event: MouseEvent<HTMLElement>) {
    updateHeroEnergy(event.clientX, event.clientY)
  }

  function handleMouseLeave() {
    const hero = heroRef.current
    if (!hero) return
    hero.style.setProperty('--mx', '82%')
    hero.style.setProperty('--my', '27%')
    hero.style.setProperty('--glow-opacity', '.18')
  }

  function scrollToCultos() {
    trackClick('hero-cta')
    document
      .getElementById(CULTOS_SECTION_ID)
      ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  function handleKnowChurch() {
    trackClick('hero-cta-secondary')
    openContactModal()
  }

  return (
    <section
      id="inicio"
      ref={heroRef}
      className="hero"
      onMouseMove={reducedMotion ? undefined : handleMouseMove}
      onMouseEnter={reducedMotion ? undefined : handleMouseMove}
      onMouseLeave={reducedMotion ? undefined : handleMouseLeave}
    >
      <canvas ref={canvasRef} id="particles" aria-hidden="true" />

      {/*
        Sempre montada — sob `prefers-reduced-motion: reduce` a folha de
        estilos já congela a animação (`animation:none!important`) e os
        handlers de mousemove abaixo não atualizam mais `--mx`/`--my`, então
        a camada fica estática na posição padrão em vez de remontar/desmontar
        (mesmo comportamento do mockup, que nunca remove os elementos).
      */}
      <div className="hero-energy" aria-hidden="true">
        <span className="energy-aura" />
        <span className="energy-ring energy-ring-one" />
        <span className="energy-ring energy-ring-two" />
        <span className="energy-fire energy-fire-one" />
        <span className="energy-fire energy-fire-two" />
      </div>

      <div className="hero-orb" aria-hidden="true">
        <span className="orb-ring" />
        <span className="orb-ring" />
      </div>

      <div className="container">
        <div className="hero-content">
          <span className="eyebrow">Igreja Metodista Wesleyana</span>
          <h1 className="text-ink">
            Um lugar para <span>pertencer.</span>
          </h1>
          <p>
            Uma comunidade de fé para encontrar pessoas, crescer espiritualmente
            e viver o propósito de Deus com amor, verdade e esperança.
          </p>
          <div className="hero-actions">
            <Button
              type="button"
              variant="primary"
              className={PILL_PRIMARY}
              onClick={scrollToCultos}
            >
              Ver horários dos cultos
              <ArrowRight
                className="h-4 w-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Button>
            <Button
              type="button"
              variant="outline"
              className={PILL_SECONDARY}
              onClick={handleKnowChurch}
            >
              Conhecer a igreja
            </Button>
          </div>
          <div className="hero-meta">
            <div>
              <strong>Domingos</strong>Celebração e comunhão
            </div>
            <div>
              <strong>Durante a semana</strong>Encontros e ministérios
            </div>
            <div>
              <strong>Guiricema • MG</strong>Você é bem-vindo
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={scrollToCultos}
        aria-label="Rolar para conhecer a agenda da igreja"
        className="scroll-cue border-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        Explore
      </button>
    </section>
  )
}
