import { Skeleton } from '@imw/ui-kit'
import { isAxiosError } from 'axios'
import {
  BookOpenText,
  CalendarDays,
  Download,
  FileText,
  MailOpen,
  MapPin,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { Reveal } from '../../components/reveal'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { apiClient } from '../../lib/api-client'
import type {
  DevotionalResponse,
  GceuLetterResponse,
  PostResponse,
} from '../../types/api'

type ResourceStatus = 'loading' | 'error' | 'empty' | 'success'

interface SingleResourceState<T> {
  status: ResourceStatus
  data: T | null
}

/** Mesmo espírito de `useApiResource` (hooks/use-api-resource.ts), mas pra
 *  recurso ÚNICO (`GET /devotionals/random` devolve um objeto, não uma
 *  lista) — por isso não reaproveita aquele hook, que assume `Promise<T[]>`. */
function useSingleResource<T>(fetcher: () => Promise<T | null>) {
  const [state, setState] = useState<SingleResourceState<T>>({
    status: 'loading',
    data: null,
  })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading', data: null })

    fetcher()
      .then((data) => {
        if (cancelled) return
        setState({ status: data ? 'success' : 'empty', data })
      })
      .catch(() => {
        if (cancelled) return
        setState({ status: 'error', data: null })
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return state
}

/** `GET /devotionals/random` responde 404 quando não existe nenhum
 *  devocional ativo (ver GetRandomDevotionalUseCase) — isso é "vazio", não
 *  "erro": tratado aqui pra `useSingleResource` cair em `status: 'empty'`,
 *  não `'error'`. */
async function fetchRandomDevotional(): Promise<DevotionalResponse | null> {
  try {
    const { data } = await apiClient.get<DevotionalResponse>(
      '/devotionals/random',
    )
    return data
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null
    throw error
  }
}

async function fetchGceuLetters(): Promise<GceuLetterResponse[]> {
  const { data } = await apiClient.get<GceuLetterResponse[]>('/gceu/letters')
  return data
}

async function fetchTodayEvents(): Promise<PostResponse[]> {
  const { data } = await apiClient.get<PostResponse[]>('/posts', {
    params: { type: 'event', date: 'today' },
  })
  return data
}

function EssenciaCard({
  icon: Icon,
  title,
  delayMs,
  children,
}: {
  icon: typeof BookOpenText
  title: string
  delayMs: number
  children: React.ReactNode
}) {
  const tiltRef = useTiltCard<HTMLDivElement>()

  return (
    <Reveal delayMs={delayMs}>
      <article ref={tiltRef} className="essencia-card glass tilt-card">
        <div className="essencia-icon" aria-hidden="true">
          <Icon size={22} strokeWidth={1.75} />
        </div>
        <h3 className="text-ink">{title}</h3>
        {children}
      </article>
    </Reveal>
  )
}

/** Card "Mensagens" — versículo/reflexão sorteados aleatoriamente (ver
 *  specs/site-v2-content-expansion.md, Fase 5a: backend/admin já existiam,
 *  a montagem visual no site ficou pra esta fase, junto com os outros
 *  cards do mini-widget). */
function MensagensCard({ delayMs }: { delayMs: number }) {
  const { status, data } = useSingleResource(fetchRandomDevotional)

  return (
    <EssenciaCard icon={BookOpenText} title="Mensagens" delayMs={delayMs}>
      {status === 'loading' && (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      )}
      {status === 'error' && (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Não foi possível carregar a mensagem de hoje.
        </p>
      )}
      {status === 'empty' && (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Nenhuma mensagem cadastrada ainda.
        </p>
      )}
      {status === 'success' && data && (
        <>
          <blockquote className="essencia-quote">
            &ldquo;{data.verseText}&rdquo;
          </blockquote>
          <p className="font-semibold text-ink">{data.verseReference}</p>
          <p>{data.message}</p>
        </>
      )}
    </EssenciaCard>
  )
}

/** Card "Cartas Gceu" — cartas ativas com download direto (ver
 *  specs/site-v2-content-expansion.md, Fase 5b: backend/admin já existiam,
 *  a montagem visual no site ficou pra esta fase). Lista as 3 mais
 *  recentes — o endpoint já devolve só ativas, ordenadas por mais recente
 *  primeiro. */
function CartasGceuCard({ delayMs }: { delayMs: number }) {
  const { status, data } = useSingleResource(async () => {
    const letters = await fetchGceuLetters()
    return letters.length > 0 ? letters.slice(0, 3) : null
  })

  return (
    <EssenciaCard icon={FileText} title="Cartas Gceu" delayMs={delayMs}>
      {status === 'loading' && (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
        </div>
      )}
      {status === 'error' && (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Não foi possível carregar as cartas.
        </p>
      )}
      {status === 'empty' && (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Nenhuma carta disponível no momento.
        </p>
      )}
      {status === 'success' && data && (
        <div>
          {data.map((letter) => (
            <div key={letter.id} className="essencia-letter-row">
              <span className="truncate text-ink">{letter.title}</span>
              <a href={letter.fileUrl} download>
                <Download size={14} strokeWidth={2} aria-hidden="true" />
                Baixar
              </a>
            </div>
          ))}
        </div>
      )}
    </EssenciaCard>
  )
}

/** Card "Agenda hoje" — eventos com `eventDate` igual à data de hoje (ver
 *  specs/site-v2-content-expansion.md, Fase 5c). Alimentado tanto pelo
 *  cadastro manual (Fase 3) quanto pela automação por palavra-chave no
 *  WhatsApp (rascunho publicado por um humano no admin antes de aparecer
 *  aqui — a automação nunca publica sozinha). */
function AgendaHojeCard({ delayMs }: { delayMs: number }) {
  const { status, data } = useSingleResource(async () => {
    const events = await fetchTodayEvents()
    return events.length > 0 ? events : null
  })

  return (
    <EssenciaCard icon={CalendarDays} title="Agenda hoje" delayMs={delayMs}>
      {status === 'loading' && (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      )}
      {status === 'error' && (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Não foi possível carregar a agenda de hoje.
        </p>
      )}
      {status === 'empty' && (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
          <MailOpen
            size={22}
            strokeWidth={1.75}
            style={{ color: 'var(--muted)' }}
            aria-hidden="true"
          />
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Nenhum evento hoje.
          </p>
        </div>
      )}
      {status === 'success' && data && (
        <div>
          {data.map((post) => (
            <div key={post.id} className="essencia-letter-row">
              <span className="truncate text-ink">{post.title}</span>
              {post.eventLocation ? (
                <span
                  className="inline-flex shrink-0 items-center gap-1 text-xs"
                  style={{ color: 'var(--muted)' }}
                >
                  <MapPin size={12} strokeWidth={2} aria-hidden="true" />
                  {post.eventLocation}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </EssenciaCard>
  )
}

/**
 * Mini-widget da seção "Nossa essência" — 3 cards com dado real (Mensagens/
 * Cartas Gceu/Agenda hoje), ver specs/site-v2-content-expansion.md, Fase
 * 5c: "a montagem visual fica pra quando as peças são reunidas de uma vez
 * só". O 4º card do mockup original ("Galeria do evento") fica pra Fase
 * 5d — precisa da funcionalidade de fotos vinculadas a um evento
 * (`CarouselImage.linkedPostId`), que ainda não foi construída.
 *
 * Renderizado como sua própria `<section>` logo após `Sobre` (não dentro
 * dela) — mantém `sobre.tsx` sem alteração (evita reabrir e arriscar o
 * layout já aprovado do painel visual/copy institucional).
 */
export function EssenciaWidget() {
  return (
    <section className="section" style={{ paddingTop: 0 }}>
      <div className="container">
        <div className="essencia-widget">
          <MensagensCard delayMs={0} />
          <CartasGceuCard delayMs={80} />
          <AgendaHojeCard delayMs={160} />
        </div>
      </div>
    </section>
  )
}
