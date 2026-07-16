import type { LucideIcon } from 'lucide-react'
import {
  ArrowRight,
  Baby,
  Globe,
  HandHeart,
  HeartHandshake,
  Music,
  Users,
} from 'lucide-react'

import { Reveal } from '../../components/reveal'
import { useTiltCard } from '../../hooks/use-tilt-card'

interface Ministry {
  id: string
  icon: LucideIcon
  title: string
  description: string
}

// Copy institucional aprovada pelo usuário como conteúdo real e definitivo
// (não existe entidade "ministério" no domínio — ver
// specs/site-mockup-fidelity-redesign.md, "Decisões sobre conteúdo real").
// Ícones Lucide escolhidos pra cada tema em vez dos glifos do mockup
// (✦◎♡♪◍✛), seguindo a regra de ícones de apps/site/CLAUDE.md.
const MINISTRIES: Ministry[] = [
  {
    id: 'criancas',
    icon: Baby,
    title: 'Crianças',
    description:
      'Ambiente seguro, criativo e bíblico para os pequenos crescerem na fé.',
  },
  {
    id: 'jovens',
    icon: Users,
    title: 'Jovens',
    description:
      'Comunhão, discipulado e propósito para uma geração que quer fazer diferença.',
  },
  {
    id: 'familias',
    icon: HeartHandshake,
    title: 'Famílias',
    description:
      'Cuidado, ensino e relacionamento para fortalecer lares em todas as etapas.',
  },
  {
    id: 'louvor',
    icon: Music,
    title: 'Louvor',
    description:
      'Música e excelência a serviço da adoração e da mensagem do evangelho.',
  },
  {
    id: 'missoes',
    icon: Globe,
    title: 'Missões',
    description:
      'Amor que ultrapassa as paredes da igreja e alcança a comunidade.',
  },
  {
    id: 'voluntariado',
    icon: HandHeart,
    title: 'Voluntariado',
    description:
      'Use seus talentos e encontre uma forma prática de servir junto conosco.',
  },
]

function MinistryCard({
  ministry,
  delayMs,
}: {
  ministry: Ministry
  delayMs: number
}) {
  const tiltRef = useTiltCard<HTMLDivElement>()
  const Icon = ministry.icon

  return (
    <Reveal delayMs={delayMs}>
      <article ref={tiltRef} className="ministry-card glass tilt-card">
        <div className="icon" aria-hidden="true">
          <Icon className="h-6 w-6" strokeWidth={1.75} />
        </div>
        <h3 className="text-ink">{ministry.title}</h3>
        <p>{ministry.description}</p>
        <ArrowRight
          className="card-arrow h-5 w-5"
          strokeWidth={2}
          aria-hidden="true"
        />
      </article>
    </Reveal>
  )
}

/** Ministérios — grid 3×2 (mockup), com microinteração de tilt 3D por card. */
export function Ministerios() {
  return (
    <section className="section" id="ministerios">
      <div className="container">
        <Reveal>
          <span className="eyebrow">Há um lugar para você</span>
          <h2 className="section-title text-ink">
            Conexões para cada fase da vida.
          </h2>
          <p className="section-copy">
            Cards com profundidade e microinterações apresentam os ministérios
            sem deixar a navegação pesada ou confusa.
          </p>
        </Reveal>

        <div className="ministries">
          {MINISTRIES.map((ministry, index) => (
            <MinistryCard
              key={ministry.id}
              ministry={ministry}
              delayMs={index * 60}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
