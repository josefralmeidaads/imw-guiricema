import { useEffect, useRef } from 'react'

/**
 * Vídeo de fundo em loop, compartilhado entre LoginPage e RegisterPage — ver
 * referência visual em specs/admin-shadcn-redesign.md. É só decorativo:
 * respeita `prefers-reduced-motion` pausando no frame atual em vez de tocar
 * em loop (mesma regra de motion do apps/site, ver site-design-specialist).
 */
export function AuthBackgroundVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      videoRef.current?.pause()
    }
  }, [])

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        loop
        muted
        playsInline
        className="h-full w-full object-cover"
      >
        <source src="/auth/auth-background.mp4" type="video/mp4" />
      </video>
      <div className="absolute inset-0 bg-black/50" />
    </div>
  )
}
