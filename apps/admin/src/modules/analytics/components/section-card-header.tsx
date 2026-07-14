import { CardDescription, CardHeader, CardTitle } from '@imw/ui-kit'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface SectionCardHeaderProps {
  icon: LucideIcon
  accentColor: string
  title: string
  description: ReactNode
}

/** Header de card com ícone em caixa de acento + título + descrição — mesmo
 * padrão visual de `modules/financeiro/components/dashboard-section.tsx`
 * (`SectionCardHeader` local daquele arquivo) e de
 * `modules/escalacoes/components/section-card-header.tsx`, duplicado aqui
 * (não importado de outro módulo) porque tem 2+ consumidores dentro deste
 * módulo (`visits-trend-chart.tsx`, `top-clicks-table.tsx`). */
export function SectionCardHeader({
  icon: Icon,
  accentColor,
  title,
  description,
}: SectionCardHeaderProps) {
  return (
    <CardHeader className="gap-0">
      <div className="flex items-center gap-3 border-b border-border pb-3.5">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-sm"
          style={{ backgroundColor: `${accentColor}1F`, color: accentColor }}
          aria-hidden="true"
        >
          <Icon size={18} strokeWidth={1.75} />
        </span>
        <CardTitle>{title}</CardTitle>
      </div>
      <CardDescription className="pt-2.5">{description}</CardDescription>
    </CardHeader>
  )
}
