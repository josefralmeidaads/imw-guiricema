import type { NotifyLouvorScheduleWhatsAppResult } from '@imw/shared'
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
  Button,
} from '@imw/ui-kit'
import { CheckCircle2, CircleAlert, CircleSlash } from 'lucide-react'
import { useState } from 'react'

const STATUS_CONFIG: Record<
  NotifyLouvorScheduleWhatsAppResult['status'],
  {
    label: string
    variant: 'success' | 'warning' | 'outline'
    className?: string
    icon: typeof CheckCircle2
  }
> = {
  sent: { label: 'Enviado', variant: 'success', icon: CheckCircle2 },
  skipped: { label: 'Pulado', variant: 'warning', icon: CircleSlash },
  error: {
    label: 'Erro',
    variant: 'outline',
    className: 'border-danger/40 bg-danger/10 text-danger',
    icon: CircleAlert,
  },
}

interface LouvorWhatsAppWebNotifyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  periodLabel: string
  /** Canal alternativo (sessao PROPRIA de Louvor) -- tambem sincrono aqui
   *  (escopo reduzido, ver notify-louvor-schedule-whatsapp.use-case.ts):
   *  diferente do canal alternativo de Midia, NAO ha progresso em tempo real
   *  via WS, o resultado completo volta direto da chamada. */
  notifyWhatsAppWeb: () => Promise<NotifyLouvorScheduleWhatsAppResult[]>
}

/**
 * Sibling de LouvorWhatsAppNotifyDialog -- mesmo formato reduzido de 2
 * estagios, so muda o texto (canal alternativo em vez de Twilio) e a funcao
 * chamada.
 */
export function LouvorWhatsAppWebNotifyDialog({
  open,
  onOpenChange,
  periodLabel,
  notifyWhatsAppWeb,
}: LouvorWhatsAppWebNotifyDialogProps) {
  const [stage, setStage] = useState<'confirm' | 'result'>('confirm')
  const [isSending, setIsSending] = useState(false)
  const [results, setResults] = useState<
    NotifyLouvorScheduleWhatsAppResult[] | null
  >(null)

  const resetState = (): void => {
    setStage('confirm')
    setResults(null)
  }

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen) resetState()
    onOpenChange(nextOpen)
  }

  const handleConfirm = async (): Promise<void> => {
    setIsSending(true)
    try {
      const outcome = await notifyWhatsAppWeb()
      setResults(outcome)
      setStage('result')
    } catch {
      // Erro ja notificado via toast dentro do hook -- fecha o dialogo.
      onOpenChange(false)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        {stage === 'result' && results ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Resultado do envio</AlertDialogTitle>
              <AlertDialogDescription>
                Escala de Louvor de {periodLabel} -- {results.length} pessoa(s)
                processada(s).
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex max-h-72 flex-col gap-2 overflow-y-auto py-2">
              {results.map((result) => {
                const config = STATUS_CONFIG[result.status]
                const StatusIcon = config.icon
                return (
                  <div
                    key={result.userId}
                    className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3 py-2"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-ink">
                        {result.userName}
                      </span>
                      {result.reason ? (
                        <span className="text-xs text-muted">
                          {result.reason}
                        </span>
                      ) : null}
                    </div>
                    <Badge
                      variant={config.variant}
                      className={config.className}
                    >
                      <StatusIcon
                        size={14}
                        strokeWidth={1.75}
                        className="mr-1 inline-block"
                        aria-hidden="true"
                      />
                      {config.label}
                    </Badge>
                  </div>
                )
              })}
            </div>
            <AlertDialogFooter>
              <AlertDialogAction onClick={() => handleOpenChange(false)}>
                Fechar
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Enviar escala de Louvor de {periodLabel} pelo canal alternativo?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Cada pessoa distinta escalada neste periodo recebe uma mensagem
                com a escala dela em PDF, pelo WhatsApp Web conectado nesta
                tela. Pessoas sem telefone ou genero cadastrado sao puladas
                automaticamente -- o resultado por pessoa aparece aqui depois do
                envio.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSending}>
                Cancelar
              </AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={isSending}
                onClick={() => void handleConfirm()}
                className="rounded-sm border-transparent bg-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-transparent hover:bg-danger hover:text-white hover:brightness-110"
              >
                {isSending ? 'Enviando...' : 'Enviar'}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
