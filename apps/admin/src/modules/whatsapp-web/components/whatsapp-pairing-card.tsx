import { Skeleton } from '@imw/ui-kit'
import { CircleAlert, CircleCheck, Loader2 } from 'lucide-react'

import type { WhatsAppWebConnectionStatus } from '../store/whatsapp-web-connection.store'
import { WhatsAppQrCode } from './whatsapp-qr-code'

export interface WhatsAppPairingCardProps {
  status: WhatsAppWebConnectionStatus
  qrCode: string | null
  /** Motivo real reportado pelo backend (`lastError` do snapshot) — quando
   *  existe, é mostrado no lugar do texto genérico de `auth_failure`. Sem
   *  isso a tela dizia sempre "sessão expirou" mesmo quando a causa era
   *  outra (Chromium ausente, sessão que não respondeu, ver
   *  `WhatsAppWebClientService.armInitWatchdog`). */
  lastError?: string | null
  /** Reconexão pedida e ainda sem desfecho — ver `awaitingQr` no store. */
  awaitingQr?: boolean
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
  lastError,
  awaitingQr,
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

  // Reconexão pedida e ainda sem desfecho — o backend responde
  // `disconnected` de propósito enquanto a sessão reinicia, e o QR só chega
  // depois pelo WS. Sem este estado a tela voltava a dizer "use Reconectar"
  // logo após o clique, como se nada tivesse acontecido.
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
          Reiniciando a sessão do canal alternativo — o QR Code aparece aqui
          assim que o WhatsApp Web responder (pode levar até 1 minuto).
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
            ? // Mensagem real do backend quando existe (ex.: "não respondeu
              // em 90s", "Chromium não encontrado") — o texto genérico de
              // "sessão expirou" só cobre um dos motivos possíveis.
              (lastError ??
              'Sessão do canal alternativo expirou — use "Reconectar" ao lado para gerar um novo QR.')
            : 'Canal alternativo desconectado — use "Reconectar" ao lado para gerar um novo QR.'}
        </p>
      </div>
    )
  }

  return null
}
