import { zodResolver } from '@hookform/resolvers/zod'
import {
  type CreateUserDto,
  createUserSchema,
  type UserGender,
  type UserRole,
} from '@imw/shared'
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
import axios from 'axios'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { e164ToPhoneInput, phoneInputToE164 } from '../lib/phone-mask'

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'content_admin', label: 'Admin de conteúdo' },
  { value: 'financial_manager', label: 'Tesouraria' },
  { value: 'super_admin', label: 'Super admin' },
  { value: 'user_music', label: 'Mídia' },
]

/** Sentinela pro Select — Radix não aceita `value=""` num SelectItem, e
 *  gênero é opcional (ver specs/escalacoes-whatsapp-notificacao.md). */
const GENDER_NOT_INFORMED = '__not_informed__'
const GENDER_OPTIONS: { value: UserGender; label: string }[] = [
  { value: 'masculino', label: 'Masculino' },
  { value: 'feminino', label: 'Feminino' },
]

const DEFAULT_VALUES: CreateUserDto = {
  name: '',
  email: '',
  password: '',
  role: 'content_admin',
}

interface CreateUserSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  createUser: (data: CreateUserDto) => Promise<unknown>
}

/**
 * Painel lateral de criação direta de usuário (ver
 * specs/criacao-usuarios-admin.md) — mesmo padrão de PostFormSheet
 * (modules/content/components/post-form-sheet.tsx). Só é alcançável a partir
 * da UsersPage, que já é `RoleGuard allow={['super_admin']}` — por isso o
 * seletor de perfil aqui não tem restrição própria, a restrição é a própria
 * tela.
 */
export function CreateUserSheet({
  open,
  onOpenChange,
  createUser,
}: CreateUserSheetProps) {
  const [formError, setFormError] = useState<string | null>(null)

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserDto>({
    resolver: zodResolver(createUserSchema),
    defaultValues: DEFAULT_VALUES,
  })

  useEffect(() => {
    if (!open) return
    reset(DEFAULT_VALUES)
    setFormError(null)
  }, [open, reset])

  const onSubmit = handleSubmit(async (data) => {
    setFormError(null)
    try {
      await createUser(data)
      onOpenChange(false)
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        setFormError('Já existe uma conta com este e-mail.')
      } else if (axios.isAxiosError(error) && !error.response) {
        setFormError(
          'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.',
        )
      } else {
        setFormError(
          'Não foi possível criar o usuário. Tente novamente em instantes.',
        )
      }
    }
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Novo usuário</SheetTitle>
          <SheetDescription>
            A conta já nasce aprovada com o perfil escolhido — sem passar pela
            fila de aprovação.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-user-name">Nome</Label>
            <Input
              id="new-user-name"
              autoComplete="name"
              {...register('name')}
            />
            {errors.name ? (
              <p className="text-sm text-danger">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-user-email">E-mail</Label>
            <Input
              id="new-user-email"
              type="email"
              autoComplete="email"
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-sm text-danger">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-user-password">Senha</Label>
            <Input
              id="new-user-password"
              type="password"
              autoComplete="new-password"
              {...register('password')}
            />
            {errors.password ? (
              <p className="text-sm text-danger">{errors.password.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-user-role">Perfil</Label>
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="new-user-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-user-phone">
              Telefone (WhatsApp) — opcional
            </Label>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <Input
                  id="new-user-phone"
                  inputMode="tel"
                  placeholder="(99) 9 9999-9999"
                  value={field.value ? e164ToPhoneInput(field.value) : ''}
                  onChange={(event) => {
                    const digits = event.target.value
                      .replace(/\D/g, '')
                      .slice(0, 11)
                    field.onChange(
                      digits ? phoneInputToE164(digits) : undefined,
                    )
                  }}
                />
              )}
            />
            {errors.phone ? (
              <p className="text-sm text-danger">{errors.phone.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-user-gender">Gênero — opcional</Label>
            <Controller
              control={control}
              name="gender"
              render={({ field }) => (
                <Select
                  value={field.value ?? GENDER_NOT_INFORMED}
                  onValueChange={(value) =>
                    field.onChange(
                      value === GENDER_NOT_INFORMED ? undefined : value,
                    )
                  }
                >
                  <SelectTrigger id="new-user-gender">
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
              )}
            />
          </div>

          {formError ? (
            <p role="alert" className="text-sm text-danger">
              {formError}
            </p>
          ) : null}

          <SheetFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="flex-1 rounded-lg border border-border bg-surface px-6 py-3 text-sm font-medium text-ink shadow-sm transition-all hover:bg-subtle hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancelar
            </button>
            <Button
              type="submit"
              variant="secondary"
              className="flex-1 rounded-lg shadow-sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Criando…' : 'Criar usuário'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
