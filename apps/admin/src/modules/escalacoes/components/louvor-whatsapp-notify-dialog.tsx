import type {
  NotifyLouvorScheduleWhatsAppResult,
  NotifyScheduleWhatsAppAttachmentFormat,
  NotifyScheduleWhatsAppMode,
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
  Button,
} from '@imw/ui-kit'
import { CheckCircle2, CircleAlert, CircleSlash } from 'lucide-react'
import { useState } from 'react'

import type { NotifyScheduleWhatsAppOptions } from '../api'
import {
  isValidLouvorScope,
  type LouvorNotifyScope,
  LouvorNotifyScopeSelector,
  type LouvorServiceDateOption,
} from './louvor-notify-scope-selector'
import {
  isValidTemplateChoice,
  type WhatsAppMessageTemplateChoice,
  WhatsAppMessageTemplateSelector,
} from './whatsapp-message-template-selector'
import {
  isValidNotifyPhone,
  WhatsAppNotifyModeSelector,
} from './whatsapp-notify-mode-selector'

/** Previa do template pronto do backend por modo -- ver o mesmo mapa em
 *  louvor-whatsapp-web-notify-dialog.tsx. O modo 'full-to-group' nunca
 *  aparece neste dialogo (a API oficial nao manda pra grupo), mas o Record
 *  cobre a uniao inteira porque o tipo do modo e' compartilhado. */
const DEFAULT_MESSAGE_PREVIEW: Record<NotifyScheduleWhatsAppMode, string> = {
  individual:
    '"Bom dia/Boa tarde/Boa noite, meu querido(a)! ... posso contar com voce na escala de Louvor deste mes ... Segue em anexo a sua escala."',
  'full-to-number':
    '"Bom dia/Boa tarde/Boa noite! Segue em anexo a escala completa de Louvor deste mes."',
  'full-to-all':
    '"Bom dia/Boa tarde/Boa noite, meu querido(a)! Segue em anexo a escala completa de Louvor deste mes, com todas as pessoas escaladas e as respectivas datas."',
  'full-to-group': '',
}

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
  /** Cultos com escala no mes filtrado -- derivado do que a tabela ja'
   *  carregou (zero chamada de API extra). Vazio esconde o seletor de
   *  escopo: nao ha' o que recortar. */
  serviceDateOptions: LouvorServiceDateOption[]
  /** Canal oficial (Twilio) -- 100% sincrono: o array completo volta
   *  direto da chamada, sem WebSocket. Aceita os mesmos modos do canal
   *  alternativo MENOS `full-to-group` (a API oficial nao manda pra grupo
   *  de terceiros; o card desse modo nem e' renderizado aqui, porque
   *  `groups`/`onGroupIdChange` nunca sao passados pro seletor). */
  notifyWhatsApp: (
    options: NotifyScheduleWhatsAppOptions,
  ) => Promise<NotifyLouvorScheduleWhatsAppResult[]>
}

/**
 * Sibling de whatsapp-notify-dialog.tsx (Midia) para o canal Twilio de
 * Louvor -- 3 estagios: escolha de modo + template de mensagem,
 * confirmacao e, depois do envio, o resultado por pessoa (enviado/pulado/
 * erro). Diferente do dialogo do canal alternativo, aqui nao ha' progresso
 * ao vivo: o Twilio e' sincrono, o array completo volta de uma vez.
 */
export function LouvorWhatsAppNotifyDialog({
  open,
  onOpenChange,
  periodLabel,
  serviceDateOptions,
  notifyWhatsApp,
}: LouvorWhatsAppNotifyDialogProps) {
  const [stage, setStage] = useState<'mode' | 'confirm' | 'result'>('mode')
  const [mode, setMode] = useState<NotifyScheduleWhatsAppMode>('individual')
  const [phone, setPhone] = useState('')
  const [attachmentFormat, setAttachmentFormat] =
    useState<NotifyScheduleWhatsAppAttachmentFormat>('pdf')
  const [scope, setScope] = useState<LouvorNotifyScope>('month')
  const [serviceDate, setServiceDate] = useState('')
  const [templateChoice, setTemplateChoice] =
    useState<WhatsAppMessageTemplateChoice>('default')
  const [customMessage, setCustomMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [results, setResults] = useState<
    NotifyLouvorScheduleWhatsAppResult[] | null
  >(null)

  const resetState = (): void => {
    setStage('mode')
    setMode('individual')
    setPhone('')
    setAttachmentFormat('pdf')
    setTemplateChoice('default')
    setCustomMessage('')
    setScope('month')
    setServiceDate('')
    setResults(null)
  }

  const canContinueFromModeStage =
    (mode !== 'full-to-number' || isValidNotifyPhone(phone)) &&
    isValidTemplateChoice(templateChoice, customMessage) &&
    isValidLouvorScope(scope, serviceDate)

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen) resetState()
    onOpenChange(nextOpen)
  }

  const handleConfirm = async (): Promise<void> => {
    setIsSending(true)
    try {
      const outcome = await notifyWhatsApp({
        mode,
        ...(mode === 'full-to-number' ? { phone, attachmentFormat } : {}),
        // Ausente = template pronto do backend -- nunca string vazia.
        ...(templateChoice === 'custom'
          ? { customMessage: customMessage.trim() }
          : {}),
        // Ausente = mes inteiro (ver notifyLouvorScheduleWhatsAppSchema).
        ...(scope === 'service-date' ? { serviceDate } : {}),
      })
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
      <AlertDialogContent className="max-w-2xl">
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
        ) : stage === 'confirm' ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Enviar escala de Louvor de {periodLabel} por WhatsApp?
              </AlertDialogTitle>
              <AlertDialogDescription>
                {mode === 'individual'
                  ? 'Cada pessoa distinta escalada neste periodo recebe uma mensagem com a escala DELA em PDF, pelo Twilio.'
                  : mode === 'full-to-all'
                    ? 'O mesmo PDF com a escala inteira do periodo e enviado pra cada pessoa distinta escalada, pelo Twilio.'
                    : `${attachmentFormat === 'xlsx' ? 'Uma unica planilha (.xlsx)' : 'Um unico PDF'} com a escala inteira do periodo e enviado pro numero informado, pelo Twilio.`}
                {mode === 'full-to-number'
                  ? ' O resultado aparece aqui depois do envio.'
                  : ' Pessoas sem telefone ou genero cadastrado sao puladas automaticamente -- o resultado por pessoa aparece aqui depois do envio.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <Button
                type="button"
                variant="subtle"
                disabled={isSending}
                onClick={() => setStage('mode')}
                className="mr-auto rounded-md px-3 py-1.5 text-sm font-medium text-ink hover:bg-subtle"
              >
                Voltar
              </Button>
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
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Enviar escala de Louvor de {periodLabel} por WhatsApp
              </AlertDialogTitle>
              <AlertDialogDescription>
                Escolha o que enviar antes de confirmar.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto py-1">
              {/* Sem `groups`/`onGroupIdChange`: o card de modo "Grupo" nao
                  e' renderizado neste dialogo -- grupo e' EXCLUSIVO do canal
                  alternativo (o backend tambem rejeita com 400). */}
              <WhatsAppNotifyModeSelector
                mode={mode}
                onModeChange={setMode}
                phone={phone}
                onPhoneChange={setPhone}
                attachmentFormat={attachmentFormat}
                onAttachmentFormatChange={setAttachmentFormat}
              />
              <LouvorNotifyScopeSelector
                scope={scope}
                onScopeChange={setScope}
                serviceDate={serviceDate}
                onServiceDateChange={setServiceDate}
                options={serviceDateOptions}
                periodLabel={periodLabel}
              />
              <WhatsAppMessageTemplateSelector
                choice={templateChoice}
                onChoiceChange={setTemplateChoice}
                customMessage={customMessage}
                onCustomMessageChange={setCustomMessage}
                defaultPreview={DEFAULT_MESSAGE_PREVIEW[mode]}
              />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={!canContinueFromModeStage}
                onClick={() => setStage('confirm')}
                className="rounded-sm border-transparent bg-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-transparent hover:bg-danger hover:text-white hover:brightness-110"
              >
                Continuar
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
