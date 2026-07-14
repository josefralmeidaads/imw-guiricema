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
  cn,
  Skeleton,
} from '@imw/ui-kit'
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleOff,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react'
import { useState } from 'react'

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
  /** Aciona a reconexão manual (`useWhatsAppWebStatus().reconnect`) — quando
   *  omitido, nenhum botão "Reconectar" é renderizado (ex.: tela sem RBAC de
   *  escrita, se algum dia este indicador for reaproveitado em modo
   *  read-only). */
  onReconnect?: () => void
  /** `true` enquanto a chamada de reconexão está em andamento — desabilita o
   *  botão e troca o rótulo/ícone por feedback de carregamento (ver
   *  specs/whatsapp-web-notificacao.md, "reconexão manual"). */
  isReconnecting?: boolean
  /** Aciona a desconexão explícita (`useWhatsAppWebStatus().disconnect`) —
   *  quando omitido, nenhum botão "Desconectar" é renderizado (mesmo
   *  princípio de `onReconnect` acima). Só aparece quando `status ===
   *  'connected'` (ver specs/whatsapp-web-notificacao.md, "botão
   *  desconectar") — passa por um `AlertDialog` de confirmação antes de
   *  chamar, já que afeta o canal compartilhado por todo mundo que usa a
   *  tela. */
  onDisconnect?: () => void
  /** `true` enquanto a chamada de desconexão está em andamento. */
  isDisconnecting?: boolean
}

/** Badge de status do canal alternativo (whatsapp-web.js) — ver
 * specs/whatsapp-web-notificacao.md. Cores só via tokens semânticos
 * (variant do Badge), nunca hex fixo. Estado 'loading' (antes do 1º
 * snapshot chegar, via REST ou WS) renderiza um skeleton do mesmo formato
 * do badge final, nunca o texto "Desconectado" como se já fosse um fato
 * confirmado (ver "Estados de UI obrigatórios", CLAUDE.md raiz).
 *
 * Quando `status` é `disconnected` ou `auth_failure` — os dois casos em que
 * o client pode estar preso sem nenhum jeito de recuperar sozinho (ver
 * "reconexão manual" na spec) — mostra um botão "Reconectar" ao lado do
 * badge, se `onReconnect` foi informado. */
export function WhatsAppWebStatusIndicator({
  status,
  onReconnect,
  isReconnecting = false,
  onDisconnect,
  isDisconnecting = false,
}: WhatsAppWebStatusIndicatorProps) {
  const [disconnectDialogOpen, setDisconnectDialogOpen] = useState(false)

  if (status === 'loading') {
    return (
      <Skeleton
        className="h-10 w-[180px] rounded-lg"
        aria-label="Carregando status do canal alternativo…"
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
          className={`inline-block ${config.spin ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
        {config.label}
      </Badge>
      {canReconnect ? (
        <button
          type="button"
          onClick={onReconnect}
          disabled={isReconnecting}
          className="flex h-10 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        >
          <RefreshCw
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className={isReconnecting ? 'animate-spin' : undefined}
          />
          {isReconnecting ? 'Reconectando…' : 'Reconectar'}
        </button>
      ) : null}
      {canDisconnect ? (
        <>
          <button
            type="button"
            onClick={() => setDisconnectDialogOpen(true)}
            disabled={isDisconnecting}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <LogOut
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className={isDisconnecting ? 'animate-spin' : undefined}
            />
            {isDisconnecting ? 'Desconectando…' : 'Desconectar'}
          </button>
          <AlertDialog
            open={disconnectDialogOpen}
            onOpenChange={setDisconnectDialogOpen}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Desconectar o canal alternativo?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Esta sessão do WhatsApp Web é compartilhada por todo mundo que
                  usa esta tela — desconectar encerra o acesso pra todos, não só
                  pra você. Será preciso escanear o QR de novo pra reconectar.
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
