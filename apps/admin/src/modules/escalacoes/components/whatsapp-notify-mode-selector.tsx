import type {
  NotifyScheduleWhatsAppAttachmentFormat,
  NotifyScheduleWhatsAppMode,
  WhatsAppGroup,
} from '@imw/shared'
import {
  cn,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@imw/ui-kit'
import { MessageCircle, Send, User, Users } from 'lucide-react'

import { e164ToPhoneInput, phoneInputToE164 } from '../../users/lib/phone-mask'

interface ModeOption {
  value: NotifyScheduleWhatsAppMode
  label: string
  description: string
  icon: typeof User
}

const BASE_MODE_OPTIONS: ModeOption[] = [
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

/** EXCLUSIVO do canal alternativo (whatsapp-web.js) — a API oficial (Twilio)
 *  não suporta enviar mensagem pra um grupo de terceiros (ver skill
 *  whatsapp-schedule-notification, "Envio pra grupo do WhatsApp"). Só entra
 *  na lista de opções quando `groups`/`onGroupIdChange` vêm preenchidos —
 *  hoje só `whatsapp-web-notify-dialog.tsx` os passa. */
const GROUP_MODE_OPTION: ModeOption = {
  value: 'full-to-group',
  label: 'Grupo',
  description:
    'Um PDF/planilha com a escala inteira, pra um grupo do WhatsApp.',
  icon: MessageCircle,
}

const PHONE_DIGITS = /^\d{11}$/

/**
 * `phone` chega aqui já em E.164 (`+55` + 11 dígitos, ver `onPhoneChange`
 * acima, que usa `phoneInputToE164`) — nunca os 11 dígitos "nus". Bug real
 * (2026-07-13): a regex antiga exigia exatamente 11 dígitos e nunca tirava o
 * prefixo `+55`, então um telefone completo digitado tinha sempre 13 dígitos
 * e nunca validava — o botão "Continuar" do modo 'full-to-number' ficava
 * travado pra sempre. Corrigido removendo o prefixo antes de contar.
 */
export function isValidNotifyPhone(phone: string): boolean {
  return PHONE_DIGITS.test(phone.replace(/^\+55/, '').replace(/\D/g, ''))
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
  /** Escolha de formato do anexo — EXCLUSIVA dos modos 'full-to-number' e
   *  'full-to-group' (ver NotifyFullScheduleWhatsAppUseCase no backend).
   *  Ambos os props precisam vir preenchidos pro seletor aparecer; hoje só
   *  whatsapp-web-notify-dialog.tsx (canal alternativo) os passa —
   *  whatsapp-notify-dialog.tsx (Twilio, oculto da toolbar) continua sem
   *  essa opção, sempre PDF. */
  attachmentFormat?: NotifyScheduleWhatsAppAttachmentFormat
  onAttachmentFormatChange?: (
    format: NotifyScheduleWhatsAppAttachmentFormat,
  ) => void
  /** Grupos do canal alternativo (ver `GET /whatsapp-web/groups`) — só
   *  informado por `whatsapp-web-notify-dialog.tsx`; o diálogo Twilio
   *  oculto nunca passa isso, então o card de modo "Grupo" nunca aparece lá
   *  (grupo é EXCLUSIVO do canal alternativo). Precisa vir junto com
   *  `onGroupIdChange` pro card de modo aparecer. */
  groups?: WhatsAppGroup[]
  /** `'loading'`/`'error'` alimentam o feedback do Select (ver "Estados de
   *  UI obrigatórios", CLAUDE.md raiz) — omitido é tratado como sucesso
   *  silencioso (compatibilidade com quem não quiser reportar status). */
  groupsStatus?: 'idle' | 'loading' | 'success' | 'error'
  groupId?: string
  onGroupIdChange?: (groupId: string) => void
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
  groups,
  groupsStatus,
  groupId,
  onGroupIdChange,
}: WhatsAppNotifyModeSelectorProps) {
  const showGroupMode = groups !== undefined && onGroupIdChange !== undefined
  const modeOptions = showGroupMode
    ? [...BASE_MODE_OPTIONS, GROUP_MODE_OPTION]
    : BASE_MODE_OPTIONS
  const showAttachmentFormat =
    (mode === 'full-to-number' || mode === 'full-to-group') &&
    attachmentFormat !== undefined &&
    onAttachmentFormatChange !== undefined

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {modeOptions.map((option) => {
          const Icon = option.icon
          const active = mode === option.value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onModeChange(option.value)}
              className={cn(
                'flex flex-col items-start gap-2 rounded-xl border px-5 py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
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
              const digits = event.target.value.replace(/\D/g, '').slice(0, 11)
              onPhoneChange(digits ? phoneInputToE164(digits) : '')
            }}
          />
        </div>
      ) : null}

      {mode === 'full-to-group' && showGroupMode ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="whatsapp-notify-group">Grupo do WhatsApp</Label>
          <Select value={groupId || ''} onValueChange={onGroupIdChange}>
            <SelectTrigger id="whatsapp-notify-group">
              <SelectValue
                placeholder={
                  groupsStatus === 'loading'
                    ? 'Carregando grupos…'
                    : 'Selecione um grupo'
                }
              />
            </SelectTrigger>
            <SelectContent>
              {groups?.map((group) => (
                <SelectItem key={group.id} value={group.id}>
                  {group.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {groupsStatus === 'error' ? (
            <span className="text-sm text-danger">
              Não foi possível carregar os grupos da sessão conectada. Tente
              novamente.
            </span>
          ) : groupsStatus === 'success' && groups?.length === 0 ? (
            <span className="text-sm text-muted">
              Nenhum grupo encontrado na sessão conectada.
            </span>
          ) : null}
        </div>
      ) : null}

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
                    'rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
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
  )
}
