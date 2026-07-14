import type {
  NotifyScheduleWhatsAppMode,
  NotifyScheduleWhatsAppResult,
} from '@imw/shared'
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
} from '@imw/ui-kit'
import { CheckCircle2, CircleAlert, CircleSlash } from 'lucide-react'
import { useState } from 'react'

import {
  isValidNotifyPhone,
  WhatsAppNotifyModeSelector,
} from './whatsapp-notify-mode-selector'

const STATUS_CONFIG: Record<
  NotifyScheduleWhatsAppResult['status'],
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

interface WhatsAppNotifyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  periodLabel: string
  /** Ver specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio" —
   *  `phone` só é repassado (E.164) quando `mode === 'full-to-number'`. */
  notifyWhatsApp: (
    mode: NotifyScheduleWhatsAppMode,
    phone?: string,
  ) => Promise<NotifyScheduleWhatsAppResult[]>
}

const CONFIRM_COPY: Record<
  NotifyScheduleWhatsAppMode,
  { title: string; description: string }
> = {
  individual: {
    title: 'Enviar escala individual por WhatsApp?',
    description:
      'Cada pessoa distinta escalada neste período recebe uma mensagem com a escala dela em PDF. Pessoas sem telefone ou gênero cadastrado são puladas automaticamente — o resultado por pessoa aparece aqui depois do envio.',
  },
  'full-to-number': {
    title: 'Enviar a escala completa pra este número?',
    description:
      'Um único PDF com a escala inteira do período (todo mundo, todas as datas) é enviado pro número informado.',
  },
  'full-to-all': {
    title: 'Enviar a escala completa pra todos?',
    description:
      'O mesmo PDF com a escala inteira do período é enviado pra cada pessoa distinta escalada. Pessoas sem telefone ou gênero cadastrado são puladas automaticamente.',
  },
  // Inalcançável NESTE diálogo (Twilio) — `WhatsAppNotifyModeSelector` só
  // renderiza o card "Grupo" quando `groups`/`onGroupIdChange` vêm
  // preenchidos, e este diálogo nunca os passa (grupo é EXCLUSIVO do canal
  // alternativo, a API oficial não suporta — ver skill
  // whatsapp-schedule-notification). Entrada existe só pra satisfazer o
  // tipo `Record<NotifyScheduleWhatsAppMode, ...>`.
  'full-to-group': {
    title: 'Enviar a escala completa pra um grupo?',
    description: 'Grupo é exclusivo do canal alternativo (whatsapp-web.js).',
  },
}

/**
 * 3 estágios num único diálogo (ver
 * specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio"): seleção de
 * modo, confirmação (texto ajustado ao modo escolhido) e, depois do envio, a
 * lista de resultado por pessoa (enviado/pulado/erro) — o toast já dá o
 * resumo numérico, este diálogo dá o detalhe de quem especificamente.
 */
export function WhatsAppNotifyDialog({
  open,
  onOpenChange,
  periodLabel,
  notifyWhatsApp,
}: WhatsAppNotifyDialogProps) {
  const [stage, setStage] = useState<'mode' | 'confirm' | 'result'>('mode')
  const [mode, setMode] = useState<NotifyScheduleWhatsAppMode>('individual')
  const [phone, setPhone] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [results, setResults] = useState<NotifyScheduleWhatsAppResult[] | null>(
    null,
  )

  const resetState = (): void => {
    setStage('mode')
    setMode('individual')
    setPhone('')
    setResults(null)
  }

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen) resetState()
    onOpenChange(nextOpen)
  }

  const handleConfirm = async (): Promise<void> => {
    setIsSending(true)
    try {
      const outcome = await notifyWhatsApp(
        mode,
        mode === 'full-to-number' ? phone : undefined,
      )
      setResults(outcome)
      setStage('result')
    } catch {
      // Erro já notificado via toast dentro do hook — fecha o diálogo.
      onOpenChange(false)
    } finally {
      setIsSending(false)
    }
  }

  const canContinueFromModeStage =
    mode !== 'full-to-number' || isValidNotifyPhone(phone)

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        {stage === 'result' && results ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Resultado do envio</AlertDialogTitle>
              <AlertDialogDescription>
                Escala de {periodLabel} — {results.length} pessoa(s)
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
        ) : stage === 'confirm' ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{CONFIRM_COPY[mode].title}</AlertDialogTitle>
              <AlertDialogDescription>
                {CONFIRM_COPY[mode].description}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <button
                type="button"
                disabled={isSending}
                onClick={() => setStage('mode')}
                className="mr-auto rounded-md px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
              >
                Voltar
              </button>
              <AlertDialogCancel disabled={isSending}>
                Cancelar
              </AlertDialogCancel>
              {/* Nunca AlertDialogAction aqui: o Action do Radix fecha o
                  diálogo ao clicar (é o comportamento padrão dele), o que
                  derrubaria o diálogo antes de mostrar o resultado — este
                  botão precisa manter o diálogo aberto pra transicionar pro
                  estágio de resultado. */}
              <button
                type="button"
                disabled={isSending}
                onClick={() => void handleConfirm()}
                className="inline-flex items-center justify-center gap-2 rounded-sm bg-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
              >
                {isSending ? 'Enviando…' : 'Enviar'}
              </button>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Enviar escala de {periodLabel} por WhatsApp
              </AlertDialogTitle>
              <AlertDialogDescription>
                Escolha o que enviar antes de confirmar.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <WhatsAppNotifyModeSelector
              mode={mode}
              onModeChange={setMode}
              phone={phone}
              onPhoneChange={setPhone}
            />
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <button
                type="button"
                disabled={!canContinueFromModeStage}
                onClick={() => setStage('confirm')}
                className="inline-flex items-center justify-center gap-2 rounded-sm bg-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
              >
                Continuar
              </button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
