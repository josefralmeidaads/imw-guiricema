import { Button } from '@imw/ui-kit'

import { Reveal } from '../../components/reveal'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { trackClick } from '../../lib/analytics'
import { PILL_PRIMARY } from '../../lib/button-styles'
import { useContactModalStore } from '../../store/contact-modal.store'

/**
 * Cultos (service-grid) — card principal com o horário real dos cultos
 * (Domingos · 19h, mesma constante já usada em `marquee.tsx`/`hero.tsx`
 * antes desta reconstrução) + "Escola bíblica" (sexta · 9h, também real) +
 * "Encontro de oração", que não tem horário cadastrado em lugar nenhum do
 * domínio — usa a copy genérica do próprio mockup pra essa terceira card,
 * mesmo raciocínio de "conteúdo aprovado pelo usuário" já aplicado aos
 * Ministérios (ver specs/site-mockup-fidelity-redesign.md).
 */
export function Cultos() {
  const mainTiltRef = useTiltCard<HTMLDivElement>()
  const miniTiltRef1 = useTiltCard<HTMLDivElement>()
  const miniTiltRef2 = useTiltCard<HTMLDivElement>()
  const openContactModal = useContactModalStore((state) => state.open)

  function handleParticipate() {
    trackClick('cultos-cta')
    openContactModal()
  }

  return (
    <section className="section" id="cultos">
      <div className="container">
        <Reveal>
          <span className="eyebrow">Próximos encontros</span>
          <h2 className="section-title text-ink">
            Cultos que aproximam pessoas de Deus.
          </h2>
          <p className="section-copy">
            Um ambiente acolhedor pra celebrar, aprender e caminhar junto — toda
            semana, aberto a todos.
          </p>
        </Reveal>

        <div className="service-grid">
          <Reveal delayMs={80}>
            <article ref={mainTiltRef} className="service-main glass tilt-card">
              <span className="eyebrow">Celebração principal</span>
              <div className="service-time">19h</div>
              <h3 className="text-[1.4rem] font-semibold text-ink">
                Domingo de adoração e palavra
              </h3>
              <p className="section-copy !text-[0.98rem]">
                Um ambiente acolhedor, mensagem bíblica, louvor e comunhão para
                toda a família.
              </p>
              <div className="mt-7">
                <Button
                  type="button"
                  variant="primary"
                  className={PILL_PRIMARY}
                  onClick={handleParticipate}
                >
                  Quero participar
                </Button>
              </div>
            </article>
          </Reveal>

          <div className="service-side">
            <Reveal delayMs={140}>
              <article ref={miniTiltRef1} className="mini-card glass tilt-card">
                <strong className="text-ink">Escola bíblica</strong>
                <p>
                  Sexta às 9h — conteúdo para aprofundar a fé e construir
                  relacionamentos.
                </p>
              </article>
            </Reveal>
            <Reveal delayMs={200}>
              <article ref={miniTiltRef2} className="mini-card glass tilt-card">
                <strong className="text-ink">Encontro de oração</strong>
                <p>
                  Um tempo de intercessão, cuidado e fortalecimento espiritual.
                </p>
              </article>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  )
}
