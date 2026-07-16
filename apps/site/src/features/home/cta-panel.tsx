import { Button } from '@imw/ui-kit'

import { Reveal } from '../../components/reveal'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { trackClick } from '../../lib/analytics'
import { PILL_PRIMARY } from '../../lib/button-styles'
import { useContactModalStore } from '../../store/contact-modal.store'

/** CTA de contato — painel com fundo cônico rotativo (ver `.cta-panel::before` em src/index.css). */
export function CtaPanel() {
  const tiltRef = useTiltCard<HTMLDivElement>()
  const openContactModal = useContactModalStore((state) => state.open)

  function handlePlanVisit() {
    trackClick('cta-panel')
    openContactModal()
  }

  return (
    <section className="section" id="contato">
      <div className="container">
        <Reveal>
          <div ref={tiltRef} className="cta-panel glass tilt-card">
            <div>
              <span className="eyebrow">Sua primeira visita</span>
              <h2 className="text-ink">Você não precisa caminhar sozinho.</h2>
              <p>
                Fale com nossa equipe, tire dúvidas e receba orientações para
                conhecer a igreja com tranquilidade.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              className={PILL_PRIMARY}
              onClick={handlePlanVisit}
            >
              Planejar visita
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
