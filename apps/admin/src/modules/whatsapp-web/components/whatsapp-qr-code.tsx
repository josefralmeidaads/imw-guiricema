import { QRCodeSVG } from 'qrcode.react'

interface WhatsAppQrCodeProps {
  value: string
}

/**
 * Renderiza o QR de pareamento do canal alternativo (whatsapp-web.js) — ver
 * specs/whatsapp-web-notificacao.md. O `bgColor`/`fgColor` fixos (preto sobre
 * branco) são uma exceção deliberada à regra de "nunca hex fixo" do design
 * system (ver apps/admin/CLAUDE.md): um QR code é um artefato do mundo real
 * que precisa de contraste garantido pra ser lido por QUALQUER câmera de
 * celular, independente do tema ativo no admin — mesma categoria de exceção
 * do `GoogleIcon` (autenticidade/legibilidade do artefato pesa mais que o
 * token de tema aqui). O CARD ao redor do QR usa tokens semânticos
 * normalmente.
 */
export function WhatsAppQrCode({ value }: WhatsAppQrCodeProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-surface p-4 shadow-sm">
      <div className="rounded-md bg-white p-2">
        <QRCodeSVG
          value={value}
          size={176}
          bgColor="#ffffff"
          fgColor="#000000"
        />
      </div>
      <p className="max-w-[240px] text-center text-xs text-muted">
        Escaneie com o WhatsApp do número de contingência: Aparelhos conectados
        → Conectar um aparelho.
      </p>
    </div>
  )
}
