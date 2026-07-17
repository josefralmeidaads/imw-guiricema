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

interface LouvorWhatsAppNotifyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  periodLabel: string
  /** Sincrono, sem "modo" (escopo reduzido -- ver
   *  hooks/use-louvor-schedule-assignments.ts e o CLAUDE.md do backend do
   *  modulo, secao "Escopo reduzido no envio de WhatsApp"): so existe o
   *  equivalente ao modo individual de Midia, uma mensagem por pessoa. */
  notifyWhatsApp: () => Promise<NotifyLouvorScheduleWhatsAppResult[]>
}

/**
 * Sibling reduzido de whatsapp-notify-dialog.tsx (Midia) -- 2 estagios em vez
 * de 3 (sem selecao de modo, ja que so existe o envio individual pro canal
 * Twilio de Louvor): confirmacao e, depois do envio, o resultado por pessoa
 * (enviado/pulado/erro).
 */
export function LouvorWhatsAppNotifyDialog({
  open,
  onOpenChange,
  periodLabel,
  notifyWhatsApp,
}: LouvorWhatsAppNotifyDialogProps) {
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
      const outcome = await notifyWhatsApp()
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
                Enviar escala de Louvor de {periodLabel} por WhatsApp?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Cada pessoa distinta escalada neste periodo recebe uma mensagem
                com a escala dela em PDF, pelo Twilio. Pessoas sem telefone ou
                genero cadastrado sao puladas automaticamente -- o resultado por
                pessoa aparece aqui depois do envio.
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
