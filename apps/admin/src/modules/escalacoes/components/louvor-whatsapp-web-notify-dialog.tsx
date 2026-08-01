import type {
  NotifyScheduleWhatsAppAttachmentFormat,
  NotifyScheduleWhatsAppMode,
} from '@imw/shared'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  toast,
} from '@imw/ui-kit'
import { CheckCircle2, CircleAlert, CircleSlash, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useWhatsAppWebLouvorGroups } from '../../whatsapp-web-louvor/hooks/use-whatsapp-web-louvor-groups'
import { useWhatsAppWebLouvorConnectionStore } from '../../whatsapp-web-louvor/store/whatsapp-web-louvor-connection.store'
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

/**
 * Sibling EXATO de `WhatsAppWebNotifyDialog` (Midia) -- desde 2026-08-01
 * Louvor tem os mesmos 4 modos de envio, o mesmo seletor de formato de
 * anexo, a mesma escolha de template de mensagem e o mesmo progresso ao
 * vivo por pessoa via WebSocket. A sessao do canal alternativo continua
 * TOTALMENTE separada da de Midia (store/hook/endpoints proprios) -- o que
 * e' compartilhado sao os componentes puramente visuais
 * (`WhatsAppNotifyModeSelector`, `WhatsAppMessageTemplateSelector`), nunca
 * estado nem chamada de API.
 */
interface StatusConfigEntry {
  label: string
  variant: 'success' | 'warning' | 'outline'
  className?: string
  icon: typeof CheckCircle2
}

const STATUS_CONFIG: Record<'sent' | 'skipped' | 'error', StatusConfigEntry> = {
  sent: { label: 'Enviado', variant: 'success', icon: CheckCircle2 },
  skipped: { label: 'Pulado', variant: 'warning', icon: CircleSlash },
  error: {
    label: 'Erro',
    variant: 'outline',
    className: 'border-danger/40 bg-danger/10 text-danger',
    icon: CircleAlert,
  },
}

const CONFIRM_TITLE: Record<NotifyScheduleWhatsAppMode, string> = {
  individual: 'Enviar a escala individual de cada pessoa?',
  'full-to-number': 'Enviar a escala completa pra este numero?',
  'full-to-all': 'Enviar a escala completa pra todos?',
  'full-to-group': 'Enviar a escala completa pra este grupo?',
}

/** Previa do template pronto do backend por modo (ver
 *  `buildLouvorWhatsAppMessage`/`buildFullLouvorScheduleWhatsAppMessage`) --
 *  a saudacao real (hora + genero) e' resolvida no envio. */
const DEFAULT_MESSAGE_PREVIEW: Record<NotifyScheduleWhatsAppMode, string> = {
  individual:
    '"Bom dia/Boa tarde/Boa noite, meu querido(a)! ... posso contar com voce na escala de Louvor deste mes ... Segue em anexo a sua escala."',
  'full-to-number':
    '"Bom dia/Boa tarde/Boa noite! Segue em anexo a escala completa de Louvor deste mes."',
  'full-to-all':
    '"Bom dia/Boa tarde/Boa noite, meu querido(a)! Segue em anexo a escala completa de Louvor deste mes, com todas as pessoas escaladas e as respectivas datas."',
  'full-to-group':
    '"Bom dia/Boa tarde/Boa noite! Segue em anexo a escala completa de Louvor deste mes."',
}

function attachmentLabel(
  attachmentFormat: NotifyScheduleWhatsAppAttachmentFormat,
): string {
  return attachmentFormat === 'xlsx'
    ? 'Uma unica planilha (.xlsx)'
    : 'Um unico PDF'
}

interface LouvorWhatsAppWebNotifyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  periodLabel: string
  /** Cultos com escala no mes filtrado -- derivado do que a tabela ja'
   *  carregou (zero chamada de API extra). Vazio esconde o seletor de
   *  escopo: nao ha' o que recortar. */
  serviceDateOptions: LouvorServiceDateOption[]
  /** Quantidade de pessoas distintas escaladas no periodo -- so' pro
   *  contador "X de Y processados" (o backend nunca informa esse total
   *  antecipadamente; reaproveita o que a tabela ja' calcula). */
  expectedCount: number
  /** Dispara `POST .../notify-whatsapp-web` -- responde imediatamente com o
   *  `sendId`, o resultado por pessoa chega ao vivo pelo store (ver
   *  `useWhatsAppWebLouvorConnectionStore().sendProgress`). */
  startSend: (options: NotifyScheduleWhatsAppOptions) => Promise<{
    sendId: string
  }>
}

export function LouvorWhatsAppWebNotifyDialog({
  open,
  onOpenChange,
  periodLabel,
  serviceDateOptions,
  expectedCount,
  startSend,
}: LouvorWhatsAppWebNotifyDialogProps) {
  const [stage, setStage] = useState<'mode' | 'confirm'>('mode')
  const [mode, setMode] = useState<NotifyScheduleWhatsAppMode>('individual')
  const [phone, setPhone] = useState('')
  const [groupId, setGroupId] = useState('')
  const [attachmentFormat, setAttachmentFormat] =
    useState<NotifyScheduleWhatsAppAttachmentFormat>('pdf')
  const [scope, setScope] = useState<LouvorNotifyScope>('month')
  const [serviceDate, setServiceDate] = useState('')
  const [templateChoice, setTemplateChoice] =
    useState<WhatsAppMessageTemplateChoice>('default')
  const [customMessage, setCustomMessage] = useState('')
  const [isStarting, setIsStarting] = useState(false)
  const [localSendId, setLocalSendId] = useState<string | null>(null)
  const hasNotifiedCompletionRef = useRef(false)

  // Busca os grupos assim que o dialogo abre (nao so' quando o modo "Grupo"
  // e' escolhido) -- a lista ja' vem pronta se/quando o usuario trocar de
  // modo. Grupos da sessao de LOUVOR, nunca a de Midia.
  const { groups, status: groupsStatus } = useWhatsAppWebLouvorGroups(open)

  const sendProgress = useWhatsAppWebLouvorConnectionStore(
    (state) => state.sendProgress,
  )
  const activeProgress =
    localSendId && sendProgress?.sendId === localSendId ? sendProgress : null

  useEffect(() => {
    if (!activeProgress?.done || hasNotifiedCompletionRef.current) return
    hasNotifiedCompletionRef.current = true

    const sent = activeProgress.results.filter(
      (r) => r.status === 'sent',
    ).length
    const skipped = activeProgress.results.filter(
      (r) => r.status === 'skipped',
    ).length
    const errored = activeProgress.results.filter(
      (r) => r.status === 'error',
    ).length
    toast({
      title: 'Envio pelo canal alternativo concluido',
      description: `${sent} enviada(s), ${skipped} pulada(s), ${errored} com erro.`,
    })
  }, [activeProgress])

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen) {
      setLocalSendId(null)
      hasNotifiedCompletionRef.current = false
      setStage('mode')
      setMode('individual')
      setPhone('')
      setGroupId('')
      setAttachmentFormat('pdf')
      setTemplateChoice('default')
      setCustomMessage('')
      setScope('month')
      setServiceDate('')
    }
    onOpenChange(nextOpen)
  }

  const handleConfirm = async (): Promise<void> => {
    setIsStarting(true)
    try {
      const started = await startSend({
        mode,
        ...(mode === 'full-to-number' ? { phone } : {}),
        ...(mode === 'full-to-number' || mode === 'full-to-group'
          ? { attachmentFormat }
          : {}),
        ...(mode === 'full-to-group' ? { groupId } : {}),
        // Ausente = template pronto do backend -- nunca string vazia.
        ...(templateChoice === 'custom'
          ? { customMessage: customMessage.trim() }
          : {}),
        // Ausente = mes inteiro (ver notifyLouvorScheduleWhatsAppSchema).
        ...(scope === 'service-date' ? { serviceDate } : {}),
      })
      hasNotifiedCompletionRef.current = false
      setLocalSendId(started.sendId)
    } catch {
      onOpenChange(false)
    } finally {
      setIsStarting(false)
    }
  }

  const canContinueFromModeStage =
    (mode !== 'full-to-number' || isValidNotifyPhone(phone)) &&
    (mode !== 'full-to-group' || Boolean(groupId)) &&
    isValidTemplateChoice(templateChoice, customMessage) &&
    isValidLouvorScope(scope, serviceDate)
  const processedCount = activeProgress?.results.length ?? 0
  // Nos modos de destino unico (um numero, um grupo) o "total" e' sempre 1,
  // nunca a quantidade de pessoas escaladas.
  const effectiveExpectedCount =
    mode === 'full-to-number' || mode === 'full-to-group' ? 1 : expectedCount
  const selectedGroupName =
    groups.find((group) => group.id === groupId)?.name ?? groupId

  const confirmDescription = ((): string => {
    if (mode === 'individual') {
      return 'Cada pessoa distinta escalada neste periodo recebe uma mensagem com a escala DELA em PDF, pelo WhatsApp Web conectado nesta tela. Pessoas sem telefone ou genero cadastrado sao puladas automaticamente.'
    }
    if (mode === 'full-to-all') {
      return 'O mesmo PDF com a escala inteira do periodo e enviado pra cada pessoa distinta escalada. Pessoas sem telefone ou genero cadastrado sao puladas automaticamente.'
    }
    if (mode === 'full-to-group') {
      return `${attachmentLabel(attachmentFormat)} com a escala inteira do periodo (todo mundo, todas as datas) e enviado pro grupo "${selectedGroupName}".`
    }
    return `${attachmentLabel(attachmentFormat)} com a escala inteira do periodo (todo mundo, todas as datas) e enviado pro numero informado.`
  })()

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="max-w-2xl">
        {activeProgress ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {activeProgress.done
                  ? 'Resultado do envio'
                  : 'Enviando pelo canal alternativo...'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                Escala de Louvor de {periodLabel} -- {processedCount} de{' '}
                {effectiveExpectedCount} pessoa(s) processada(s).
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex max-h-72 flex-col gap-2 overflow-y-auto py-2">
              {activeProgress.results.map((result) => {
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
              {!activeProgress.done ? (
                <div className="flex items-center gap-2 px-3 py-2 text-sm text-muted">
                  <Loader2
                    size={14}
                    strokeWidth={1.75}
                    className="animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  Aguardando o restante das pessoas...
                </div>
              ) : null}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={!activeProgress.done}
                onClick={() => handleOpenChange(false)}
              >
                Fechar
              </AlertDialogCancel>
            </AlertDialogFooter>
          </>
        ) : stage === 'confirm' ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{CONFIRM_TITLE[mode]}</AlertDialogTitle>
              <AlertDialogDescription>
                {confirmDescription} O progresso aparece aqui ao vivo conforme o
                envio acontece.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <Button
                type="button"
                variant="subtle"
                disabled={isStarting}
                onClick={() => setStage('mode')}
                className="mr-auto rounded-md px-3 py-1.5 text-sm font-medium text-ink hover:bg-subtle"
              >
                Voltar
              </Button>
              <AlertDialogCancel disabled={isStarting}>
                Cancelar
              </AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={isStarting}
                onClick={() => void handleConfirm()}
                className="rounded-sm border-transparent bg-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-transparent hover:bg-danger hover:text-white hover:brightness-110"
              >
                {isStarting ? 'Iniciando...' : 'Enviar'}
              </Button>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Enviar escala de Louvor de {periodLabel} pelo canal alternativo
              </AlertDialogTitle>
              <AlertDialogDescription>
                Escolha o que enviar antes de confirmar.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto py-1">
              <WhatsAppNotifyModeSelector
                mode={mode}
                onModeChange={setMode}
                phone={phone}
                onPhoneChange={setPhone}
                attachmentFormat={attachmentFormat}
                onAttachmentFormatChange={setAttachmentFormat}
                groups={groups}
                groupsStatus={groupsStatus}
                groupId={groupId}
                onGroupIdChange={setGroupId}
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
