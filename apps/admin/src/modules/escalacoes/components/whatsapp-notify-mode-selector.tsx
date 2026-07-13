import type {
  NotifyScheduleWhatsAppAttachmentFormat,
  NotifyScheduleWhatsAppMode,
} from '@imw/shared'
import { cn, Input, Label } from '@imw/ui-kit'
import { Send, User, Users } from 'lucide-react'

import { e164ToPhoneInput, phoneInputToE164 } from '../../users/lib/phone-mask'

interface ModeOption {
  value: NotifyScheduleWhatsAppMode
  label: string
  description: string
  icon: typeof User
}

const MODE_OPTIONS: ModeOption[] = [
  {
    value: 'individual',
    label: 'Individual',
    description: 'Cada pessoa recebe só a escala dela.',
    icon: User,
  },
  {
    value: 'full-to-number',
    label: 'Completa p/ um número',
    description: 'Um PDF com a escala inteira, pra um número avulso.',
    icon: Send,
  },
  {
    value: 'full-to-all',
    label: 'Completa p/ todos',
    description: 'O mesmo PDF da escala inteira pra cada pessoa escalada.',
    icon: Users,
  },
]

const PHONE_DIGITS = /^\d{11}$/

export function isValidNotifyPhone(phone: string): boolean {
  return PHONE_DIGITS.test(phone.replace(/\D/g, ''))
}

const ATTACHMENT_FORMAT_OPTIONS: {
  value: NotifyScheduleWhatsAppAttachmentFormat
  label: string
}[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'xlsx', label: 'Planilha (.xlsx)' },
]

interface WhatsAppNotifyModeSelectorProps {
  mode: NotifyScheduleWhatsAppMode
  onModeChange: (mode: NotifyScheduleWhatsAppMode) => void
  /** Sempre em E.164 (ou string vazia) — mesma convenção de
   *  modules/users/lib/phone-mask.ts, a máscara é só apresentação. */
  phone: string
  onPhoneChange: (phone: string) => void
  /** Escolha de formato do anexo — EXCLUSIVA do modo 'full-to-number' (ver
   *  NotifyFullScheduleWhatsAppUseCase.sendToNumber no backend). Ambos os
   *  props precisam vir preenchidos pro seletor aparecer; hoje só
   *  whatsapp-web-notify-dialog.tsx (canal alternativo) os passa —
   *  whatsapp-notify-dialog.tsx (Twilio, oculto da toolbar) continua sem
   *  essa opção, sempre PDF. */
  attachmentFormat?: NotifyScheduleWhatsAppAttachmentFormat
  onAttachmentFormatChange?: (
    format: NotifyScheduleWhatsAppAttachmentFormat,
  ) => void
}

/**
 * Seletor de modo de envio compartilhado pelos dois canais (Twilio e
 * whatsapp-web.js — ver whatsapp-notify-dialog.tsx e
 * whatsapp-web-notify-dialog.tsx) — evita duplicar a lógica de
 * máscara/validação de telefone em cada diálogo (ver
 * specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio").
 */
export function WhatsAppNotifyModeSelector({
  mode,
  onModeChange,
  phone,
  onPhoneChange,
  attachmentFormat,
  onAttachmentFormatChange,
}: WhatsAppNotifyModeSelectorProps) {
  const showAttachmentFormat =
    mode === 'full-to-number' &&
    attachmentFormat !== undefined &&
    onAttachmentFormatChange !== undefined

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {MODE_OPTIONS.map((option) => {
          const Icon = option.icon
          const active = mode === option.value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onModeChange(option.value)}
              className={cn(
                'flex flex-col items-start gap-2 rounded-xl border px-5 py-4 text-left transition-colors',
                active
                  ? 'border-info/50 bg-info/10 text-ink'
                  : 'border-border bg-surface text-ink hover:bg-subtle',
              )}
            >
              <span className="flex items-center gap-2 text-base font-semibold">
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                {option.label}
              </span>
              <span className="text-sm text-muted">{option.description}</span>
            </button>
          )
        })}
      </div>

      {mode === 'full-to-number' ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="whatsapp-notify-phone">
              Número de telefone (WhatsApp)
            </Label>
            <Input
              id="whatsapp-notify-phone"
              inputMode="tel"
              placeholder="(99) 9 9999-9999"
              value={phone ? e164ToPhoneInput(phone) : ''}
              onChange={(event) => {
                const digits = event.target.value
                  .replace(/\D/g, '')
                  .slice(0, 11)
                onPhoneChange(digits ? phoneInputToE164(digits) : '')
              }}
            />
          </div>

          {showAttachmentFormat ? (
            <div className="flex flex-col gap-1.5">
              <Label>Formato do anexo</Label>
              <div className="grid grid-cols-2 gap-2">
                {ATTACHMENT_FORMAT_OPTIONS.map((option) => {
                  const active = attachmentFormat === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onAttachmentFormatChange?.(option.value)}
                      className={cn(
                        'rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors',
                        active
                          ? 'border-info/50 bg-info/10 text-ink'
                          : 'border-border bg-surface text-ink hover:bg-subtle',
                      )}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
