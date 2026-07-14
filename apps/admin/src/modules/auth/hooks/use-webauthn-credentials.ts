import type { WebauthnCredentialSummaryDto } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { startRegistration } from '@simplewebauthn/browser'
import { useCallback, useEffect, useState } from 'react'

import {
  deleteWebauthnCredential,
  fetchWebauthnCredentials,
  fetchWebauthnRegistrationOptions,
  verifyWebauthnRegistration,
} from '../webauthn-api'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface UseWebauthnCredentialsResult {
  credentials: WebauthnCredentialSummaryDto[]
  status: FetchStatus
  reload: () => void
  registerCredential: (label: string) => Promise<void>
  deleteCredential: (id: string) => Promise<void>
}

/**
 * Tela "Segurança" (ver specs/webauthn-biometric-login.md) — lista, cadastra
 * e remove as credenciais WebAuthn/Passkeys da PRÓPRIA conta (o backend já
 * garante isso via request.user.id, nunca um id vindo do front). Mesmo
 * padrão de useUsers (modules/users/hooks/use-users.ts): busca única +
 * mutação otimista local após sucesso.
 */
export function useWebauthnCredentials(): UseWebauthnCredentialsResult {
  const [credentials, setCredentials] = useState<
    WebauthnCredentialSummaryDto[]
  >([])
  const [status, setStatus] = useState<FetchStatus>('loading')

  const reload = useCallback(() => {
    setStatus('loading')
    fetchWebauthnCredentials()
      .then((data) => {
        setCredentials(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  // Aciona o prompt nativo do navegador (digital/Face ID/Windows Hello) via
  // @simplewebauthn/browser — nunca reimplementado na mão (ver a skill
  // webauthn-passkeys).
  const registerCredential = useCallback(async (label: string) => {
    try {
      const options = await fetchWebauthnRegistrationOptions()
      const response = await startRegistration({ optionsJSON: options })
      const created = await verifyWebauthnRegistration(response, label)
      setCredentials((prev) => [...prev, created])
      toast({
        title: 'Dispositivo cadastrado',
        description: `"${created.label}" já pode ser usado para entrar com biometria.`,
      })
    } catch (error) {
      // NotAllowedError é o mais comum (usuário cancelou o prompt do
      // navegador) — nunca um erro genuíno de rede/servidor na maioria dos
      // casos, mas a mensagem já orienta a tentar de novo de qualquer jeito.
      toast({
        variant: 'destructive',
        title: 'Não foi possível cadastrar o dispositivo',
        description:
          error instanceof Error && error.name === 'NotAllowedError'
            ? 'O cadastro foi cancelado ou expirou. Tente novamente.'
            : 'Ocorreu um erro ao cadastrar a biometria. Tente novamente.',
      })
      throw new Error('register-webauthn-credential-failed')
    }
  }, [])

  const deleteCredential = useCallback(async (id: string) => {
    try {
      await deleteWebauthnCredential(id)
      setCredentials((prev) =>
        prev.filter((credential) => credential.id !== id),
      )
      toast({
        title: 'Dispositivo removido',
        description: 'Essa credencial não pode mais ser usada para entrar.',
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao remover dispositivo',
        description: 'Não foi possível remover. Tente novamente.',
      })
      throw new Error('delete-webauthn-credential-failed')
    }
  }, [])

  return { credentials, status, reload, registerCredential, deleteCredential }
}
