import { trackClick } from '../lib/analytics'
import { useContactModalStore } from '../store/contact-modal.store'

const NAV_LINKS = [
  { href: '#sobre', label: 'A igreja' },
  { href: '#ministerios', label: 'Ministérios' },
  { href: '#eventos', label: 'Eventos' },
]

// Links sociais sem valor real cadastrado no projeto ainda — mantidos como
// placeholder visível (`href="#"`), decisão explícita do usuário (ver
// specs/site-mockup-fidelity-redesign.md, "Decisões sobre conteúdo real",
// item 3). Preencher com URLs reais assim que o usuário as fornecer.
const SOCIAL_LINKS = ['Instagram', 'YouTube', 'WhatsApp']

/** Rodapé — 4 colunas (marca, navegação, redes, contato), ver `.footer-grid` em src/index.css. */
export function SiteFooter() {
  const openContactModal = useContactModalStore((state) => state.open)

  function handleSendMessage() {
    trackClick('footer-cta')
    openContactModal()
  }

  return (
    <footer>
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="brand">
              <span className="logo-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path
                    d="M10.5 2h3v7h6v3h-6v10h-3V12h-6V9h6V2Z"
                    fill="url(#footer-logo-gradient)"
                  />
                  <defs>
                    <linearGradient
                      id="footer-logo-gradient"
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
            </div>
            <p className="max-w-[360px]">
              Uma presença digital acolhedora, moderna e focada em levar pessoas
              a um próximo passo de fé e comunidade.
            </p>
          </div>

          <div>
            <h4 className="text-ink">Navegação</h4>
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </div>

          <div>
            <h4 className="text-ink">Conecte-se</h4>
            {SOCIAL_LINKS.map((label) => (
              <a key={label} href="#">
                {label}
              </a>
            ))}
          </div>

          <div>
            <h4 className="text-ink">Contato</h4>
            <p>Guiricema, Minas Gerais</p>
            <a
              href="#contato"
              onClick={(event) => {
                event.preventDefault()
                handleSendMessage()
              }}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              Enviar mensagem
            </a>
          </div>
        </div>

        <div className="copyright">
          <span>
            © {new Date().getFullYear()} IMW Guiricema — todos os direitos
            reservados.
          </span>
          <span>Guiricema · Minas Gerais</span>
        </div>
      </div>
    </footer>
  )
}
