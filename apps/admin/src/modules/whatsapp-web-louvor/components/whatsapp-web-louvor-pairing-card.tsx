import { Skeleton } from '@imw/ui-kit'
import { CircleAlert, CircleCheck } from 'lucide-react'

import { WhatsAppQrCode } from '../../whatsapp-web/components/whatsapp-qr-code'
import type { WhatsAppWebConnectionStatus } from '../store/whatsapp-web-louvor-connection.store'

export interface WhatsAppWebLouvorPairingCardProps {
  status: WhatsAppWebConnectionStatus
  qrCode: string | null
}

/**
 * Sibling de whatsapp-web/components/whatsapp-pairing-card.tsx (Midia) --
 * mesmos 4 estados (skeleton/QR/conectado/erro), sessao TOTALMENTE separada
 * (`useWhatsAppWebLouvorStatus`). Reaproveita `WhatsAppQrCode` (renderizador
 * puro de QR, sem estado/API propria -- so recebe `value`) diretamente do
 * modulo de Midia, o mesmo espirito de reuso de um componente 100%
 * apresentacional sem acoplar a nenhum endpoint de Midia.
 */
export function WhatsAppWebLouvorPairingCard({
  status,
  qrCode,
}: WhatsAppWebLouvorPairingCardProps) {
  if (status === 'loading') {
    return (
      <div
        className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4 shadow-sm"
        aria-label="Carregando status do canal alternativo (Louvor)..."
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
          Canal alternativo (Louvor) conectado -- pronto para enviar mensagens.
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
            ? 'Sessao do canal alternativo (Louvor) expirou -- use "Reconectar" ao lado para gerar um novo QR.'
            : 'Canal alternativo (Louvor) desconectado -- use "Reconectar" ao lado para gerar um novo QR.'}
        </p>
      </div>
    )
  }

  return null
}
