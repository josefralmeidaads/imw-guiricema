import type {
  SendGceuLetterWhatsAppMode,
  SendGceuLetterWhatsAppResult,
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
  cn,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from '@imw/ui-kit'
import {
  CheckCircle2,
  CircleAlert,
  MessageCircle,
  Send,
  User,
} from 'lucide-react'
import { useState } from 'react'

import { e164ToPhoneInput, phoneInputToE164 } from '../../users/lib/phone-mask'
import { useWhatsAppWebGroups } from '../../whatsapp-web/hooks/use-whatsapp-web-groups'
import { sendGceuLetterWhatsAppRequest } from '../api'
import { useGceuRecipients } from '../hooks/use-gceu-recipients'
import type { GceuLetterDto } from '../types'

const PHONE_DIGITS = /^\d{11}$/

/** Mesmo racional de `isValidNotifyPhone` em
 * `escalacoes/components/whatsapp-notify-mode-selector.tsx` — `phone` chega
 * aqui já em E.164 (`+55` + 11 dígitos). */
function isValidPhone(phone: string): boolean {
  return PHONE_DIGITS.test(phone.replace(/^\+55/, '').replace(/\D/g, ''))
}

interface ModeOption {
  value: SendGceuLetterWhatsAppMode
  label: string
  description: string
  icon: typeof User
}

const MODE_OPTIONS: ModeOption[] = [
  {
    value: 'individual',
    label: 'Individual',
    description: 'Escolher um destinatário cadastrado.',
    icon: User,
  },
  {
    value: 'number',
    label: 'Número avulso',
    description: 'Digitar um número de WhatsApp diretamente.',
    icon: Send,
  },
  {
    value: 'group',
    label: 'Grupo',
    description: 'Enviar pra um grupo do WhatsApp conectado.',
    icon: MessageCircle,
  },
]

interface GceuSendWhatsAppDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  letter: GceuLetterDto
}

/**
 * Diálogo de envio de carta Gceu pelo canal alternativo (whatsapp-web.js) —
 * ver specs/site-v2-content-expansion.md, Fase 5b. Mais simples que o
 * equivalente de Escalações (`whatsapp-web-notify-dialog.tsx`): 3 modos
 * (`individual`/`number`/`group`, não os 4 modos de escala) e resultado
 * SÍNCRONO, já na resposta do POST — sem stage de progresso ao vivo via
 * WebSocket. Só 2 stages locais: `'mode'` (escolha + confirmação) e
 * `'result'` (Enviado/Erro inline, no MESMO AlertDialogContent).
 */
export function GceuSendWhatsAppDialog({
  open,
  onOpenChange,
  letter,
}: GceuSendWhatsAppDialogProps) {
  const [stage, setStage] = useState<'mode' | 'result'>('mode')
  const [mode, setMode] = useState<SendGceuLetterWhatsAppMode>('individual')
  const [userId, setUserId] = useState('')
  const [phone, setPhone] = useState('')
  const [groupId, setGroupId] = useState('')
  const [template, setTemplate] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [result, setResult] = useState<SendGceuLetterWhatsAppResult | null>(
    null,
  )

  const { recipients, status: recipientsStatus } = useGceuRecipients(open)
  const { groups, status: groupsStatus } = useWhatsAppWebGroups(open)

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen) {
      setStage('mode')
      setMode('individual')
      setUserId('')
      setPhone('')
      setGroupId('')
      setTemplate('')
      setResult(null)
    }
    onOpenChange(nextOpen)
  }

  const canSubmit =
    (mode !== 'individual' || Boolean(userId)) &&
    (mode !== 'number' || isValidPhone(phone)) &&
    (mode !== 'group' || Boolean(groupId))

  const handleSubmit = async (): Promise<void> => {
    setIsSubmitting(true)
    try {
      const response = await sendGceuLetterWhatsAppRequest(letter.id, {
        mode,
        userId: mode === 'individual' ? userId : undefined,
        phone: mode === 'number' ? phone : undefined,
        groupId: mode === 'group' ? groupId : undefined,
        template: template.trim() ? template.trim() : undefined,
      })
      setResult(response)
      setStage('result')
      if (response.status === 'sent') {
        toast({
          title: 'Carta enviada',
          description: `Enviada para ${response.recipient}.`,
        })
      } else {
        toast({
          variant: 'destructive',
          title: 'Erro ao enviar carta',
          description: response.reason ?? 'Não foi possível enviar.',
        })
      }
    } catch {
      const errorResult: SendGceuLetterWhatsAppResult = {
        recipient:
          mode === 'individual'
            ? (recipients.find((recipient) => recipient.id === userId)?.name ??
              '')
            : mode === 'number'
              ? phone
              : (groups.find((group) => group.id === groupId)?.name ?? ''),
        status: 'error',
        reason: 'Não foi possível enviar. Tente novamente.',
      }
      setResult(errorResult)
      setStage('result')
      toast({
        variant: 'destructive',
        title: 'Erro ao enviar carta',
        description: errorResult.reason,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="max-w-2xl">
        {stage === 'result' && result ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Resultado do envio</AlertDialogTitle>
              <AlertDialogDescription>
                &ldquo;{letter.title}&rdquo; — {result.recipient}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2.5">
              {result.status === 'sent' ? (
                <Badge variant="success">
                  <CheckCircle2
                    size={14}
                    strokeWidth={1.75}
                    className="mr-1 inline-block"
                    aria-hidden="true"
                  />
                  Enviado
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="border-danger/40 bg-danger/10 text-danger"
                >
                  <CircleAlert
                    size={14}
                    strokeWidth={1.75}
                    className="mr-1 inline-block"
                    aria-hidden="true"
                  />
                  Erro
                </Badge>
              )}
              {result.reason ? (
                <span className="text-sm text-muted">{result.reason}</span>
              ) : null}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => handleOpenChange(false)}>
                Fechar
              </AlertDialogCancel>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Enviar &ldquo;{letter.title}&rdquo; por WhatsApp
              </AlertDialogTitle>
              <AlertDialogDescription>
                Envio pelo canal alternativo (WhatsApp Web conectado nesta
                tela). Escolha o destinatário antes de enviar.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {MODE_OPTIONS.map((option) => {
                  const Icon = option.icon
                  const active = mode === option.value
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      variant="outline"
                      aria-pressed={active}
                      onClick={() => setMode(option.value)}
                      className={cn(
                        'h-auto flex-col items-start gap-2 rounded-xl border px-5 py-4 text-left font-normal transition-colors',
                        active
                          ? 'border-info/50 bg-info/10 text-ink'
                          : 'border-border bg-surface text-ink hover:bg-subtle',
                      )}
                    >
                      <span className="flex items-center gap-2 text-base font-semibold">
                        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                        {option.label}
                      </span>
                      <span className="text-sm text-muted">
                        {option.description}
                      </span>
                    </Button>
                  )
                })}
              </div>

              {mode === 'individual' ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="gceu-send-recipient">Destinatário</Label>
                  <Select value={userId || ''} onValueChange={setUserId}>
                    <SelectTrigger id="gceu-send-recipient">
                      <SelectValue
                        placeholder={
                          recipientsStatus === 'loading'
                            ? 'Carregando destinatários…'
                            : 'Selecione um destinatário'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {recipients.map((recipient) => (
                        <SelectItem key={recipient.id} value={recipient.id}>
                          {recipient.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {recipientsStatus === 'error' ? (
                    <span className="text-sm text-danger">
                      Não foi possível carregar os destinatários. Tente
                      novamente.
                    </span>
                  ) : recipientsStatus === 'success' &&
                    recipients.length === 0 ? (
                    <span className="text-sm text-muted">
                      Nenhum destinatário com telefone cadastrado.
                    </span>
                  ) : null}
                </div>
              ) : null}

              {mode === 'number' ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="gceu-send-phone">
                    Número de telefone (WhatsApp)
                  </Label>
                  <Input
                    id="gceu-send-phone"
                    inputMode="tel"
                    placeholder="(99) 9 9999-9999"
                    value={phone ? e164ToPhoneInput(phone) : ''}
                    onChange={(event) => {
                      const digits = event.target.value
                        .replace(/\D/g, '')
                        .slice(0, 11)
                      setPhone(digits ? phoneInputToE164(digits) : '')
                    }}
                  />
                </div>
              ) : null}

              {mode === 'group' ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="gceu-send-group">Grupo do WhatsApp</Label>
                  <Select value={groupId || ''} onValueChange={setGroupId}>
                    <SelectTrigger id="gceu-send-group">
                      <SelectValue
                        placeholder={
                          groupsStatus === 'loading'
                            ? 'Carregando grupos…'
                            : 'Selecione um grupo'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {groups.map((group) => (
                        <SelectItem key={group.id} value={group.id}>
                          {group.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {groupsStatus === 'error' ? (
                    <span className="text-sm text-danger">
                      Não foi possível carregar os grupos da sessão conectada.
                      Tente novamente.
                    </span>
                  ) : groupsStatus === 'success' && groups.length === 0 ? (
                    <span className="text-sm text-muted">
                      Nenhum grupo encontrado na sessão conectada.
                    </span>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="gceu-send-template">
                  Template personalizado (opcional)
                </Label>
                <Textarea
                  id="gceu-send-template"
                  rows={3}
                  maxLength={2000}
                  placeholder="Deixe em branco para usar o template padrão."
                  value={template}
                  onChange={(event) => setTemplate(event.target.value)}
                />
              </div>
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSubmitting}>
                Cancelar
              </AlertDialogCancel>
              <Button
                type="button"
                variant="dark"
                disabled={!canSubmit || isSubmitting}
                onClick={() => void handleSubmit()}
              >
                {isSubmitting ? 'Enviando…' : 'Enviar'}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
