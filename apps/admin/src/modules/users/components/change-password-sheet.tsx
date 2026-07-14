import { zodResolver } from '@hookform/resolvers/zod'
import {
  type UpdateUserPasswordDto,
  updateUserPasswordSchema,
} from '@imw/shared'
import {
  Button,
  Input,
  Label,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@imw/ui-kit'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import type { AdminUserDto } from '../types'

// Confirmação de senha é só UX local — nunca vai pro backend, por isso não
// duplica o schema compartilhado (packages/shared), só o estende aqui.
const changePasswordFormSchema = updateUserPasswordSchema
  .extend({ confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  })
type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>

const DEFAULT_VALUES: ChangePasswordFormValues = {
  password: '',
  confirmPassword: '',
}

interface ChangePasswordSheetProps {
  user: AdminUserDto | null
  onOpenChange: (open: boolean) => void
  updatePassword: (id: string, data: UpdateUserPasswordDto) => Promise<void>
}

/**
 * Troca de senha de OUTRO usuário pelo super_admin (ver
 * specs/exclusao-completa-usuario.md) — sem geração automática nem e-mail, o
 * super_admin digita a senha e repassa por fora do sistema. Só acessível a
 * partir da UsersPage, que já é `RoleGuard allow={['super_admin']}`; o botão
 * que abre este Sheet já vem desabilitado para a própria conta.
 */
export function ChangePasswordSheet({
  user,
  onOpenChange,
  updatePassword,
}: ChangePasswordSheetProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: DEFAULT_VALUES,
  })

  useEffect(() => {
    if (user) reset(DEFAULT_VALUES)
  }, [user, reset])

  const onSubmit = handleSubmit(async (data) => {
    if (!user) return
    try {
      await updatePassword(user.id, { password: data.password })
      onOpenChange(false)
    } catch {
      // Erro já notificado via toast dentro do hook — mantém o Sheet aberto.
    }
  })

  return (
    <Sheet open={user !== null} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Trocar senha de {user?.name}</SheetTitle>
          <SheetDescription>
            Defina a senha nova e repasse para {user?.name} por fora do sistema
            — não existe envio automático por e-mail.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="change-password-new">Senha nova</Label>
            <Input
              id="change-password-new"
              type="password"
              autoComplete="new-password"
              {...register('password')}
            />
            {errors.password ? (
              <p className="text-sm text-danger">{errors.password.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="change-password-confirm">Confirmar senha</Label>
            <Input
              id="change-password-confirm"
              type="password"
              autoComplete="new-password"
              {...register('confirmPassword')}
            />
            {errors.confirmPassword ? (
              <p className="text-sm text-danger">
                {errors.confirmPassword.message}
              </p>
            ) : null}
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
              type="submit"
              variant="secondary"
              className="flex-1 rounded-lg shadow-sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Salvando…' : 'Salvar senha'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
