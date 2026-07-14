import { Skeleton } from '@imw/ui-kit'
import { CircleAlert, CircleCheck } from 'lucide-react'

import type { WhatsAppWebConnectionStatus } from '../store/whatsapp-web-connection.store'
import { WhatsAppQrCode } from './whatsapp-qr-code'

export interface WhatsAppPairingCardProps {
  status: WhatsAppWebConnectionStatus
  qrCode: string | null
}

/**
 * Casca visual do painel de pareamento do canal alternativo — envolve o
 * MESMO `WhatsAppQrCode` (QR code em si e lógica de pareamento intocados,
 * ver `hooks/use-whatsapp-web-status.ts`) com estados de `skeleton`
 * (antes do 1º snapshot chegar), `erro` (`auth_failure`/`disconnected` —
 * complementa o botão "Reconectar" que já vive ao lado do badge de status
 * na toolbar, não duplica a ação) e `conectado` (confirmação compacta).
 * `'sending'` não tem painel próprio aqui — já é refletido pelo badge de
 * status da toolbar. Renderizado só para quem tem RBAC de mutação
 * (`canEdit`, ver `midia-schedule-table.tsx`) — mesma condição que já
 * habilita `useWhatsAppWebStatus`.
 */
export function WhatsAppPairingCard({
  status,
  qrCode,
}: WhatsAppPairingCardProps) {
  if (status === 'loading') {
    return (
      <div
        className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 shadow-sm"
        aria-label="Carregando status do canal alternativo…"
      >
        <Skeleton className="h-9 w-9 shrink-0 rounded-md" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-3.5 w-48" />
          <Skeleton className="h-3 w-64" />
        </div>
      </div>
    )
  }

  if (status === 'qr_pending' && qrCode) {
    return <WhatsAppQrCode value={qrCode} />
  }

  if (status === 'connected') {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-success/30 bg-success/10 p-3.5 shadow-sm">
        <CircleCheck
          size={20}
          strokeWidth={1.75}
          className="shrink-0 text-success"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-ink">
          Canal alternativo conectado — pronto para enviar mensagens.
        </p>
      </div>
    )
  }

  if (status === 'auth_failure' || status === 'disconnected') {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-warning/30 bg-warning/10 p-3.5 shadow-sm">
        <CircleAlert
          size={20}
          strokeWidth={1.75}
          className="shrink-0 text-warning"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-ink">
          {status === 'auth_failure'
            ? 'Sessão do canal alternativo expirou — use "Reconectar" ao lado para gerar um novo QR.'
            : 'Canal alternativo desconectado — use "Reconectar" ao lado para gerar um novo QR.'}
        </p>
      </div>
    )
  }

  return null
}
