import { CardDescription, CardHeader, CardTitle, Separator } from '@imw/ui-kit'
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
 *  módulo em arquivos diferentes. Polimento 2026-07-13: sombra sutil na caixa
 *  de ícone (`shadow-sm`) + leve escala no hover do card inteiro (o `Card`
 *  consumidor já tem `hover:shadow-md`, aqui só a caixa de ícone acompanha
 *  com `transition-transform`) e espaçamento levemente maior entre
 *  título/descrição — sem inventar token novo, só reforça o que já existia. */
export function SectionCardHeader({
  icon: Icon,
  accentColor,
  title,
  description,
}: SectionCardHeaderProps) {
  return (
    <CardHeader className="gap-0">
      <div className="flex items-center gap-3 pb-3.5">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-sm transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          style={{ backgroundColor: `${accentColor}1F`, color: accentColor }}
          aria-hidden="true"
        >
          <Icon size={18} strokeWidth={1.75} />
        </span>
        <CardTitle>{title}</CardTitle>
      </div>
      <Separator />
      <CardDescription className="pt-2.5">{description}</CardDescription>
    </CardHeader>
  )
}
