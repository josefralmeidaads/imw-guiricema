import { Skeleton } from '@imw/ui-kit'
import { lazy, Suspense } from 'react'

import { ContactModal } from './components/contact-modal'
import { NewContentBanner } from './components/new-content-banner'
import { PostEngagementModal } from './components/post-engagement-modal'
import { SiteFooter } from './components/site-footer'
import { SiteHeader } from './components/site-header'
import { Hero } from './features/home/hero'
import { usePageViewTracking } from './hooks/use-page-view-tracking'
import { useTimeOnPageBeacon } from './hooks/use-time-on-page-beacon'

// Abaixo da dobra: code-split para não pesar o bundle inicial (Header/Hero
// carregam direto, ver apps/site/CLAUDE.md "Performance é prioridade").
const CinematicCarousel = lazy(() =>
  import('./features/home/cinematic-carousel').then((mod) => ({
    default: mod.CinematicCarousel,
  })),
)
const CarouselImagesStrip = lazy(
  () => import('./features/home/carousel-images-strip'),
)
const Cultos = lazy(() =>
  import('./features/home/cultos').then((mod) => ({ default: mod.Cultos })),
)
const Sobre = lazy(() =>
  import('./features/home/sobre').then((mod) => ({ default: mod.Sobre })),
)
const Ministerios = lazy(() =>
  import('./features/home/ministerios').then((mod) => ({
    default: mod.Ministerios,
  })),
)
const EventsCarousel = lazy(() => import('./features/home/events-carousel'))
const FallbackShowcase = lazy(() =>
  import('./features/home/fallback-showcase').then((mod) => ({
    default: mod.FallbackShowcase,
  })),
)
const NewsGrid = lazy(() => import('./features/home/news-grid'))
const CtaPanel = lazy(() =>
  import('./features/home/cta-panel').then((mod) => ({
    default: mod.CtaPanel,
  })),
)

function SectionSkeleton() {
  // Mesmo padding vertical das seções reais (`.section{padding:112px 0}`,
  // ver src/index.css) para não dar salto de layout quando o chunk lazy
  // troca o fallback pelo conteúdo.
  return (
    <div className="section">
      <div className="container flex gap-4">
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  )
}

/**
 * Home — reconstrução de fidelidade estrita ao mockup fornecido pelo
 * usuário (ver specs/site-mockup-fidelity-redesign.md). Ordem das seções
 * espelha o mockup exatamente: header fixo, hero, carrossel cinematográfico,
 * galeria (dado real, não está no mockup), cultos, sobre, ministérios,
 * eventos (dado real), fallbacks de produção (vitrine estática, id
 * "empty-states"), notícias (dado real, não está no mockup), CTA de
 * contato, footer.
 */
export function App() {
  usePageViewTracking()
  useTimeOnPageBeacon()

  return (
    <div className="min-h-screen">
      <NewContentBanner />
      <PostEngagementModal />
      <ContactModal />

      <SiteHeader />

      <main>
        <Hero />

        <Suspense fallback={<SectionSkeleton />}>
          <CinematicCarousel />
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <CarouselImagesStrip />
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <Cultos />
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <Sobre />
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <Ministerios />
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <EventsCarousel />
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <FallbackShowcase />
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <NewsGrid />
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <CtaPanel />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  )
}
