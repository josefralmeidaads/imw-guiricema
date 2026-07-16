import { ArrowRight, BookOpen, CalendarDays, Image } from 'lucide-react'

import { Reveal } from '../../components/reveal'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { useContactModalStore } from '../../store/contact-modal.store'

interface ShowcaseCardProps {
  eyebrow: string
  icon: typeof CalendarDays
  title: string
  description: string
  actionLabel: string
  delayMs: number
  onActivate?: () => void
  href?: string
}

function ShowcaseCard({
  eyebrow,
  icon: Icon,
  title,
  description,
  actionLabel,
  delayMs,
  onActivate,
  href,
}: ShowcaseCardProps) {
  const tiltRef = useTiltCard<HTMLElement>()

  const action = href ? (
    <a href={href} className="showcase-action">
      {actionLabel}
      <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
    </a>
  ) : (
    <button type="button" onClick={onActivate} className="showcase-action">
      {actionLabel}
      <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
    </button>
  )

  return (
    <Reveal delayMs={delayMs}>
      <article ref={tiltRef} className="showcase-card tilt-card">
        <div className="showcase-visual" aria-hidden="true">
          <Icon strokeWidth={1.7} />
        </div>
        <span className="eyebrow">{eyebrow}</span>
        <h3 className="text-ink">{title}</h3>
        <p>{description}</p>
        {action}
      </article>
    </Reveal>
  )
}

/**
 * Vitrine estática dos 3 fallbacks de produção (id="empty-states" no
 * mockup) — não é o empty state real de nenhuma seção (esses já existem,
 * ver `.fallback-card` em events-carousel.tsx/carousel-images-strip.tsx/
 * news-grid.tsx), é uma seção própria mostrando a identidade visual dos
 * estados vazios/erro do site, exatamente como no mockup fornecido pelo
 * usuário. "Enviar pedido de oração" não tem feature própria no projeto —
 * abre o `ContactModal` já existente (canal real mais próximo), em vez de
 * um link morto ou de inventar uma feature nova de pedido de oração.
 */
export function FallbackShowcase() {
  const openContactModal = useContactModalStore((state) => state.open)

  return (
    <section className="section" id="empty-states">
      <div className="container">
        <Reveal>
          <span className="eyebrow">Fallbacks de produção</span>
          <h2 className="section-title text-ink">
            Mesmo sem conteúdo, a experiência continua premium.
          </h2>
          <p className="section-copy">
            Estados vazios e falhas de carregamento seguem a mesma identidade
            visual, com ícones no padrão Lucide, profundidade, partículas e
            mensagens acolhedoras.
          </p>
        </Reveal>

        <div className="showcase-grid">
          <ShowcaseCard
            eyebrow="Agenda"
            icon={CalendarDays}
            title="Nenhum evento publicado"
            description="Quando novos encontros forem cadastrados, eles aparecerão aqui automaticamente."
            actionLabel="Conheça nossos cultos"
            href="#cultos"
            delayMs={0}
          />
          <ShowcaseCard
            eyebrow="Mídia"
            icon={Image}
            title="Imagem temporariamente indisponível"
            description="O conteúdo permanece acessível enquanto preparamos uma nova imagem para esta publicação."
            actionLabel="Continuar navegando"
            href="#galeria"
            delayMs={100}
          />
          <ShowcaseCard
            eyebrow="Mensagens"
            icon={BookOpen}
            title="Ainda não há sermões disponíveis"
            description="Novas mensagens serão exibidas aqui assim que forem publicadas pela equipe."
            actionLabel="Enviar pedido de oração"
            onActivate={openContactModal}
            delayMs={200}
          />
        </div>
      </div>
    </section>
  )
}
