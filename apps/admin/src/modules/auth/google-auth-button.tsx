import { Button } from '@imw/ui-kit'
import { useCallback, useEffect, useRef, useState } from 'react'

import { useAuth } from './auth-context'
import { AuthButton } from './components/button'
import { GoogleIcon } from './components/google-icon'
import { useGoogleIdentityScript } from './use-google-identity-script'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as
  string | undefined

// `google.accounts.id.initialize` só deve ser chamado uma vez por Client ID
// (chamar de novo é um no-op inofensivo, mas não há motivo pra repetir a cada
// render/remontagem de LoginPage/RegisterPage) — flag em nível de módulo,
// mesmo padrão do guard de script em use-google-identity-script.ts.
let hasInitialized = false

export interface GoogleAuthButtonProps {
  /** "Entrar com Google" na LoginPage, "Cadastrar com Google" na RegisterPage. */
  label: string
  /**
   * Chamado de forma síncrona assim que o Google devolve um credential
   * válido, antes de `loginWithGoogle` ser disparado. Usado pela
   * RegisterPage pra distinguir "acabei de autenticar aqui agora" de uma
   * sessão já existente restaurada ao montar a página (ver register-page.tsx)
   * — LoginPage não precisa dessa distinção e não passa a prop.
   */
  onCredential?: () => void
  /**
   * "glass" usa o novo `AuthButton` (visual dark/glass — ver
   * specs/admin-shadcn-redesign.md), restrito à LoginPage redesenhada.
   * RegisterPage não passa essa prop e mantém o `Button` de `@imw/ui-kit`.
   */
  theme?: 'legacy' | 'glass'
}

/**
 * Botão compartilhado entre LoginPage e RegisterPage. Usa
 * `initialize` + `prompt()` do Google Identity Services (em vez de
 * `renderButton`) porque o design exige o mesmo estilo visual do `Button`
 * (Shadcn/`AuthButton`) com o logo oficial do Google (`GoogleIcon`) — em vez
 * do botão pronto do `renderButton`, que desenha texto/moldura próprios do
 * Google por cima do logo. `GoogleIcon` é a única exceção documentada à regra
 * de ícones lucide-only (ver apps/admin/CLAUDE.md).
 *
 * Tradeoff aceito: `prompt()` dispara o One Tap do Google, que pode ser
 * suprimido silenciosamente (cooldown) se o usuário já dispensou o prompt
 * antes na mesma sessão/navegador — não há como evitar isso mantendo um
 * botão com estilo próprio sem recorrer a um iframe "fantasma" por trás do
 * botão custom (complexidade não justificada aqui, e de qualquer forma
 * intestável neste ambiente sem um Client ID real do Google Cloud Console).
 */
export function GoogleAuthButton({
  label,
  onCredential,
  theme = 'legacy',
}: GoogleAuthButtonProps) {
  const scriptStatus = useGoogleIdentityScript()
  const { loginWithGoogle } = useAuth()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // O callback do GIS é registrado uma única vez em `initialize`, mas precisa
  // sempre disparar a versão mais atual de `loginWithGoogle`/estado local —
  // por isso vive numa ref em vez de ser recriado a cada chamada de `initialize`.
  const handleCredentialRef = useRef<(idToken: string) => void>(() => {})
  handleCredentialRef.current = (idToken: string) => {
    onCredential?.()
    setIsSubmitting(true)
    setError(null)
    loginWithGoogle(idToken)
      .catch(() => {
        setError('Não foi possível entrar com o Google. Tente novamente.')
      })
      .finally(() => setIsSubmitting(false))
  }

  useEffect(() => {
    if (scriptStatus !== 'ready' || !GOOGLE_CLIENT_ID || hasInitialized) return

    window.google?.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (response) => handleCredentialRef.current(response.credential),
    })
    hasInitialized = true
  }, [scriptStatus])

  const handleClick = useCallback(() => {
    setError(null)

    if (!GOOGLE_CLIENT_ID) {
      setError('Login com Google não está configurado neste ambiente.')
      return
    }
    if (scriptStatus === 'error') {
      setError(
        'Não foi possível carregar o Google. Verifique sua conexão e tente novamente.',
      )
      return
    }
    if (scriptStatus === 'loading') {
      setError('O Google ainda está carregando. Tente novamente em instantes.')
      return
    }

    window.google?.accounts.id.prompt()
  }, [scriptStatus])

  return (
    <div className="flex flex-col gap-1.5">
      {theme === 'glass' ? (
        <AuthButton
          type="button"
          variant="glass"
          onClick={handleClick}
          disabled={isSubmitting}
        >
          <GoogleIcon size={18} />
          {isSubmitting ? 'Entrando…' : label}
        </AuthButton>
      ) : (
        <Button
          type="button"
          variant="secondary"
          onClick={handleClick}
          disabled={isSubmitting}
          className="w-full"
        >
          <GoogleIcon size={18} />
          {isSubmitting ? 'Entrando…' : label}
        </Button>
      )}
      {error ? (
        <p
          role="alert"
          className={
            theme === 'glass' ? 'text-sm text-red-400' : 'text-sm text-danger'
          }
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}
