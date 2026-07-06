import { type ReactNode, useEffect, useState } from 'react'

import type { ToastRootProps } from '../components/toast'

/**
 * Store de toasts fora da árvore React (mesmo padrão de `api-client.ts` no
 * admin: um "getter"/estado mutável + listeners) para que `toast()` possa ser
 * chamado de qualquer lugar (handlers de mutação em hooks, fora de
 * componentes) sem precisar de Context Provider.
 *
 * O fechamento automático usa o `duration` nativo do `@radix-ui/react-toast`
 * (não um `setTimeout` próprio) — é o Radix quem dispara `onOpenChange(false)`
 * ao expirar ou ao swipe/Escape do usuário; `Toaster` só remove do array
 * quando esse callback chega, para a animação de saída rodar antes do unmount.
 */
const TOAST_LIMIT = 3
export const DEFAULT_TOAST_DURATION_MS = 4500

export interface ToasterToast extends Omit<
  ToastRootProps,
  'title' | 'open' | 'onOpenChange'
> {
  id: string
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
}

export type ToastOptions = Omit<ToasterToast, 'id'>

type Listener = (toasts: ToasterToast[]) => void

let memoryState: ToasterToast[] = []
const listeners: Listener[] = []

function emit(): void {
  for (const listener of listeners) listener(memoryState)
}

let idCounter = 0
function generateId(): string {
  idCounter += 1
  return `toast-${idCounter}-${Date.now()}`
}

export function dismissToast(id: string): void {
  memoryState = memoryState.filter((t) => t.id !== id)
  emit()
}

/** Cria um toast; some sozinho após `duration` (padrão 4.5s, ver `Toaster`) ou ao ser fechado manualmente. */
export function toast(options: ToastOptions): {
  id: string
  dismiss: () => void
} {
  const id = generateId()
  memoryState = [
    ...memoryState,
    { duration: DEFAULT_TOAST_DURATION_MS, ...options, id },
  ].slice(-TOAST_LIMIT)
  emit()
  return { id, dismiss: () => dismissToast(id) }
}

export function useToast(): {
  toasts: ToasterToast[]
  toast: typeof toast
  dismiss: typeof dismissToast
} {
  const [toasts, setToasts] = useState<ToasterToast[]>(memoryState)

  useEffect(() => {
    listeners.push(setToasts)
    return () => {
      const index = listeners.indexOf(setToasts)
      if (index > -1) listeners.splice(index, 1)
    }
  }, [])

  return { toasts, toast, dismiss: dismissToast }
}
