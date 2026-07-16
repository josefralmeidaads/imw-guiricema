import { type RefCallback, useCallback, useRef } from 'react'

import { useReducedMotion } from './use-reduced-motion'

/**
 * Tilt 3D no hover/mousemove — porta `tiltCards.forEach(...)` do mockup
 * (ver `mockup-reference.html`, script final) para React: aplica o
 * transform diretamente via `ref.style.transform` a cada frame de
 * mousemove, nunca via `useState` (custo de re-render por pixel de
 * movimento, o mockup evita isso de propósito, ver instruções da tarefa).
 * Desligado por completo sob `prefers-reduced-motion: reduce` — nem o
 * listener é registrado.
 */
export function useTiltCard<T extends HTMLElement>(): RefCallback<T> {
  const reducedMotion = useReducedMotion()
  const cleanupRef = useRef<(() => void) | null>(null)

  return useCallback(
    (node: T | null) => {
      cleanupRef.current?.()
      cleanupRef.current = null

      if (!node || reducedMotion) return

      function handleMouseMove(event: MouseEvent) {
        const rect = node!.getBoundingClientRect()
        const x = (event.clientX - rect.left) / rect.width - 0.5
        const y = (event.clientY - rect.top) / rect.height - 0.5
        const rx = y * -5.5
        const ry = x * 7
        node!.style.transform = `translateY(-8px) rotateX(${rx}deg) rotateY(${ry}deg) scale(1.012)`
      }

      function reset() {
        node!.style.transform = ''
      }

      node.addEventListener('mousemove', handleMouseMove)
      node.addEventListener('mouseleave', reset)
      node.addEventListener('blur', reset)

      cleanupRef.current = () => {
        node.removeEventListener('mousemove', handleMouseMove)
        node.removeEventListener('mouseleave', reset)
        node.removeEventListener('blur', reset)
      }
    },
    [reducedMotion],
  )
}
