import { cn } from '@imw/ui-kit'
import { X } from 'lucide-react'
import { useState } from 'react'

import { useContentFreshness } from '../hooks/use-content-freshness'

/**
 * Aviso discreto e fixo no topo da viewport de que existe conteúdo novo
 * publicado desde que a página carregou (posts/eventos/carousel), detectado
 * via polling silencioso em `useContentFreshness`. `role="status"` porque é
 * informativo, não crítico — nunca `role="alert"`. Aparece em qualquer
 * página do site (montado direto em `App.tsx`, fora dos `Suspense` das
 * seções lazy).
 */
export function NewContentBanner() {
  const { hasNewContent } = useContentFreshness()
  const [dismissed, setDismissed] = useState(false)

  if (!hasNewContent || dismissed) return null

  return (
    <div
      role="status"
      className={cn(
        'fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3',
        'bg-[#050914] px-4 py-2.5 text-sm text-ink shadow-[0_4px_16px_-4px_rgba(0,0,0,0.35)]',
        'border-b border-border font-sans',
      )}
    >
      <span>
        Novo conteúdo disponível <span className="text-gold">·</span> a página
        tem atualizações.
      </span>

      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-sm bg-gold px-3 py-1 text-xs font-semibold text-parchment transition-colors hover:brightness-105"
      >
        Atualizar
      </button>

      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Fechar aviso"
        className="text-muted transition-colors hover:text-ink"
      >
        <X size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  )
}
