import { Skeleton } from '@imw/ui-kit'
import { lazy, Suspense, useEffect } from 'react'
import { useLocation } from 'react-router-dom'

import { Hero } from '../features/home/hero'

// Abaixo da dobra: code-split para não pesar o bundle inicial (Header/Hero
// carregam direto, ver apps/site/CLAUDE.md "Performance é prioridade").
const CinematicCarousel = lazy(() =>
  import('../features/home/cinematic-carousel').then((mod) => ({
    default: mod.CinematicCarousel,
  })),
)
const CarouselImagesStrip = lazy(
  () => import('../features/home/carousel-images-strip'),
)
const Cultos = lazy(() =>
  import('../features/home/cultos').then((mod) => ({ default: mod.Cultos })),
)
const Sobre = lazy(() =>
  import('../features/home/sobre').then((mod) => ({ default: mod.Sobre })),
)
const EssenciaWidget = lazy(() =>
  import('../features/home/essencia-widget').then((mod) => ({
    default: mod.EssenciaWidget,
  })),
)
const Ministerios = lazy(() =>
  import('../features/home/ministerios').then((mod) => ({
    default: mod.Ministerios,
  })),
)
const EventsCarousel = lazy(() => import('../features/home/events-carousel'))
const FallbackShowcase = lazy(() =>
  import('../features/home/fallback-showcase').then((mod) => ({
    default: mod.FallbackShowcase,
  })),
)
const NewsGrid = lazy(() => import('../features/home/news-grid'))
const CtaPanel = lazy(() =>
  import('../features/home/cta-panel').then((mod) => ({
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
 * espelha o mockup exatamente: hero, carrossel cinematográfico, galeria
 * (dado real, não está no mockup), cultos, sobre, mini-widget "Nossa
 * essência" (Mensagens/Cartas Gceu/Agenda hoje — dado real, não está no
 * mockup, ver specs/site-v2-content-expansion.md, Fase 5c), ministérios,
 * eventos (dado real), fallbacks de produção (vitrine estática, id
 * "empty-states"), notícias (dado real, não está no mockup), CTA de
 * contato. Header/footer e os overlays globais (banner, modais) vivem em
 * App.tsx, fora desta página — compartilhados com qualquer outra rota (ver
 * specs/site-v2-content-expansion.md, Fase 2).
 */
export function Home() {
  const { hash } = useLocation()

  // Navegação client-side de volta pra home com hash (ex.: "Voltar aos
  // ministérios" saindo de /ministerios/:slug) não faz o scroll nativo do
  // navegador — react-router não faz isso sozinho, diferente de um link
  // `<a href="#id">` dentro da mesma página (esse continua funcionando via
  // comportamento nativo, sem passar por aqui).
  useEffect(() => {
    if (!hash) return
    const target = document.getElementById(hash.slice(1))
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [hash])

  return (
    <>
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
        <EssenciaWidget />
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
    </>
  )
}
