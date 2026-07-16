import { Button, Sheet, SheetContent, SheetTitle } from '@imw/ui-kit'
import { Menu } from 'lucide-react'
import { useEffect, useState } from 'react'

import { trackClick } from '../lib/analytics'
import { PILL_PRIMARY } from '../lib/button-styles'
import { useContactModalStore } from '../store/contact-modal.store'

const NAV_ITEMS = [
  { href: '#sobre', label: 'A igreja' },
  { href: '#cultos', label: 'Cultos' },
  { href: '#ministerios', label: 'Ministérios' },
  { href: '#eventos', label: 'Eventos' },
  { href: '#contato', label: 'Contato' },
]

/**
 * Header fixo — porta `header.scrolled` do mockup (blur/opacity ao rolar
 * >20px, ver mockup-reference.html) e a navegação de 5 itens. O menu mobile
 * do mockup é um overlay vanilla full-screen; aqui vira o `Sheet` de
 * `@imw/ui-kit` (pedido explícito da tarefa), que já resolve foco
 * preso/Escape/clique-fora via Radix — só o gatilho (ícone hambúrguer) e o
 * conteúdo (mesma lista de links) precisam ser recriados.
 */
export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const openContactModal = useContactModalStore((state) => state.open)

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 20)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  function handleNavClick(href: string) {
    trackClick(`nav-${href.replace('#', '')}`)
    setMobileOpen(false)
  }

  function handlePlanVisit() {
    trackClick('header-cta')
    setMobileOpen(false)
    openContactModal()
  }

  return (
    <header className={scrolled ? 'scrolled' : undefined}>
      <div className="nav container">
        <a className="brand" href="#inicio" aria-label="IMW Guiricema — início">
          <span className="logo-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M10.5 2h3v7h6v3h-6v10h-3V12h-6V9h6V2Z"
                fill="url(#logo-gradient)"
              />
              <defs>
                <linearGradient
                  id="logo-gradient"
                  x1="4"
                  y1="2"
                  x2="20"
                  y2="22"
                >
                  <stop stopColor="#fff" />
                  <stop offset="1" stopColor="#f7c96b" />
                </linearGradient>
              </defs>
            </svg>
          </span>
          <span className="text-ink">
            IMW Guiricema
            <small>Uma igreja para pertencer</small>
          </span>
        </a>

        <nav
          className="nav-links max-[899px]:hidden"
          aria-label="Navegação principal"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => handleNavClick(item.href)}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <Button
          type="button"
          variant="primary"
          className={`${PILL_PRIMARY} max-[899px]:hidden`}
          onClick={handlePlanVisit}
        >
          Planeje sua visita
        </Button>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="!hidden !rounded-full !border-border !bg-transparent !text-ink max-[899px]:!inline-flex"
            aria-label="Abrir menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </Button>
          <SheetContent className="!border-l-border !bg-[#050914] !text-ink">
            <SheetTitle className="!text-ink">Menu</SheetTitle>
            <nav
              className="mt-8 flex flex-col gap-6 text-lg"
              aria-label="Navegação móvel"
            >
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-ink transition-colors hover:text-gold"
                  onClick={() => handleNavClick(item.href)}
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <Button
              type="button"
              variant="primary"
              className={`${PILL_PRIMARY} mt-auto w-full`}
              onClick={handlePlanVisit}
            >
              Planeje sua visita
            </Button>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
