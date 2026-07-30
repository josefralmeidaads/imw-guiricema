import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  type BadgeProps,
  Button,
  cn,
  Skeleton,
} from '@imw/ui-kit'
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleOff,
  LogOut,
  RefreshCw,
} from 'lucide-react'
import { useState } from 'react'

import type { WhatsAppWebConnectionStatus } from '../store/whatsapp-web-events-connection.store'

/** Sibling de whatsapp-web-louvor/components/whatsapp-web-louvor-status-indicator.tsx. */
const STATUS_CONFIG: Record<
  Exclude<WhatsAppWebConnectionStatus, 'loading'>,
  {
    label: string
    variant: BadgeProps['variant']
    className?: string
    icon: typeof CircleCheck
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
    label: 'Erro de sessao',
    variant: 'outline',
    className: 'border-danger/40 bg-danger/10 text-danger',
    icon: CircleAlert,
  },
}

interface WhatsAppWebEventsStatusIndicatorProps {
  status: WhatsAppWebConnectionStatus
  onReconnect?: () => void
  isReconnecting?: boolean
  onDisconnect?: () => void
  isDisconnecting?: boolean
}

/** Badge de status do WhatsApp (whatsapp-web.js) da Agenda IA -- ver
 *  specs/agenda-whatsapp-ia-eventos.md. Sessao TOTALMENTE separada de
 *  Midia/Louvor, mesmo padrao visual (cores so' via tokens semanticos/variant). */
export function WhatsAppWebEventsStatusIndicator({
  status,
  onReconnect,
  isReconnecting = false,
  onDisconnect,
  isDisconnecting = false,
}: WhatsAppWebEventsStatusIndicatorProps) {
  const [disconnectDialogOpen, setDisconnectDialogOpen] = useState(false)

  if (status === 'loading') {
    return (
      <Skeleton
        className="h-10 w-[180px] rounded-lg"
        aria-label="Carregando status do WhatsApp (Agenda IA)..."
      />
    )
  }

  const config = STATUS_CONFIG[status]
  const StatusIcon = config.icon
  const canReconnect =
    Boolean(onReconnect) &&
    (status === 'disconnected' || status === 'auth_failure')
  const canDisconnect = Boolean(onDisconnect) && status === 'connected'

  const handleConfirmDisconnect = (): void => {
    setDisconnectDialogOpen(false)
    onDisconnect?.()
  }

  return (
    <div className="flex h-10 items-center gap-1.5">
      <Badge
        variant={config.variant}
        className={cn(
          'h-10 items-center gap-1 rounded-lg px-3 shadow-sm',
          config.className,
        )}
      >
        <StatusIcon
          size={14}
          strokeWidth={1.75}
          className="inline-block"
          aria-hidden="true"
        />
        {config.label}
      </Badge>
      {canReconnect ? (
        <Button
          type="button"
          variant="outline"
          onClick={onReconnect}
          disabled={isReconnecting}
          className="h-10 gap-1.5 rounded-lg px-3 py-0 text-sm font-medium shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        >
          <RefreshCw
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className={isReconnecting ? 'animate-spin' : undefined}
          />
          {isReconnecting ? 'Reconectando...' : 'Reconectar'}
        </Button>
      ) : null}
      {canDisconnect ? (
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => setDisconnectDialogOpen(true)}
            disabled={isDisconnecting}
            className="h-10 gap-1.5 rounded-lg px-3 py-0 text-sm font-medium shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <LogOut
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className={isDisconnecting ? 'animate-spin' : undefined}
            />
            {isDisconnecting ? 'Desconectando...' : 'Desconectar'}
          </Button>
          <AlertDialog
            open={disconnectDialogOpen}
            onOpenChange={setDisconnectDialogOpen}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Desconectar o WhatsApp da Agenda IA?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  A automacao para de ouvir o grupo monitorado ate alguem
                  escanear o QR de novo. Nao afeta as sessoes de Midia nem de
                  Louvor.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmDisconnect}>
                  Desconectar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : null}
    </div>
  )
}
