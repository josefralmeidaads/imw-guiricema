import { Skeleton } from '@imw/ui-kit'
import { lazy, Suspense } from 'react'

import { NewContentBanner } from './components/new-content-banner'
import { ArchDivider } from './features/home/arch-divider'
import { Hero } from './features/home/hero'
import { Marquee } from './features/home/marquee'

// Abaixo da dobra: code-split para não pesar o bundle inicial (Hero/Marquee
// carregam direto, ver apps/site/CLAUDE.md "Performance é prioridade").
const CarouselImagesStrip = lazy(
  () => import('./features/home/carousel-images-strip'),
)
const EventsCarousel = lazy(() => import('./features/home/events-carousel'))
const NewsGrid = lazy(() => import('./features/home/news-grid'))

function SectionSkeleton() {
  return (
    <div className="mx-auto flex max-w-[1180px] gap-4 px-[6vw] py-14">
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

export function App() {
  return (
    <div className="min-h-screen bg-parchment">
      <NewContentBanner />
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

      <footer className="bg-ink px-6 py-9 text-center text-sm text-[#9AA1B8]">
        Igreja Metodista de Guiricema — todos os direitos reservados.
      </footer>
    </div>
  )
}
