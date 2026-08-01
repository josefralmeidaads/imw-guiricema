import { Skeleton } from '@imw/ui-kit'
import { CircleAlert, CircleCheck, Loader2 } from 'lucide-react'

import { WhatsAppQrCode } from '../../whatsapp-web/components/whatsapp-qr-code'
import type { WhatsAppWebConnectionStatus } from '../store/whatsapp-web-louvor-connection.store'

export interface WhatsAppWebLouvorPairingCardProps {
  status: WhatsAppWebConnectionStatus
  qrCode: string | null
  /** Motivo real reportado pelo backend -- ver a mesma prop no card de
   *  Midia (whatsapp-web/components/whatsapp-pairing-card.tsx). */
  lastError?: string | null
  /** Reconexao pedida e ainda sem desfecho -- ver `awaitingQr` no store. */
  awaitingQr?: boolean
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
  lastError,
  awaitingQr,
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

  // Ver o card de Midia: o backend responde `disconnected` de proposito
  // enquanto a sessao reinicia, entao sem este estado a tela voltava a dizer
  // "use Reconectar" logo apos o clique.
  if (awaitingQr && status === 'disconnected') {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-info/30 bg-info/10 p-3.5 shadow-sm">
        <Loader2
          size={20}
          strokeWidth={1.75}
          className="shrink-0 animate-spin text-info motion-reduce:animate-none"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-ink">
          Reiniciando a sessao do canal alternativo (Louvor) -- o QR Code
          aparece aqui assim que o WhatsApp Web responder (pode levar ate 1
          minuto).
        </p>
      </div>
    )
  }

  if (status === 'auth_failure' || status === 'disconnected') {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-3.5 shadow-sm">
        <CircleAlert
          size={20}
          strokeWidth={1.75}
          className="mt-0.5 shrink-0 text-warning"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-ink">
          {status === 'auth_failure'
            ? (lastError ??
              'Sessao do canal alternativo (Louvor) expirou -- use "Reconectar" ao lado para gerar um novo QR.')
            : 'Canal alternativo (Louvor) desconectado -- use "Reconectar" ao lado para gerar um novo QR.'}
        </p>
      </div>
    )
  }

  return null
}
