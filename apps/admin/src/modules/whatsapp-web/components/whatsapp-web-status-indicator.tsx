import { Badge, type BadgeProps, Skeleton } from '@imw/ui-kit'
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleOff,
  Loader2,
} from 'lucide-react'

import type { WhatsAppWebConnectionStatus } from '../store/whatsapp-web-connection.store'

const STATUS_CONFIG: Record<
  Exclude<WhatsAppWebConnectionStatus, 'loading'>,
  {
    label: string
    variant: BadgeProps['variant']
    className?: string
    icon: typeof CircleCheck
    spin?: boolean
  }
> = {
  connected: { label: 'Conectado', variant: 'success', icon: CircleCheck },
  qr_pending: {
    label: 'Aguardando pareamento',
    variant: 'warning',
    icon: CircleDashed,
  },
  disconnected: { label: 'Desconectado', variant: 'neutral', icon: CircleOff },
  auth_failure: {
    label: 'Erro de sessão',
    variant: 'outline',
    className: 'border-danger/40 bg-danger/10 text-danger',
    icon: CircleAlert,
  },
  sending: { label: 'Enviando…', variant: 'info', icon: Loader2, spin: true },
}

interface WhatsAppWebStatusIndicatorProps {
  status: WhatsAppWebConnectionStatus
}

/** Badge de status do canal alternativo (whatsapp-web.js) — ver
 * specs/whatsapp-web-notificacao.md. Cores só via tokens semânticos
 * (variant do Badge), nunca hex fixo. Estado 'loading' (antes do 1º
 * snapshot chegar, via REST ou WS) renderiza um skeleton do mesmo formato
 * do badge final, nunca o texto "Desconectado" como se já fosse um fato
 * confirmado (ver "Estados de UI obrigatórios", CLAUDE.md raiz). */
export function WhatsAppWebStatusIndicator({
  status,
}: WhatsAppWebStatusIndicatorProps) {
  if (status === 'loading') {
    return (
      <Skeleton
        className="h-[22px] w-[168px] rounded-full"
        aria-label="Carregando status do canal alternativo…"
      />
    )
  }

  const config = STATUS_CONFIG[status]
  const StatusIcon = config.icon

  return (
    <Badge variant={config.variant} className={config.className}>
      <StatusIcon
        size={14}
        strokeWidth={1.75}
        className={`mr-1 inline-block ${config.spin ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      {config.label}
    </Badge>
  )
}
