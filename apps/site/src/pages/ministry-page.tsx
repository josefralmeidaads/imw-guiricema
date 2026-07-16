import { buttonVariants, cn, ErrorFallback, Skeleton } from '@imw/ui-kit'
import axios from 'axios'
import { ArrowLeft, Church } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { Reveal } from '../components/reveal'
import { apiClient } from '../lib/api-client'
import { PILL_PRIMARY } from '../lib/button-styles'
import { MINISTRY_ICON_COMPONENTS } from '../lib/ministry-icons'
import type { MinistryResponse } from '../types/api'

type PageStatus = 'loading' | 'success' | 'not-found' | 'error'

/**
 * `/ministerios/:slug` — página própria de cada ministério, reaproveitando
 * header/footer e a paleta/tokens do site (montados uma vez em App.tsx,
 * fora desta página, ver specs/site-v2-content-expansion.md, Fase 2). Não
 * usa `useApiResource` (feito para listas) — é um único recurso, com um
 * quarto estado (`not-found`) além dos 3 obrigatórios, porque um slug
 * inexistente é um caso de UI diferente de "erro genérico de rede".
 */
export function MinistryPage() {
  const { slug } = useParams<{ slug: string }>()
  const [status, setStatus] = useState<PageStatus>('loading')
  const [ministry, setMinistry] = useState<MinistryResponse | null>(null)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')

    apiClient
      .get<MinistryResponse>(`/ministries/${slug}`)
      .then(({ data }) => {
        if (cancelled) return
        setMinistry(data)
        setStatus('success')
      })
      .catch((error: unknown) => {
        if (cancelled) return
        if (axios.isAxiosError(error) && error.response?.status === 404) {
          setStatus('not-found')
        } else {
          setStatus('error')
        }
      })

    return () => {
      cancelled = true
    }
  }, [slug])

  if (status === 'loading') {
    return (
      <section className="section">
        <div className="container flex flex-col gap-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-72 w-full rounded-[28px]" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </section>
    )
  }

  if (status === 'not-found') {
    return (
      <section className="section">
        <div className="container flex flex-col items-start gap-4">
          <Church className="h-12 w-12 text-gold/60" strokeWidth={1.5} />
          <h1 className="section-title text-ink">Ministério não encontrado</h1>
          <p className="section-copy">
            Este ministério não existe ou não está mais disponível.
          </p>
          <Link
            to="/#ministerios"
            className={cn(buttonVariants({ variant: 'primary' }), PILL_PRIMARY)}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Voltar aos ministérios
          </Link>
        </div>
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="section">
        <div className="container">
          <ErrorFallback
            title="Não foi possível carregar este ministério"
            onRetry={() => window.location.reload()}
          />
        </div>
      </section>
    )
  }

  if (!ministry) return null
  const Icon = MINISTRY_ICON_COMPONENTS[ministry.icon]

  return (
    <section className="section">
      <div className="container flex flex-col gap-8">
        <Reveal>
          <Link
            to="/#ministerios"
            className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Voltar aos ministérios
          </Link>
        </Reveal>

        <Reveal className="flex flex-col gap-6 md:flex-row md:items-center">
          <div className="relative h-64 w-full overflow-hidden rounded-[28px] md:h-72 md:w-1/2">
            {ministry.coverImageUrl ? (
              <img
                src={ministry.coverImageUrl}
                alt={ministry.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_20%_15%,rgba(124,183,255,.28),transparent_50%),radial-gradient(circle_at_85%_85%,rgba(247,201,107,.22),transparent_45%),linear-gradient(160deg,#0b1326,#050914)]"
                aria-hidden="true"
              >
                <Icon className="h-16 w-16 text-gold/50" strokeWidth={1.5} />
              </div>
            )}
          </div>
          <div className="flex flex-col gap-3 md:w-1/2">
            <span className="eyebrow">Ministério</span>
            <h1 className="section-title text-ink">{ministry.name}</h1>
            <p className="section-copy">{ministry.shortDescription}</p>
          </div>
        </Reveal>

        <Reveal className="max-w-[70ch]">
          <p className="whitespace-pre-line text-[0.98rem] leading-relaxed text-muted">
            {ministry.longDescription}
          </p>
        </Reveal>
      </div>
    </section>
  )
}
