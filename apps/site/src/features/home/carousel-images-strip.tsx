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
      className="mx-auto max-w-[1180px] px-[6vw] py-14"
      aria-labelledby="galeria-heading"
    >
      <Reveal className="mb-8">
        <span className="font-mono text-xs uppercase tracking-[0.12em] text-gold">
          Galeria
        </span>
        <h2
          id="galeria-heading"
          className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-medium text-ink"
        >
          Momentos da nossa comunidade
        </h2>
      </Reveal>

      {status === 'loading' && (
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-40 w-64 flex-shrink-0" />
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
        <EmptyState
          icon={ImageOff}
          title="Ainda não há fotos na galeria"
          description="Assim que novas imagens forem publicadas pela administração, elas aparecem aqui."
        />
      )}

      {status === 'success' && (
        <Reveal>
          <div
            className="carousel-track flex gap-4 overflow-x-auto pb-2"
            style={{ scrollSnapType: 'x mandatory' }}
          >
            {data.map((image) => (
              <figure
                key={image.id}
                className="relative h-40 w-64 flex-shrink-0 overflow-hidden rounded-md border border-ink/10 bg-white"
                style={{ scrollSnapAlign: 'center' }}
              >
                <img
                  src={image.imageUrl}
                  alt={image.caption ?? 'Foto da comunidade'}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                {image.caption ? (
                  <figcaption className="absolute inset-x-0 bottom-0 bg-ink/70 px-3 py-1.5 text-xs text-parchment">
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
