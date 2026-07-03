import { useEffect, useRef, useState } from 'react'

/**
 * Reveal-on-scroll via IntersectionObserver nativo, mesmo comportamento do
 * mockup (`.reveal` → `.reveal.in`, ver src/index.css). Quando
 * `prefers-reduced-motion: reduce`, o CSS já força opacity:1/transform:none
 * direto, então basta manter a classe aplicada sem depender do observer.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true)
          }
        }
      },
      { threshold: 0.15 },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return { ref, isVisible }
}
