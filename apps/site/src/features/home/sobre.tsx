import { buttonVariants, cn } from '@imw/ui-kit'

import { Reveal } from '../../components/reveal'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { PILL_SECONDARY } from '../../lib/button-styles'

/**
 * Sobre/essência — painel visual com cruz luminosa + anéis orbitais (puro
 * CSS, ver `.cross`/`.orbit` em src/index.css) espelhando `.visual-panel` do
 * mockup, ao lado da copy institucional + citação em destaque.
 */
export function Sobre() {
  const panelTiltRef = useTiltCard<HTMLDivElement>()

  return (
    <section className="section" id="sobre">
      <div className="split container">
        <Reveal>
          <div
            ref={panelTiltRef}
            className="visual-panel tilt-card"
            aria-label="Representação artística de uma cruz luminosa"
          >
            <div className="orbit" aria-hidden="true" />
            <div className="orbit two" aria-hidden="true" />
            <div className="cross" aria-hidden="true" />
          </div>
        </Reveal>

        <Reveal delayMs={100}>
          <span className="eyebrow">Nossa essência</span>
          <h2 className="section-title text-ink">
            Fé viva. Comunidade real. Propósito eterno.
          </h2>
          <p className="section-copy">
            A experiência digital deve refletir aquilo que a igreja oferece
            presencialmente: acolhimento, cuidado, ensino bíblico e
            oportunidades reais de servir.
          </p>
          <blockquote className="quote">
            &ldquo;Uma igreja relevante não é apenas vista. Ela é sentida na
            maneira como acolhe, comunica e serve.&rdquo;
          </blockquote>
          <div className="mt-7">
            <a
              href="#ministerios"
              className={cn(
                buttonVariants({ variant: 'outline' }),
                PILL_SECONDARY,
              )}
            >
              Conheça os ministérios
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
