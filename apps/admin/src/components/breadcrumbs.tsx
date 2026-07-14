import { ChevronRight, Home } from 'lucide-react'
import { Link } from 'react-router-dom'

export interface BreadcrumbItem {
  label: string
  /** Omitido no último item (página atual) e em itens intermediários sem
   *  rota própria (ex.: "Escalações", que não tem `/escalacoes` sozinho —
   *  só os submenus `/escalacoes/midia` e `/escalacoes/louvor`). */
  href?: string
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[]
}

/**
 * Trilha de navegação (breadcrumb) do cabeçalho de página — primeiro
 * consumidor é `modules/escalacoes/midia-schedule-page.tsx` (Fase 4 do
 * redesign shadcn.io), pensado para ser reaproveitado pelas demais telas
 * autenticadas na Fase 5. Vive em `src/components` (não em `components/layout`)
 * porque é renderizado pelo CONTEÚDO de cada página (dentro do `<Outlet/>`),
 * não pelo chrome do `DashboardLayout` — não altera o header do shell nem
 * seu teste E2E de tema/sidebar. Só tokens semânticos (`text-ink`/`text-muted`).
 */
export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center gap-1.5 text-sm"
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1
        return (
          <span key={item.label} className="flex items-center gap-1.5">
            {index === 0 ? (
              <Home
                size={14}
                strokeWidth={1.75}
                aria-hidden="true"
                className="text-muted"
              />
            ) : (
              <ChevronRight
                size={14}
                strokeWidth={1.75}
                aria-hidden="true"
                className="text-muted"
              />
            )}
            {item.href && !isLast ? (
              <Link
                to={item.href}
                className="rounded text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {item.label}
              </Link>
            ) : (
              <span
                aria-current={isLast ? 'page' : undefined}
                className={isLast ? 'font-medium text-ink' : 'text-muted'}
              >
                {item.label}
              </span>
            )}
          </span>
        )
      })}
    </nav>
  )
}
