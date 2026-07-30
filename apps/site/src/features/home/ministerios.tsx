import { EmptyState, ErrorFallback, Skeleton } from '@imw/ui-kit'
import { ArrowRight, Church } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Reveal } from '../../components/reveal'
import { useApiResource } from '../../hooks/use-api-resource'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { apiClient } from '../../lib/api-client'
import { MINISTRY_ICON_COMPONENTS } from '../../lib/ministry-icons'
import type { MinistryResponse } from '../../types/api'

async function fetchMinistries(): Promise<MinistryResponse[]> {
  const { data } = await apiClient.get<MinistryResponse[]>('/ministries')
  return data
}

function MinistryCard({
  ministry,
  delayMs,
}: {
  ministry: MinistryResponse
  delayMs: number
}) {
  const tiltRef = useTiltCard<HTMLAnchorElement>()
  const Icon = MINISTRY_ICON_COMPONENTS[ministry.icon]

  return (
    <Reveal delayMs={delayMs}>
      <Link
        to={`/ministerios/${ministry.slug}`}
        ref={tiltRef}
        className="ministry-card glass tilt-card"
      >
        <div className="icon" aria-hidden="true">
          <Icon className="h-6 w-6" strokeWidth={1.75} />
        </div>
        <h3 className="text-ink">{ministry.name}</h3>
        <p>{ministry.shortDescription}</p>
        <ArrowRight
          className="card-arrow h-5 w-5"
          strokeWidth={2}
          aria-hidden="true"
        />
      </Link>
    </Reveal>
  )
}

function MinisteriosSkeleton() {
  return (
    <div className="ministries">
      {Array.from({ length: 6 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- cards de skeleton não têm identidade própria
        <div key={index} className="ministry-card glass flex flex-col gap-3">
          <Skeleton className="h-11 w-11 rounded-xl" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </div>
      ))}
    </div>
  )
}

/** Ministérios — grid 3×2 (mockup), com microinteração de tilt 3D por card.
 * Conteúdo real do cadastro admin (`GET /ministries`, ver
 * specs/site-v2-content-expansion.md, Fase 2) — cada card leva pra rota
 * própria `/ministerios/:slug` com a descrição completa e imagem de capa. */
export function Ministerios() {
  const { status, data, refetch } = useApiResource(fetchMinistries, [])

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

        {status === 'loading' && <MinisteriosSkeleton />}

        {status === 'error' && (
          <ErrorFallback
            onRetry={refetch}
            title="Não foi possível carregar os ministérios"
          />
        )}

        {status === 'empty' && (
          <div className="fallback-card mt-8">
            <EmptyState
              icon={Church}
              title="Nenhum ministério cadastrado ainda"
              description="Assim que a igreja cadastrar os ministérios, eles aparecem aqui."
            />
          </div>
        )}

        {status === 'success' && (
          <div className="ministries">
            {data.map((ministry, index) => (
              <MinistryCard
                key={ministry.id}
                ministry={ministry}
                delayMs={index * 60}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
