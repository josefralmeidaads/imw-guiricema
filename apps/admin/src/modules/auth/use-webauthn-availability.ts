import { useEffect, useRef, useState } from 'react'

import { fetchWebauthnAuthenticationOptions } from './webauthn-api'

const DEBOUNCE_MS = 500
// Formato mínimo — só evita disparar o probe a cada tecla de um e-mail
// obviamente incompleto; a validação de verdade é do backend/zod, esta
// checagem aqui é só uma heurística de UI.
const MINIMAL_EMAIL_SHAPE = /^\S+@\S+\.\S+$/

/**
 * Decisão pura de "vale a pena perguntar ao backend se este e-mail tem
 * biometria cadastrada" — extraída de `useWebauthnAvailability` pra ser
 * testável sem `@testing-library/react` (não configurado neste workspace,
 * ver o mesmo padrão em modules/financeiro/components/import-panel.spec.ts).
 * Nunca probes com suporte ausente ou e-mail obviamente incompleto.
 */
export function shouldProbeWebauthnAvailability(
  email: string,
  supported: boolean,
): boolean {
  return supported && MINIMAL_EMAIL_SHAPE.test(email.trim())
}

/**
 * Decide se o botão "Entrar com biometria" aparece na tela de login (ver
 * specs/webauthn-biometric-login.md, "Fluxo de login" — só quando o
 * navegador suporta WebAuthn E o e-mail digitado tem ao menos uma credencial
 * cadastrada). A própria chamada de `authentication-options` é o jeito de
 * descobrir isso (não existe endpoint dedicado de "tem biometria?") — o
 * challenge gerado nessa checagem é descartado (expira sozinho, ver
 * RedisWebauthnChallengeStore) porque o clique real em "Entrar com
 * biometria" busca um challenge novo antes de acionar o autenticador (ver
 * `loginWithWebauthn` em auth-context.tsx).
 */
export function useWebauthnAvailability(
  email: string,
  supported: boolean,
): boolean {
  const [available, setAvailable] = useState(false)
  const requestIdRef = useRef(0)

  useEffect(() => {
    const trimmedEmail = email.trim()

    if (!shouldProbeWebauthnAvailability(trimmedEmail, supported)) {
      setAvailable(false)
      return
    }

    const requestId = ++requestIdRef.current
    const timeoutId = window.setTimeout(() => {
      fetchWebauthnAuthenticationOptions(trimmedEmail)
        .then(() => {
          if (requestIdRef.current === requestId) setAvailable(true)
        })
        .catch(() => {
          // 401 (nenhuma credencial pra este e-mail) ou qualquer outro erro
          // de rede — nunca mostra erro pro usuário aqui, é só um probe
          // silencioso (ver EmptyState/ErrorFallback nos lugares que de fato
          // importam, ver security-page.tsx).
          if (requestIdRef.current === requestId) setAvailable(false)
        })
    }, DEBOUNCE_MS)

    return () => window.clearTimeout(timeoutId)
  }, [email, supported])

  return available
}
