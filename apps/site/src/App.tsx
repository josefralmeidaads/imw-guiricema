import { BrowserRouter, Route, Routes } from 'react-router-dom'

import { ContactModal } from './components/contact-modal'
import { NewContentBanner } from './components/new-content-banner'
import { PostEngagementModal } from './components/post-engagement-modal'
import { SiteFooter } from './components/site-footer'
import { SiteHeader } from './components/site-header'
import { usePageViewTracking } from './hooks/use-page-view-tracking'
import { useTimeOnPageBeacon } from './hooks/use-time-on-page-beacon'
import { Home } from './pages/home'
import { MinistryPage } from './pages/ministry-page'

/**
 * Header fixo + footer + overlays globais (banner de conteúdo novo, modais
 * de contato/engajamento) vivem aqui, fora de qualquer rota — compartilhados
 * por toda página do site (ver specs/site-v2-content-expansion.md, Fase 2,
 * que introduziu a primeira rota além da home: `/ministerios/:slug`). Home
 * (`./pages/home.tsx`) preserva a reconstrução de fidelidade estrita ao
 * mockup (ver specs/site-mockup-fidelity-redesign.md) exatamente como antes.
 */
export function App() {
  usePageViewTracking()
  useTimeOnPageBeacon()

  return (
    <BrowserRouter>
      <div className="min-h-screen">
        <NewContentBanner />
        <PostEngagementModal />
        <ContactModal />

        <SiteHeader />

        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/ministerios/:slug" element={<MinistryPage />} />
          </Routes>
        </main>

        <SiteFooter />
      </div>
    </BrowserRouter>
  )
}
