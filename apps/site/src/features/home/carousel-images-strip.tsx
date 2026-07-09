import { EmptyState, ErrorFallback, Skeleton } from '@imw/ui-kit'
import { ImageOff } from 'lucide-react'

import { Reveal } from '../../components/reveal'
import { useApiResource } from '../../hooks/use-api-resource'
import { apiClient } from '../../lib/api-client'
import type { CarouselImageResponse } from '../../types/api'

async function fetchCarouselImages(): Promise<CarouselImageResponse[]> {
  const { data } =
    await apiClient.get<CarouselImageResponse[]>('/carousel-images')
  return [...data].sort((a, b) => a.order - b.order)
}

/**
 * Faixa de fotos entre o Hero e a agenda de eventos — decisão de design:
 * scroll horizontal simples (sem coverflow 3D), o coverflow fica reservado
 * para a seção de eventos, que é o motivo visual mais elaborado da home.
 */
export default function CarouselImagesStrip() {
  const { status, data, refetch } = useApiResource(fetchCarouselImages, [])

  return (
    <section
      className="mx-auto max-w-[1180px] px-[6vw] py-[5.5rem]"
      aria-labelledby="galeria-heading"
    >
      <Reveal className="mb-8 max-w-[60ch]">
        <span className="font-mono text-xs uppercase tracking-[0.12em] text-gold">
          Galeria
        </span>
        <h2
          id="galeria-heading"
          className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-medium text-ink"
        >
          Momentos da nossa comunidade
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#5B6072]">
          Cultos, batismos e encontros que marcam a caminhada da nossa igreja em
          Guiricema.
        </p>
      </Reveal>

      {status === 'loading' && (
        <div className="flex gap-5 overflow-hidden">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton
              key={index}
              className="h-64 w-[19rem] flex-shrink-0 rounded-xl sm:h-80 sm:w-[24rem]"
            />
          ))}
        </div>
      )}

      {status === 'error' && (
        <ErrorFallback
          onRetry={refetch}
          title="Não foi possível carregar a galeria"
        />
      )}

      {status === 'empty' && (
        <div className="rounded-xl border border-dashed border-gold/30 bg-ink/[0.02]">
          <EmptyState
            icon={ImageOff}
            title="Ainda não há fotos na galeria"
            description="Assim que novas imagens forem publicadas pela administração, elas aparecem aqui."
          />
        </div>
      )}

      {status === 'success' && (
        <Reveal>
          <div
            className="carousel-track flex gap-5 overflow-x-auto pb-3"
            style={{ scrollSnapType: 'x mandatory' }}
          >
            {data.map((image) => (
              <figure
                key={image.id}
                className="group relative h-64 w-[19rem] flex-shrink-0 overflow-hidden rounded-xl border border-ink/10 bg-white shadow-[0_18px_40px_-24px_rgba(27,37,64,0.45)] transition-shadow duration-300 hover:shadow-[0_22px_48px_-20px_rgba(27,37,64,0.55)] sm:h-80 sm:w-[24rem]"
                style={{ scrollSnapAlign: 'center' }}
              >
                <img
                  src={image.imageUrl}
                  alt={image.caption ?? 'Foto da comunidade'}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  loading="lazy"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-95"
                  aria-hidden="true"
                />
                {image.caption ? (
                  <figcaption className="absolute inset-x-0 bottom-0 px-5 py-4 font-mono text-[0.78rem] uppercase tracking-[0.06em] text-parchment">
                    {image.caption}
                  </figcaption>
                ) : null}
              </figure>
            ))}
          </div>
        </Reveal>
      )}
    </section>
  )
}
