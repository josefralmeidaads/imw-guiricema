import { useEffect, useState } from 'react'

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client'

export type GoogleScriptStatus = 'loading' | 'ready' | 'error'

// Promise em nível de módulo (não de componente) — garante que o `<script>`
// seja injetado só UMA vez mesmo com StrictMode montando o efeito 2x em dev,
// ou com LoginPage e RegisterPage usando o hook em momentos diferentes da
// navegação. Todas as instâncias do hook compartilham a mesma promise.
let scriptPromise: Promise<void> | null = null

function loadScript(): Promise<void> {
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve()
      return
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SCRIPT_SRC}"]`,
    )
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () =>
        reject(
          new Error('Falha ao carregar o script do Google Identity Services'),
        ),
      )
      return
    }

    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.addEventListener('load', () => resolve())
    script.addEventListener('error', () =>
      reject(
        new Error('Falha ao carregar o script do Google Identity Services'),
      ),
    )
    document.head.appendChild(script)
  })

  return scriptPromise
}

/**
 * Injeta o script do Google Identity Services (uma única vez, idempotente) e
 * resolve quando `window.google.accounts.id` está disponível. Usado por
 * `GoogleAuthButton` em LoginPage e RegisterPage.
 */
export function useGoogleIdentityScript(): GoogleScriptStatus {
  const [status, setStatus] = useState<GoogleScriptStatus>(() =>
    window.google?.accounts?.id ? 'ready' : 'loading',
  )

  useEffect(() => {
    if (status === 'ready') return

    let cancelled = false
    loadScript()
      .then(() => {
        if (!cancelled) setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [status])

  return status
}
