import { CardDescription, CardHeader, CardTitle } from '@imw/ui-kit'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface SectionCardHeaderProps {
  icon: LucideIcon
  accentColor: string
  title: string
  description: ReactNode
}

/** Header de card com ícone em caixa de acento + título + descrição,
 *  reaproveitado pela tabela e pelo gráfico do módulo — mesmo padrão visual
 *  de modules/financeiro/components/dashboard-section.tsx (SectionCardHeader
 *  local daquele arquivo), extraído aqui porque tem 2 consumidores neste
 *  módulo em arquivos diferentes. */
export function SectionCardHeader({
  icon: Icon,
  accentColor,
  title,
  description,
}: SectionCardHeaderProps) {
  return (
    <CardHeader className="gap-0">
      <div className="flex items-center gap-2.5 border-b border-border pb-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: `${accentColor}1F`, color: accentColor }}
          aria-hidden="true"
        >
          <Icon size={18} strokeWidth={1.75} />
        </span>
        <CardTitle>{title}</CardTitle>
      </div>
      <CardDescription className="pt-2">{description}</CardDescription>
    </CardHeader>
  )
}
