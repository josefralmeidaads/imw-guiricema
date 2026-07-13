import type { WebauthnCredentialSummaryDto } from '@imw/shared'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@imw/ui-kit'

interface DeleteWebauthnCredentialDialogProps {
  credential: WebauthnCredentialSummaryDto | null
  onOpenChange: (open: boolean) => void
  deleteCredential: (id: string) => Promise<void>
}

/**
 * Confirmação antes de remover um dispositivo (ver
 * apps/admin/CLAUDE.md, "Estados de UI obrigatórios" — AlertDialog de
 * confirmação antes de remover). Reversível pelo usuário: basta cadastrar o
 * dispositivo de novo depois, mas o app não deveria fingir que é uma ação
 * sem consequência (o dispositivo para de entrar por biometria na hora).
 */
export function DeleteWebauthnCredentialDialog({
  credential,
  onOpenChange,
  deleteCredential,
}: DeleteWebauthnCredentialDialogProps) {
  const handleConfirm = async (): Promise<void> => {
    if (!credential) return
    try {
      await deleteCredential(credential.id)
    } finally {
      onOpenChange(false)
    }
  }

  return (
    <AlertDialog
      open={credential !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Remover &quot;{credential?.label}&quot;?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Esse dispositivo não vai mais conseguir entrar com biometria. Você
            pode cadastrá-lo de novo a qualquer momento — seus outros métodos de
            login (e-mail e senha, Google) continuam funcionando normalmente.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => void handleConfirm()}>
            Remover
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
