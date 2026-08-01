import type { DailyVerseResponseDto } from '@imw/shared'
import {
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Skeleton,
} from '@imw/ui-kit'
import { isAxiosError } from 'axios'
import {
  BookOpenText,
  CalendarDays,
  Download,
  FileText,
  Image as ImageIcon,
  ImageOff,
  MailOpen,
  MapPin,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { Reveal } from '../../components/reveal'
import { useTiltCard } from '../../hooks/use-tilt-card'
import { apiClient } from '../../lib/api-client'
import {
  getCachedDailyVerse,
  setCachedDailyVerse,
} from '../../lib/daily-verse-cache'
import type {
  CarouselImageResponse,
  DevotionalResponse,
  EventGalleryResponse,
  GceuLetterResponse,
  PostResponse,
} from '../../types/api'

/** Acima do quê o versículo passa a truncar no card e ganhar expansão em
 *  modal (ver specs/devocional-versiculo-do-dia.md). */
const VERSE_EXPAND_THRESHOLD = 180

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

interface VersiculoDoDia {
  reference: string
  text: string
  message: string | null
  version: string | null
}

/** `GET /bible-verse/daily` responde `404` quando a API externa está
 *  indisponível (2026-08-01: o versículo estático de reserva foi removido —
 *  o site só exibe conteúdo ao vivo). Mesmo tratamento de
 *  `fetchRandomDevotional`: 404 é "vazio", não "erro".
 *
 *  A rota é paga/limitada na origem (BIBLIAAPI) — o cache local em
 *  `daily-verse-cache.ts` garante no máximo uma chamada de SUCESSO por dia
 *  por visitante. Indisponibilidade nunca é cacheada (nem aqui, nem no
 *  Redis do backend), senão um blip da API deixaria o card vazio o dia
 *  inteiro. */
async function fetchDailyVerse(): Promise<DailyVerseResponseDto | null> {
  const cached = getCachedDailyVerse()
  if (cached) return cached

  try {
    const { data } =
      await apiClient.get<DailyVerseResponseDto>('/bible-verse/daily')
    setCachedDailyVerse(data)
    return data
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null
    throw error
  }
}

/**
 * Ordem de prioridade do card (regras confirmadas pelo usuário em
 * 2026-08-01):
 *   1. devocional cadastrado no admin, se houver;
 *   2. senão, o versículo público AO VIVO da API bíblica;
 *   3. se esse também falhar, `null` -> empty state.
 *
 * Nunca mais existe conteúdo estático de reserva: é melhor o card assumir
 * que está sem conteúdo do que exibir um texto fixo que o visitante não
 * consegue distinguir do versículo real do dia.
 */
async function fetchVersiculoDoDia(): Promise<VersiculoDoDia | null> {
  const devotional = await fetchRandomDevotional()
  if (devotional) {
    return {
      reference: devotional.verseReference,
      text: devotional.verseText,
      message: devotional.message,
      version: null,
    }
  }

  const verse = await fetchDailyVerse()
  if (!verse) return null

  return {
    reference: verse.reference,
    text: verse.text,
    message: null,
    version: verse.version,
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

async function fetchEventGallery(): Promise<EventGalleryResponse> {
  const { data } = await apiClient.get<EventGalleryResponse>('/event-gallery')
  return data
}

function EssenciaCard({
  icon: Icon,
  title,
  eyebrow = 'Nossa essência',
  delayMs,
  children,
}: {
  icon: typeof BookOpenText
  title: string
  eyebrow?: string
  delayMs: number
  children: React.ReactNode
}) {
  const tiltRef = useTiltCard<HTMLDivElement>()

  return (
    <Reveal delayMs={delayMs}>
      <article ref={tiltRef} className="essencia-card tilt-card">
        <div className="essencia-icon" aria-hidden="true">
          <Icon strokeWidth={1.7} />
        </div>
        <span className="eyebrow">{eyebrow}</span>
        <h3 className="text-ink">{title}</h3>
        {children}
      </article>
    </Reveal>
  )
}

/** Card "Devocional do dia" (eyebrow "Versículo do dia") — devocional
 *  cadastrado manualmente ou, na ausência de um, versículo buscado de uma
 *  API bíblica externa com fallback estático (ver
 *  specs/devocional-versiculo-do-dia.md; substitui o antigo card
 *  "Mensagens" de specs/site-v2-content-expansion.md, Fase 5a).
 *
 *  Prioridade: devocional do admin > versículo público ao vivo > empty
 *  state. Desde 2026-08-01 o card PODE ficar vazio — o versículo estático de
 *  reserva foi removido a pedido do usuário, porque o visitante não tinha
 *  como distinguir aquele texto fixo do versículo real do dia.
 *
 *  Versículo longo demais pro card trunca e expande num modal ao clicar
 *  (mesma estilização visual do card, fundo desfocado). */
function VersiculoDoDiaCard({ delayMs }: { delayMs: number }) {
  const { status, data } = useSingleResource(fetchVersiculoDoDia)
  const [dialogOpen, setDialogOpen] = useState(false)
  const isLong = data !== null && data.text.length > VERSE_EXPAND_THRESHOLD

  return (
    <EssenciaCard
      icon={BookOpenText}
      title="Devocional do dia"
      eyebrow="Versículo do dia"
      delayMs={delayMs}
    >
      {status === 'loading' && (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      )}
      {status === 'error' && (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Não foi possível carregar o versículo de hoje.
        </p>
      )}
      {status === 'empty' && (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Nenhum versículo disponível no momento.
        </p>
      )}
      {status === 'success' && data && !isLong && (
        <>
          <blockquote className="essencia-quote">
            &ldquo;{data.text}&rdquo;
          </blockquote>
          <p className="font-semibold text-ink">{data.reference}</p>
          {data.message ? <p>{data.message}</p> : null}
        </>
      )}
      {status === 'success' && data && isLong && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <button
              type="button"
              className="flex flex-col gap-2 text-left"
              aria-label={`Ler ${data.reference} na íntegra`}
            >
              <blockquote className="essencia-quote line-clamp-3">
                &ldquo;{data.text}&rdquo;
              </blockquote>
              <p className="font-semibold text-ink">{data.reference}</p>
              <span className="text-xs" style={{ color: 'var(--muted)' }}>
                Clique para ler na íntegra
              </span>
            </button>
          </DialogTrigger>
          <DialogContent
            overlayClassName="backdrop-blur-md"
            className={cn(
              'essencia-card essencia-verse-modal',
              'max-w-md rounded-none border-0 bg-transparent shadow-none',
            )}
          >
            <DialogTitle className="sr-only">{data.reference}</DialogTitle>
            <blockquote className="essencia-quote">
              &ldquo;{data.text}&rdquo;
            </blockquote>
            <p className="font-semibold text-ink">{data.reference}</p>
            {data.message ? <p>{data.message}</p> : null}
            {data.version ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Versão: {data.version.toUpperCase()}
              </p>
            ) : null}
          </DialogContent>
        </Dialog>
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
        <div className="flex flex-col items-center gap-1 text-center">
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

/** Card "Galeria do evento" — fotos do evento já realizado mais recente com
 *  `CarouselImage.linkedPostId` preenchido (ver
 *  specs/site-v2-content-expansion.md, Fase 5d: `GET /event-gallery`
 *  escolhe esse evento no backend, o card só exibe). Tira do estado
 *  "success" só quando existe evento com pelo menos uma foto ativa
 *  vinculada — a checagem de `result.event` dentro do `? :` já estreita o
 *  tipo do objeto devolvido pra `event: PostResponse` (não-nulo), evitando
 *  `!` espalhado no JSX abaixo. Miniaturas abrem um `Dialog` com a galeria
 *  completa (spec permite Dialog/Sheet em vez de rota própria pro volume
 *  esperado). */
function GaleriaDoEventoCard({ delayMs }: { delayMs: number }) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const { status, data } = useSingleResource<{
    event: PostResponse
    images: CarouselImageResponse[]
  }>(async () => {
    const result = await fetchEventGallery()
    return result.event && result.images.length > 0
      ? { event: result.event, images: result.images }
      : null
  })

  return (
    <EssenciaCard icon={ImageIcon} title="Galeria do evento" delayMs={delayMs}>
      {status === 'loading' && (
        <div className="flex gap-2">
          <Skeleton className="h-14 w-14 rounded-xl" />
          <Skeleton className="h-14 w-14 rounded-xl" />
          <Skeleton className="h-14 w-14 rounded-xl" />
          <Skeleton className="h-14 w-14 rounded-xl" />
        </div>
      )}
      {status === 'error' && (
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Não foi possível carregar a galeria do evento.
        </p>
      )}
      {status === 'empty' && (
        <div className="flex flex-col items-center gap-1 text-center">
          <ImageOff
            size={22}
            strokeWidth={1.75}
            style={{ color: 'var(--muted)' }}
            aria-hidden="true"
          />
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Nenhuma foto de evento disponível ainda.
          </p>
        </div>
      )}
      {status === 'success' && data && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <p className="truncate font-semibold text-ink">{data.event.title}</p>
          <DialogTrigger asChild>
            <button
              type="button"
              className="essencia-gallery-strip"
              aria-label={`Ver todas as fotos de ${data.event.title}`}
            >
              {data.images.slice(0, 4).map((image) => (
                <img
                  key={image.id}
                  src={image.imageUrl}
                  alt={image.caption ?? data.event.title}
                  className="essencia-gallery-thumb"
                  loading="lazy"
                />
              ))}
            </button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{data.event.title}</DialogTitle>
              <DialogDescription>
                {data.images.length}{' '}
                {data.images.length === 1 ? 'foto' : 'fotos'} deste evento.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {data.images.map((image) => (
                <img
                  key={image.id}
                  src={image.imageUrl}
                  alt={image.caption ?? data.event.title}
                  className="h-28 w-full rounded-lg object-cover"
                  loading="lazy"
                />
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </EssenciaCard>
  )
}

/**
 * Mini-widget da seção "Nossa essência" — 4 cards com dado real (Devocional
 * do dia/Cartas Gceu/Agenda hoje/Galeria do evento), ver
 * specs/site-v2-content-expansion.md, Fases 5a-5d, e
 * specs/devocional-versiculo-do-dia.md (renomeação + versículo por API).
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
          <VersiculoDoDiaCard delayMs={0} />
          <CartasGceuCard delayMs={80} />
          <AgendaHojeCard delayMs={160} />
          <GaleriaDoEventoCard delayMs={240} />
        </div>
      </div>
    </section>
  )
}
