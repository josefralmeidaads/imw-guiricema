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
import { useState } from 'react'

interface RegisterWebauthnCredentialSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  registerCredential: (label: string) => Promise<void>
}

/**
 * Passo 1 do cadastro de credencial (ver specs/webauthn-biometric-login.md)
 * — só pede o apelido do dispositivo ("iPhone do José"); o prompt nativo de
 * biometria (digital/Face ID/Windows Hello) é acionado só depois de
 * confirmar aqui, dentro de `registerCredential` (ver
 * hooks/use-webauthn-credentials.ts).
 */
export function RegisterWebauthnCredentialSheet({
  open,
  onOpenChange,
  registerCredential,
}: RegisterWebauthnCredentialSheetProps) {
  const [label, setLabel] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (): Promise<void> => {
    const trimmedLabel = label.trim()
    if (!trimmedLabel) return

    setIsSubmitting(true)
    try {
      await registerCredential(trimmedLabel)
      setLabel('')
      onOpenChange(false)
    } catch {
      // Erro já notificado via toast dentro do hook — mantém o Sheet aberto
      // pra tentar de novo (ex.: usuário cancelou o prompt do navegador).
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setLabel('')
        onOpenChange(nextOpen)
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Cadastrar este dispositivo</SheetTitle>
          <SheetDescription>
            Dê um apelido pra reconhecer este dispositivo na lista depois. Ao
            confirmar, o navegador vai pedir sua digital, Face ID ou PIN —
            biometria é sempre mais um método de login, nunca substitui e-mail e
            senha.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="webauthn-credential-label">
              Apelido do dispositivo
            </Label>
            <Input
              id="webauthn-credential-label"
              placeholder="Ex.: iPhone do José"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              autoComplete="off"
            />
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
            disabled={isSubmitting || label.trim().length === 0}
          >
            {isSubmitting ? 'Aguardando biometria…' : 'Continuar'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
