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

import { useWhatsAppWebGroups } from '../../whatsapp-web/hooks/use-whatsapp-web-groups'
import { useWhatsAppWebConnectionStore } from '../../whatsapp-web/store/whatsapp-web-connection.store'
import type { NotifyScheduleWhatsAppOptions } from '../api'
import {
  isValidTemplateChoice,
  type WhatsAppMessageTemplateChoice,
  WhatsAppMessageTemplateSelector,
} from './whatsapp-message-template-selector'
import {
  isValidNotifyPhone,
  WhatsAppNotifyModeSelector,
} from './whatsapp-notify-mode-selector'

/** Previa do template pronto do backend por modo (ver
 *  `buildWhatsAppMessage`/`buildFullScheduleWhatsAppMessage`) — a saudacao
 *  real (hora + genero) e' resolvida no envio, entao aqui ela aparece
 *  generica. Serve so' pro editor saber o que sai sem precisar mandar pra
 *  si mesmo antes. */
const DEFAULT_MESSAGE_PREVIEW: Record<NotifyScheduleWhatsAppMode, string> = {
  individual:
    '"Bom dia/Boa tarde/Boa noite, meu querido(a)! … posso contar com voce na escala de Midia deste mes … Segue em anexo a sua escala."',
  'full-to-number':
    '"Bom dia/Boa tarde/Boa noite! Segue em anexo a escala completa de Midia deste mes."',
  'full-to-all':
    '"Bom dia/Boa tarde/Boa noite, meu querido(a)! Segue em anexo a escala completa de Midia deste mes, com todas as pessoas escaladas e as respectivas datas."',
  'full-to-group':
    '"Bom dia/Boa tarde/Boa noite! Segue em anexo a escala completa de Midia deste mes."',
}

/**
 * Variante de `WhatsAppNotifyDialog` dedicada ao canal alternativo
 * (whatsapp-web.js) — diferente daquele (Twilio, síncrono, resultado só no
 * final), este mostra cada pessoa aparecendo/atualizando AO VIVO conforme
 * as mensagens `send_progress`/`send_completed` chegam pelo WebSocket (ver
 * specs/whatsapp-web-notificacao.md, "Progresso em tempo real do envio").
 * Desvio deliberado da skill `websocket-progress-pattern` (granularidade
 * por pessoa, não por lote) — documentado na spec.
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

const CONFIRM_COPY: Record<
  NotifyScheduleWhatsAppMode,
  { title: string; description: string }
> = {
  individual: {
    title: 'Enviar escala individual pelo canal alternativo?',
    description:
      'Cada pessoa distinta escalada neste período recebe uma mensagem com a escala dela em PDF, pelo WhatsApp Web conectado nesta tela. Pessoas sem telefone ou gênero cadastrado são puladas automaticamente.',
  },
  // A descrição de 'full-to-number' é montada dinamicamente (ver
  // fullToNumberDescription abaixo) porque depende do formato de anexo
  // escolhido (PDF ou planilha) — único modo com essa variação.
  'full-to-number': {
    title: 'Enviar a escala completa pra este número, pelo canal alternativo?',
    description: '',
  },
  'full-to-all': {
    title: 'Enviar a escala completa pra todos, pelo canal alternativo?',
    description:
      'O mesmo PDF com a escala inteira do período é enviado pra cada pessoa distinta escalada, pelo WhatsApp Web conectado nesta tela. Pessoas sem telefone ou gênero cadastrado são puladas automaticamente.',
  },
  // Descrição montada dinamicamente (ver fullToGroupDescription abaixo),
  // mesmo racional de 'full-to-number' — depende do formato de anexo E do
  // nome do grupo escolhido. EXCLUSIVO do canal alternativo (ver skill
  // whatsapp-schedule-notification, "Envio pra grupo do WhatsApp").
  'full-to-group': {
    title: 'Enviar a escala completa pra este grupo, pelo canal alternativo?',
    description: '',
  },
}

/** Descrição de confirmação de 'full-to-number' varia com o anexo (PDF ou
 *  planilha .xlsx), ver notifyScheduleWhatsAppAttachmentFormatSchema. */
function fullToNumberDescription(
  attachmentFormat: NotifyScheduleWhatsAppAttachmentFormat,
): string {
  const attachmentLabel =
    attachmentFormat === 'xlsx' ? 'Uma única planilha (.xlsx)' : 'Um único PDF'
  return `${attachmentLabel} com a escala inteira do período (todo mundo, todas as datas) é enviado pro número informado, pelo WhatsApp Web conectado nesta tela.`
}

/** Mesmo racional de fullToNumberDescription acima, mas pro grupo escolhido
 *  — EXCLUSIVO deste diálogo (canal alternativo), nunca do Twilio. */
function fullToGroupDescription(
  attachmentFormat: NotifyScheduleWhatsAppAttachmentFormat,
  groupName: string,
): string {
  const attachmentLabel =
    attachmentFormat === 'xlsx' ? 'Uma única planilha (.xlsx)' : 'Um único PDF'
  return `${attachmentLabel} com a escala inteira do período (todo mundo, todas as datas) é enviado pro grupo "${groupName}", pelo WhatsApp Web conectado nesta tela.`
}

interface WhatsAppWebNotifyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  periodLabel: string
  /** Quantidade de pessoas distintas escaladas no período — usado só pro
   *  contador "X de Y processados" (o backend nunca informa esse total
   *  antecipadamente; reaproveita o que a própria tabela já calcula). */
  expectedCount: number
  /** Dispara `POST .../notify-whatsapp-web` — responde imediatamente com o
   *  `sendId`, o resultado por pessoa chega ao vivo pelo store (ver
   *  `useWhatsAppWebConnectionStore().sendProgress`). Ver
   *  specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio" — `phone`
   *  só é repassado (E.164) quando `mode === 'full-to-number'`.
   *  `attachmentFormat` é EXCLUSIVO dos modos `full-to-number`/`full-to-group`
   *  (ver notifyScheduleWhatsAppAttachmentFormatSchema) — ausente/'pdf' no
   *  modo individual e `full-to-all`, que continuam só PDF. `groupId` é
   *  EXCLUSIVO de `mode === 'full-to-group'` (ver specs/whatsapp-web-notificacao.md,
   *  "Envio pra grupo do WhatsApp") — nunca aceito pelo canal Twilio. */
  startSend: (options: NotifyScheduleWhatsAppOptions) => Promise<{
    sendId: string
  }>
}

export function WhatsAppWebNotifyDialog({
  open,
  onOpenChange,
  periodLabel,
  expectedCount,
  startSend,
}: WhatsAppWebNotifyDialogProps) {
  const [stage, setStage] = useState<'mode' | 'confirm'>('mode')
  const [mode, setMode] = useState<NotifyScheduleWhatsAppMode>('individual')
  const [phone, setPhone] = useState('')
  const [groupId, setGroupId] = useState('')
  const [attachmentFormat, setAttachmentFormat] =
    useState<NotifyScheduleWhatsAppAttachmentFormat>('pdf')
  const [templateChoice, setTemplateChoice] =
    useState<WhatsAppMessageTemplateChoice>('default')
  const [customMessage, setCustomMessage] = useState('')
  const [isStarting, setIsStarting] = useState(false)
  const [localSendId, setLocalSendId] = useState<string | null>(null)
  const hasNotifiedCompletionRef = useRef(false)

  // Busca os grupos assim que o diálogo abre (não só quando o modo "Grupo" é
  // escolhido) — a lista já vem pronta se/quando o usuário trocar de modo,
  // evitando um spinner extra no meio do fluxo. EXCLUSIVO do canal
  // alternativo (ver specs/whatsapp-web-notificacao.md, "Envio pra grupo do
  // WhatsApp").
  const { groups, status: groupsStatus } = useWhatsAppWebGroups(open)

  const sendProgress = useWhatsAppWebConnectionStore(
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
      title: 'Envio pelo canal alternativo concluído',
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
        // Ausente = template pronto do backend (ver
        // whatsAppCustomMessageSchema) — nunca mandar string vazia.
        ...(templateChoice === 'custom'
          ? { customMessage: customMessage.trim() }
          : {}),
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
    isValidTemplateChoice(templateChoice, customMessage)
  const processedCount = activeProgress?.results.length ?? 0
  const effectiveExpectedCount =
    mode === 'full-to-number' || mode === 'full-to-group' ? 1 : expectedCount
  const selectedGroupName =
    groups.find((group) => group.id === groupId)?.name ?? groupId

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      {/* Diálogo pedido "bem maior, mais visível" (2026-07-13) — mesmo
          tratamento de tamanho nos 3 estágios (seleção de modo, confirmação,
          resultado), já que é o MESMO AlertDialogContent com conteúdo
          condicional por stage, nunca 3 componentes diferentes. */}
      <AlertDialogContent className="max-w-2xl">
        {activeProgress ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {activeProgress.done
                  ? 'Resultado do envio'
                  : 'Enviando pelo canal alternativo…'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                Escala de {periodLabel} — {processedCount} de{' '}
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
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  Aguardando o restante das pessoas…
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
              <AlertDialogTitle>{CONFIRM_COPY[mode].title}</AlertDialogTitle>
              <AlertDialogDescription>
                {mode === 'full-to-number'
                  ? fullToNumberDescription(attachmentFormat)
                  : mode === 'full-to-group'
                    ? fullToGroupDescription(
                        attachmentFormat,
                        selectedGroupName,
                      )
                    : CONFIRM_COPY[mode].description}
                {mode === 'individual'
                  ? ' O progresso de cada pessoa aparece aqui ao vivo conforme o envio acontece.'
                  : ' O progresso aparece aqui ao vivo conforme o envio acontece.'}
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
                {isStarting ? 'Iniciando…' : 'Enviar'}
              </Button>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Enviar escala de {periodLabel} pelo canal alternativo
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
              attachmentFormat={attachmentFormat}
              onAttachmentFormatChange={setAttachmentFormat}
              groups={groups}
              groupsStatus={groupsStatus}
              groupId={groupId}
              onGroupIdChange={setGroupId}
            />
            <WhatsAppMessageTemplateSelector
              choice={templateChoice}
              onChoiceChange={setTemplateChoice}
              customMessage={customMessage}
              onCustomMessageChange={setCustomMessage}
              defaultPreview={DEFAULT_MESSAGE_PREVIEW[mode]}
            />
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
