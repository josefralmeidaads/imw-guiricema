import { type UpdateUserProfileDto, type UserGender } from '@imw/shared'
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@imw/ui-kit'
import { useEffect, useState } from 'react'

import { e164ToPhoneInput, phoneInputToE164 } from '../lib/phone-mask'
import type { AdminUserDto } from '../types'

const GENDER_NOT_INFORMED = '__not_informed__'
const GENDER_OPTIONS: { value: UserGender; label: string }[] = [
  { value: 'masculino', label: 'Masculino' },
  { value: 'feminino', label: 'Feminino' },
]

interface EditUserProfileSheetProps {
  user: AdminUserDto | null
  onOpenChange: (open: boolean) => void
  updateProfile: (id: string, data: UpdateUserProfileDto) => Promise<void>
}

/**
 * Único fluxo de edição de um usuário já existente — só telefone/gênero (ver
 * specs/escalacoes-whatsapp-notificacao.md, "Fora de escopo": nome/e-mail/
 * role continuam sem edição aqui, cada um com seu próprio fluxo — role já
 * tinha o Select da tabela). Alimenta o envio de WhatsApp da escala de
 * Mídia — sem os dois campos aqui, a pessoa é pulada nesse envio.
 */
export function EditUserProfileSheet({
  user,
  onOpenChange,
  updateProfile,
}: EditUserProfileSheetProps) {
  const [phoneMasked, setPhoneMasked] = useState('')
  const [gender, setGender] = useState(GENDER_NOT_INFORMED)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!user) return
    setPhoneMasked(user.phone ? e164ToPhoneInput(user.phone) : '')
    setGender(user.gender ?? GENDER_NOT_INFORMED)
    setPhoneError(null)
  }, [user])

  const handleSubmit = async (): Promise<void> => {
    if (!user) return

    const digits = phoneMasked.replace(/\D/g, '')
    if (digits.length > 0 && digits.length !== 11) {
      setPhoneError('Telefone inválido — use o formato (99) 9 9999-9999')
      return
    }
    setPhoneError(null)

    setIsSubmitting(true)
    try {
      await updateProfile(user.id, {
        phone: digits ? phoneInputToE164(digits) : null,
        gender: gender === GENDER_NOT_INFORMED ? null : (gender as UserGender),
      })
      onOpenChange(false)
    } catch {
      // Erro já notificado via toast dentro do hook — mantém o Sheet aberto.
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Sheet open={user !== null} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Contato de {user?.name}</SheetTitle>
          <SheetDescription>
            Telefone e gênero alimentam só o envio de WhatsApp da escala de
            Mídia — sem os dois preenchidos, essa pessoa é pulada nesse envio.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-user-phone">Telefone (WhatsApp)</Label>
            <Input
              id="edit-user-phone"
              inputMode="tel"
              placeholder="(99) 9 9999-9999"
              value={phoneMasked}
              onChange={(event) => setPhoneMasked(event.target.value)}
            />
            {phoneError ? (
              <p className="text-sm text-danger">{phoneError}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-user-gender">Gênero</Label>
            <Select value={gender} onValueChange={setGender}>
              <SelectTrigger id="edit-user-gender">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={GENDER_NOT_INFORMED}>
                  Não informado
                </SelectItem>
                {GENDER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <SheetFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex-1 rounded-lg border border-border bg-surface px-6 py-3 text-sm font-medium text-ink shadow-sm transition-all hover:bg-subtle hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Cancelar
          </button>
          <Button
            type="button"
            variant="secondary"
            className="flex-1 rounded-lg shadow-sm"
            onClick={() => void handleSubmit()}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Salvando…' : 'Salvar'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
