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
 * Galeria — faixa de fotos com scroll horizontal (sem coverflow 3D, esse
 * fica reservado ao carrossel cinematográfico "Experiência IMW"), inserida
 * logo após ele no fluxo (ver specs/site-mockup-fidelity-redesign.md —
 * seção não existe no mockup, preservada por ter dado real). Reskin pra
 * paleta glass/gold/blue.
 */
export default function CarouselImagesStrip() {
  const { status, data, refetch } = useApiResource(fetchCarouselImages, [])

  return (
    <section
      id="galeria"
      className="section !pt-0"
      aria-labelledby="galeria-heading"
    >
      <div className="container">
        <Reveal className="max-w-[60ch]">
          <span className="eyebrow">Galeria</span>
          <h2 id="galeria-heading" className="section-title text-ink">
            Momentos da nossa comunidade
          </h2>
          <p className="section-copy">
            Cultos, batismos e encontros que marcam a caminhada da nossa igreja
            em Guiricema.
          </p>
        </Reveal>

        {status === 'loading' && (
          <div className="mt-10 flex gap-5 overflow-hidden">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton
                key={index}
                className="h-64 w-[19rem] flex-shrink-0 rounded-2xl sm:h-80 sm:w-[24rem]"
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
          <div className="fallback-card mt-10">
            <EmptyState
              icon={ImageOff}
              title="Imagem temporariamente indisponível"
              description="O conteúdo permanece acessível enquanto preparamos novas imagens para a galeria."
            />
          </div>
        )}

        {status === 'success' && (
          <Reveal delayMs={80}>
            <div
              className="no-scrollbar flex gap-5 overflow-x-auto pb-3"
              style={{ scrollSnapType: 'x mandatory' }}
            >
              {data.map((image) => (
                <figure
                  key={image.id}
                  className="group relative h-64 w-[19rem] flex-shrink-0 overflow-hidden rounded-2xl border border-border sm:h-80 sm:w-[24rem]"
                  style={{ scrollSnapAlign: 'center' }}
                >
                  <img
                    src={image.imageUrl}
                    alt={image.caption ?? 'Foto da comunidade'}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    loading="lazy"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050914]/90 via-[#050914]/10 to-transparent opacity-90 transition-opacity duration-300 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                  {image.caption ? (
                    <figcaption className="absolute inset-x-0 bottom-0 px-5 py-4 text-[0.78rem] uppercase tracking-[0.06em] text-ink">
                      {image.caption}
                    </figcaption>
                  ) : null}
                </figure>
              ))}
            </div>
          </Reveal>
        )}
      </div>
    </section>
  )
}
