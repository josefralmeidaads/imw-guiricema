import { Skeleton } from '@imw/ui-kit'
import { lazy, Suspense } from 'react'

import { NewContentBanner } from './components/new-content-banner'
import { PostEngagementModal } from './components/post-engagement-modal'
import { ArchDivider } from './features/home/arch-divider'
import { Hero } from './features/home/hero'
import { Marquee } from './features/home/marquee'
import { usePageViewTracking } from './hooks/use-page-view-tracking'
import { useTimeOnPageBeacon } from './hooks/use-time-on-page-beacon'

// Abaixo da dobra: code-split para não pesar o bundle inicial (Hero/Marquee
// carregam direto, ver apps/site/CLAUDE.md "Performance é prioridade").
const CarouselImagesStrip = lazy(
  () => import('./features/home/carousel-images-strip'),
)
const EventsCarousel = lazy(() => import('./features/home/events-carousel'))
const NewsGrid = lazy(() => import('./features/home/news-grid'))

function SectionSkeleton() {
  // Mesmo padding vertical das seções reais (py-[5.5rem], ver
  // carousel-images-strip.tsx/events-carousel.tsx/news-grid.tsx) para não
  // dar salto de layout quando o chunk lazy troca o fallback pelo conteúdo.
  return (
    <div className="mx-auto flex max-w-[1180px] gap-4 px-[6vw] py-[5.5rem]">
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

export function App() {
  usePageViewTracking()
  useTimeOnPageBeacon()

  return (
    <div className="min-h-screen bg-parchment">
      <NewContentBanner />
      <PostEngagementModal />
      <Hero />
      <Marquee />
      <ArchDivider />

      <Suspense fallback={<SectionSkeleton />}>
        <CarouselImagesStrip />
      </Suspense>

      <Suspense fallback={<SectionSkeleton />}>
        <EventsCarousel />
      </Suspense>

      <Suspense fallback={<SectionSkeleton />}>
        <NewsGrid />
      </Suspense>

      <ArchDivider tone="toInk" />

      <footer className="bg-ink px-6 py-10 text-center">
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-gold">
          Igreja Metodista de Guiricema
        </p>
        <p className="mt-2 text-sm text-parchment/70">
          Guiricema · Minas Gerais — todos os direitos reservados.
        </p>
      </footer>
    </div>
  )
}
