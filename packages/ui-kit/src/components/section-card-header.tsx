import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { CardDescription, CardHeader, CardTitle } from './card'
import { Separator } from './separator'

export interface SectionCardHeaderProps {
  icon: LucideIcon
  accentColor: string
  title: string
  description: ReactNode
}

/**
 * Header de card com ícone em caixa de acento + título + descrição — extraído
 * de `apps/admin/src/modules/escalacoes/components/section-card-header.tsx`
 * (a versão mais completa entre as 4 cópias divergentes que existiam nos
 * módulos do admin: Escalações, Usuários, Financeiro, Segurança) e promovido
 * para `packages/ui-kit` (ver `specs/component-inventory.md` e
 * `specs/admin-redesign-fase-5-demais-paginas.md`, Fase 5.0). Componente puro
 * de apresentação — `accentColor` é um hex arbitrário aplicado via `style`
 * inline pelo chamador (nunca uma classe Tailwind), então não exige nenhum
 * token novo em `tailwind.config.js` de nenhum app consumidor.
 *
 * A migração dos 4 call sites (um por módulo) acontece nas fases seguintes,
 * não aqui — esta promoção só disponibiliza o componente compartilhado.
 */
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
