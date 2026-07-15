import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Input,
  Label,
} from '@imw/ui-kit'
import { TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { AdminUserDto } from '../types'

interface HardDeleteUserDialogProps {
  user: AdminUserDto | null
  onOpenChange: (open: boolean) => void
  hardDeleteUser: (id: string) => Promise<void>
}

const FINANCIAL_ACCESS_ROLES: AdminUserDto['role'][] = [
  'financial_manager',
  'super_admin',
]

/**
 * Confirmação da exclusão COMPLETA/irreversível (ver
 * specs/exclusao-completa-usuario.md) — distinta do "Excluir" soft (que
 * continua reversível via "Reativar"). Único lugar do projeto que pede para
 * digitar o nome como confirmação extra, reservado para uma ação sem
 * NENHUMA forma de volta.
 */
export function HardDeleteUserDialog({
  user,
  onOpenChange,
  hardDeleteUser,
}: HardDeleteUserDialogProps) {
  const [confirmationText, setConfirmationText] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    setConfirmationText('')
  }, [user])

  const nameMatches = user !== null && confirmationText.trim() === user.name
  const keepsName = user !== null && FINANCIAL_ACCESS_ROLES.includes(user.role)

  const handleConfirm = async (): Promise<void> => {
    if (!user || !nameMatches) return
    setIsSubmitting(true)
    try {
      await hardDeleteUser(user.id)
      onOpenChange(false)
    } catch {
      // Erro já notificado via toast dentro do hook — mantém o diálogo aberto.
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AlertDialog
      open={user !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-danger">
            <TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" />
            Remover {user?.name} por completo?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2 text-sm text-muted">
              <p>
                Essa ação é <strong className="text-ink">irreversível</strong> —
                diferente de “Excluir”, não existe “Reativar” depois disso.
                {user?.name} some da listagem de usuários para sempre e não
                consegue mais acessar o sistema.
              </p>
              <p>
                {keepsName
                  ? 'Como este perfil tem acesso ao financeiro, o nome continua associado ao histórico financeiro por rastreabilidade — o restante dos dados pessoais (e-mail, telefone, senha) é apagado.'
                  : 'Todos os dados pessoais (nome, e-mail, telefone, senha) são apagados. O histórico de escalas já geradas continua mostrando o nome como estava na época, marcado como "Usuário removido".'}
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hard-delete-confirmation">
            Digite <strong>{user?.name}</strong> para confirmar
          </Label>
          <Input
            id="hard-delete-confirmation"
            value={confirmationText}
            onChange={(event) => setConfirmationText(event.target.value)}
            autoComplete="off"
          />
        </div>

        <AlertDialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="shadow-sm transition-all hover:shadow-md"
          >
            Cancelar
          </Button>
          {/* Não usa AlertDialogAction (que fecha o diálogo sempre, sucesso ou
           * erro — é um `DialogPrimitive.Close` por baixo): esta ação
           * irreversível precisa continuar com o diálogo aberto se
           * `handleConfirm` falhar (ver comentário do catch acima). Base
           * `variant="destructive"` (neutro, só fica vermelho no hover)
           * sobreposta pro estado sólido de repouso — única ação da tela sem
           * nenhuma forma de reversão, precisa se distinguir mesmo parada. */}
          <Button
            type="button"
            variant="destructive"
            disabled={!nameMatches || isSubmitting}
            onClick={() => void handleConfirm()}
            className="rounded-lg border-danger bg-danger text-white shadow-sm hover:border-danger hover:bg-danger hover:text-white hover:shadow-md hover:brightness-110 disabled:hover:border-danger disabled:hover:bg-danger disabled:hover:text-white"
          >
            {isSubmitting ? 'Removendo…' : 'Remover por completo'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
